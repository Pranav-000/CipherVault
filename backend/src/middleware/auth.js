const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { pool } = require('../config/db');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Authentication token required.' });
  }
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    const [rows] = await pool.query(
      'SELECT id, full_name, email, role, storage_quota_bytes, is_active FROM users WHERE id = ?',
      [decoded.id]
    );
    if (!rows.length || !rows[0].is_active) {
      return res.status(401).json({ message: 'Account is inactive or not found.' });
    }
    req.user = rows[0];
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions for this action.' });
    }
    return next();
  };
}

module.exports = { authenticate, authorizeRoles };
