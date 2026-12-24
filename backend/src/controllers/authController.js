const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const { pool } = require('../config/db');
const { env } = require('../config/env');
const { recordAudit } = require('../services/auditService');

async function register(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0].msg });
    }
    const { fullName, email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [fullName.trim(), normalizedEmail, passwordHash, 'user']
    );

    const token = jwt.sign({ id: result.insertId, role: 'user' }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
    await recordAudit({
      userId: result.insertId,
      action: 'REGISTER',
      details: `Registered account ${normalizedEmail}`,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      token,
      user: {
        id: result.insertId,
        full_name: fullName.trim(),
        email: normalizedEmail,
        role: 'user',
        storage_quota_bytes: 5368709120,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0].msg });
    }
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const [rows] = await pool.query(
      'SELECT id, full_name, email, password_hash, role, storage_quota_bytes, is_active FROM users WHERE email = ?',
      [normalizedEmail]
    );
    if (!rows.length) {
      await recordAudit({ action: 'LOGIN_FAILED', details: `Unknown email ${normalizedEmail}`, ipAddress: req.ip, status: 'failure' });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ message: 'Your account has been disabled by an administrator.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      await recordAudit({ userId: user.id, action: 'LOGIN_FAILED', details: 'Incorrect password', ipAddress: req.ip, status: 'failure' });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
    await recordAudit({ userId: user.id, action: 'LOGIN', details: 'Authenticated successfully', ipAddress: req.ip });

    return res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        storage_quota_bytes: user.storage_quota_bytes,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getProfile(req, res) {
  res.json({ user: req.user });
}

async function updateProfile(req, res, next) {
  try {
    const { fullName, currentPassword, newPassword } = req.body;
    if (fullName && fullName.trim().length >= 2) {
      await pool.query('UPDATE users SET full_name = ? WHERE id = ?', [fullName.trim(), req.user.id]);
    }
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
      const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
      if (!ok) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      const newHash = await bcrypt.hash(newPassword, 10);
      await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
    }
    const [updated] = await pool.query(
      'SELECT id, full_name, email, role, storage_quota_bytes FROM users WHERE id = ?',
      [req.user.id]
    );
    await recordAudit({ userId: req.user.id, action: 'PROFILE_UPDATE', details: 'Updated profile settings', ipAddress: req.ip });
    return res.json({ user: updated[0], message: 'Profile updated successfully.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, getProfile, updateProfile };
