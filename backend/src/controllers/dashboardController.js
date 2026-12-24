const { pool } = require('../config/db');

async function getStats(req, res, next) {
  try {
    const isAdmin = req.user.role === 'admin';
    const ownerFilter = isAdmin ? '' : 'WHERE owner_id = ? AND is_deleted = 0';
    const activeFilter = isAdmin ? 'WHERE is_deleted = 0' : 'WHERE owner_id = ? AND is_deleted = 0';
    const params = isAdmin ? [] : [req.user.id];

    const [[fileStats]] = await pool.query(
      `SELECT COUNT(*) AS totalFiles,
              COALESCE(SUM(size_bytes), 0) AS totalBytes,
              COALESCE(SUM(download_count), 0) AS totalDownloads
       FROM files ${activeFilter}`,
      params
    );

    const shareWhere = isAdmin ? 'WHERE is_revoked = 0' : 'WHERE shared_by = ? AND is_revoked = 0';
    const [[shareStats]] = await pool.query(`SELECT COUNT(*) AS activeShares FROM file_shares ${shareWhere}`, params);

    const auditWhere = isAdmin ? '' : 'WHERE user_id = ?';
    const [recentLogs] = await pool.query(
      `SELECT a.id, a.action, a.details, a.status, a.created_at, u.email AS user_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ${auditWhere}
       ORDER BY a.created_at DESC LIMIT 8`,
      params
    );

    let totalUsers = null;
    if (isAdmin) {
      const [[uRow]] = await pool.query('SELECT COUNT(*) AS count FROM users');
      totalUsers = Number(uRow.count);
    }

    return res.json({
      stats: {
        totalFiles: Number(fileStats.totalFiles),
        totalBytes: Number(fileStats.totalBytes),
        totalDownloads: Number(fileStats.totalDownloads),
        activeShares: Number(shareStats.activeShares),
        quotaBytes: Number(req.user.storage_quota_bytes),
        totalUsers,
      },
      recentLogs,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 15)));
    const offset = (page - 1) * limit;
    const action = (req.query.action || '').trim();

    const where = [];
    const params = [];
    if (req.user.role !== 'admin') {
      where.push('a.user_id = ?');
      params.push(req.user.id);
    }
    if (action) {
      where.push('a.action = ?');
      params.push(action);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [[cnt]] = await pool.query(`SELECT COUNT(*) AS total FROM audit_logs a ${whereSql}`, params);
    const [logs] = await pool.query(
      `SELECT a.id, a.action, a.details, a.ip_address, a.status, a.created_at, u.email AS user_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ${whereSql}
       ORDER BY a.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return res.json({
      logs,
      pagination: { page, limit, total: Number(cnt.total), totalPages: Math.max(1, Math.ceil(Number(cnt.total) / limit)) },
    });
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const [users] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.role, u.storage_quota_bytes, u.is_active, u.created_at,
              COALESCE(SUM(CASE WHEN f.is_deleted = 0 THEN f.size_bytes ELSE 0 END), 0) AS used_bytes
       FROM users u
       LEFT JOIN files f ON f.owner_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const { isActive, role } = req.body;
    if (isActive !== undefined) {
      await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, userId]);
    }
    if (role && ['user', 'admin'].includes(role)) {
      await pool.query('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
    }
    return res.json({ message: 'User updated.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getStats, getAuditLogs, listUsers, updateUserStatus };
