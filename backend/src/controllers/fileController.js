const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { env } = require('../config/env');
const { encryptFileBuffer, decryptFileBuffer, generateShareToken } = require('../services/cryptoService');
const { recordAudit } = require('../services/auditService');

async function uploadFile(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a file to encrypt and upload.' });
    }
    const description = (req.body.description || '').trim().slice(0, 500);
    const plainBuffer = req.file.buffer;
    const sizeBytes = plainBuffer.length;

    const [usageRows] = await pool.query(
      'SELECT COALESCE(SUM(size_bytes), 0) AS used FROM files WHERE owner_id = ? AND is_deleted = 0',
      [req.user.id]
    );
    if (Number(usageRows[0].used) + sizeBytes > Number(req.user.storage_quota_bytes)) {
      return res.status(400).json({ message: 'Storage quota exceeded.' });
    }

    const encrypted = encryptFileBuffer(plainBuffer);
    const storedName = `${crypto.randomBytes(16).toString('hex')}.enc`;
    fs.mkdirSync(env.storageDir, { recursive: true });
    fs.writeFileSync(path.join(env.storageDir, storedName), encrypted.encryptedBuffer);

    const [result] = await pool.query(
      `INSERT INTO files
       (owner_id, original_name, stored_name, mime_type, size_bytes, sha256_hash, encryption_algo, iv_hex, auth_tag_hex, encrypted_dek_b64, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        req.file.originalname,
        storedName,
        req.file.mimetype || 'application/octet-stream',
        sizeBytes,
        encrypted.sha256Hash,
        encrypted.encryptionAlgo,
        encrypted.ivHex,
        encrypted.authTagHex,
        encrypted.encryptedDekB64,
        description,
      ]
    );

    await recordAudit({
      userId: req.user.id,
      fileId: result.insertId,
      action: 'UPLOAD_ENCRYPT',
      details: `Encrypted & stored ${req.file.originalname} (${encrypted.sha256Hash.slice(0, 12)}...)`,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      id: result.insertId,
      message: 'File encrypted with AES-256-GCM and stored securely.',
      sha256_hash: encrypted.sha256Hash,
    });
  } catch (err) {
    return next(err);
  }
}

async function listFiles(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10)));
    const offset = (page - 1) * limit;
    const search = (req.query.search || '').trim();
    const filter = req.query.filter || 'all';
    const sortBy = ['created_at', 'original_name', 'size_bytes', 'download_count'].includes(req.query.sortBy)
      ? req.query.sortBy
      : 'created_at';
    const sortOrder = req.query.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const where = ['f.is_deleted = 0'];
    const params = [];

    if (req.user.role !== 'admin') {
      where.push('f.owner_id = ?');
      params.push(req.user.id);
    }

    if (filter === 'shared') {
      where.push('EXISTS (SELECT 1 FROM file_shares s WHERE s.file_id = f.id AND s.is_revoked = 0)');
    } else if (filter === 'documents') {
      where.push("(f.mime_type LIKE '%pdf%' OR f.mime_type LIKE '%text%' OR f.mime_type LIKE '%document%' OR f.mime_type LIKE '%sheet%')");
    } else if (filter === 'images') {
      where.push("f.mime_type LIKE 'image/%'");
    }

    if (search) {
      where.push('(f.original_name LIKE ? OR f.description LIKE ? OR f.sha256_hash LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM files f ${whereSql}`, params);
    const total = Number(countRows[0].total);

    const [rows] = await pool.query(
      `SELECT f.id, f.owner_id, u.full_name AS owner_name, f.original_name, f.mime_type, f.size_bytes,
              f.sha256_hash, f.encryption_algo, f.description, f.download_count, f.created_at,
              (SELECT COUNT(*) FROM file_shares s WHERE s.file_id = f.id AND s.is_revoked = 0) AS active_shares
       FROM files f
       JOIN users u ON u.id = f.owner_id
       ${whereSql}
       ORDER BY f.${sortBy} ${sortOrder}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({
      files: rows,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateFileMeta(req, res, next) {
  try {
    const fileId = Number(req.params.id);
    const { originalName, description } = req.body;
    const [rows] = await pool.query('SELECT * FROM files WHERE id = ? AND is_deleted = 0', [fileId]);
    if (!rows.length) return res.status(404).json({ message: 'File not found.' });
    const file = rows[0];
    if (file.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to modify this file.' });
    }
    const nextName = (originalName || file.original_name).trim().slice(0, 255);
    const nextDesc = description !== undefined ? String(description).trim().slice(0, 500) : file.description;
    await pool.query('UPDATE files SET original_name = ?, description = ? WHERE id = ?', [nextName, nextDesc, fileId]);
    await recordAudit({ userId: req.user.id, fileId, action: 'FILE_UPDATE', details: `Updated metadata for ${nextName}`, ipAddress: req.ip });
    return res.json({ message: 'File metadata updated.' });
  } catch (err) {
    return next(err);
  }
}

async function deleteFile(req, res, next) {
  try {
    const fileId = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM files WHERE id = ? AND is_deleted = 0', [fileId]);
    if (!rows.length) return res.status(404).json({ message: 'File not found.' });
    const file = rows[0];
    if (file.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this file.' });
    }
    await pool.query('UPDATE files SET is_deleted = 1 WHERE id = ?', [fileId]);
    const encPath = path.join(env.storageDir, file.stored_name);
    if (fs.existsSync(encPath)) {
      fs.unlinkSync(encPath);
    }
    await recordAudit({ userId: req.user.id, fileId, action: 'FILE_DELETE', details: `Deleted ${file.original_name}`, ipAddress: req.ip });
    return res.json({ message: 'File securely deleted.' });
  } catch (err) {
    return next(err);
  }
}

async function downloadDecryptedFile(req, res, next) {
  try {
    const fileId = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM files WHERE id = ? AND is_deleted = 0', [fileId]);
    if (!rows.length) return res.status(404).json({ message: 'File not found.' });
    const file = rows[0];
    if (file.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to download this file.' });
    }

    const encPath = path.join(env.storageDir, file.stored_name);
    if (!fs.existsSync(encPath)) {
      return res.status(404).json({ message: 'Encrypted payload missing on disk.' });
    }

    const encryptedBuffer = fs.readFileSync(encPath);
    const { plainBuffer, computedHash } = decryptFileBuffer({
      encryptedBuffer,
      ivHex: file.iv_hex,
      authTagHex: file.auth_tag_hex,
      encryptedDekB64: file.encrypted_dek_b64,
    });

    if (computedHash !== file.sha256_hash) {
      await recordAudit({ userId: req.user.id, fileId, action: 'INTEGRITY_FAIL', details: 'SHA-256 mismatch', ipAddress: req.ip, status: 'failure' });
      return res.status(422).json({ message: 'File integrity check failed (SHA-256 mismatch).' });
    }

    await pool.query('UPDATE files SET download_count = download_count + 1 WHERE id = ?', [fileId]);
    await recordAudit({ userId: req.user.id, fileId, action: 'DOWNLOAD_DECRYPT', details: `Decrypted & downloaded ${file.original_name}`, ipAddress: req.ip });

    res.setHeader('Content-Type', file.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.original_name)}"`);
    res.setHeader('X-SHA256-Verified', 'true');
    return res.send(plainBuffer);
  } catch (err) {
    return next(err);
  }
}

