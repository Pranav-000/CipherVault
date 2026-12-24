const { pool } = require('../config/db');

async function recordAudit({ userId = null, fileId = null, action, details = '', ipAddress = '', status = 'success' }) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, file_id, action, details, ip_address, status) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, fileId, action, details.slice(0, 500), ipAddress.slice(0, 64), status]
    );
  } catch (err) {
    console.error('Audit log write failed:', err.message);
  }
}

module.exports = { recordAudit };