async function createShare(req, res, next) {
  try {
    const fileId = Number(req.params.id);
    const { accessCode, expiresInHours, maxDownloads, permission } = req.body;
    const [rows] = await pool.query('SELECT * FROM files WHERE id = ? AND is_deleted = 0', [fileId]);
    if (!rows.length) return res.status(404).json({ message: 'File not found.' });
    const file = rows[0];
    if (file.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to share this file.' });
    }

    const token = generateShareToken();
    const accessCodeHash = accessCode ? await bcrypt.hash(String(accessCode), 10) : null;
    const hours = Number(expiresInHours || 72);
    const expiresAt = hours > 0 ? new Date(Date.now() + hours * 3600 * 1000) : null;
    const maxDl = maxDownloads ? Number(maxDownloads) : null;
    const perm = permission === 'view' ? 'view' : 'download';

    const [result] = await pool.query(
      `INSERT INTO file_shares (file_id, shared_by, share_token, access_code_hash, permission, max_downloads, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [fileId, req.user.id, token, accessCodeHash, perm, maxDl, expiresAt]
    );

    await recordAudit({ userId: req.user.id, fileId, action: 'SHARE_CREATE', details: `Created share link #${result.insertId}`, ipAddress: req.ip });

    return res.status(201).json({
      id: result.insertId,
      shareToken: token,
      expiresAt,
      maxDownloads: maxDl,
      permission: perm,
    });
  } catch (err) {
    return next(err);
  }
}

async function listShares(req, res, next) {
  try {
    const params = [];
    let ownerClause = '';
    if (req.user.role !== 'admin') {
      ownerClause = 'WHERE s.shared_by = ?';
      params.push(req.user.id);
    }
    const [rows] = await pool.query(
      `SELECT s.id, s.file_id, f.original_name, s.share_token, s.permission, s.max_downloads,
              s.downloads_used, s.expires_at, s.is_revoked, s.created_at,
              (s.access_code_hash IS NOT NULL) AS has_access_code
       FROM file_shares s
       JOIN files f ON f.id = s.file_id
       ${ownerClause}
       ORDER BY s.created_at DESC`,
      params
    );
    return res.json({ shares: rows });
  } catch (err) {
    return next(err);
  }
}

async function revokeShare(req, res, next) {
  try {
    const shareId = Number(req.params.shareId);
    const [rows] = await pool.query('SELECT * FROM file_shares WHERE id = ?', [shareId]);
    if (!rows.length) return res.status(404).json({ message: 'Share link not found.' });
    if (rows[0].shared_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized.' });
    }
    await pool.query('UPDATE file_shares SET is_revoked = 1 WHERE id = ?', [shareId]);
    await recordAudit({ userId: req.user.id, fileId: rows[0].file_id, action: 'SHARE_REVOKE', details: `Revoked share #${shareId}`, ipAddress: req.ip });
    return res.json({ message: 'Share link revoked.' });
  } catch (err) {
    return next(err);
  }
}

async function accessSharedFile(req, res, next) {
  try {
    const { token } = req.params;
    const accessCode = req.body.accessCode || req.query.accessCode || '';

    const [rows] = await pool.query(
      `SELECT s.*, f.original_name, f.stored_name, f.mime_type, f.sha256_hash, f.iv_hex, f.auth_tag_hex, f.encrypted_dek_b64, f.is_deleted
       FROM file_shares s
       JOIN files f ON f.id = s.file_id
       WHERE s.share_token = ?`,
      [token]
    );
    if (!rows.length || rows[0].is_deleted) {
      return res.status(404).json({ message: 'Share link is invalid or file no longer exists.' });
    }
    const share = rows[0];
    if (share.is_revoked) {
      return res.status(410).json({ message: 'This share link has been revoked.' });
    }
    if (share.expires_at && new Date(share.expires_at) < new Date()) {
      return res.status(410).json({ message: 'This share link has expired.' });
    }
    if (share.max_downloads !== null && share.downloads_used >= share.max_downloads) {
      return res.status(429).json({ message: 'Download limit reached for this share link.' });
    }
    if (share.access_code_hash) {
      if (!accessCode) {
        return res.status(401).json({ message: 'Access code required.', requiresCode: true });
      }
      const match = await bcrypt.compare(String(accessCode), share.access_code_hash);
      if (!match) {
        return res.status(401).json({ message: 'Invalid access code.', requiresCode: true });
      }
    }

    const encPath = path.join(env.storageDir, share.stored_name);
    if (!fs.existsSync(encPath)) {
      return res.status(404).json({ message: 'Encrypted file missing on server.' });
    }

    const encryptedBuffer = fs.readFileSync(encPath);
    const { plainBuffer, computedHash } = decryptFileBuffer({
      encryptedBuffer,
      ivHex: share.iv_hex,
      authTagHex: share.auth_tag_hex,
      encryptedDekB64: share.encrypted_dek_b64,
    });

    if (computedHash !== share.sha256_hash) {
      return res.status(422).json({ message: 'Integrity verification failed.' });
    }

    await pool.query('UPDATE file_shares SET downloads_used = downloads_used + 1 WHERE id = ?', [share.id]);
    await pool.query('UPDATE files SET download_count = download_count + 1 WHERE id = ?', [share.file_id]);
    await recordAudit({ fileId: share.file_id, action: 'SHARED_DOWNLOAD', details: `Accessed via share #${share.id}`, ipAddress: req.ip });

    res.setHeader('Content-Type', share.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(share.original_name)}"`);
    return res.send(plainBuffer);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  uploadFile,
  listFiles,
  updateFileMeta,
  deleteFile,
  downloadDecryptedFile,
  createShare,
  listShares,
  revokeShare,
  accessSharedFile,
};
