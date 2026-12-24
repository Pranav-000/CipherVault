const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { getStats, getAuditLogs, listUsers, updateUserStatus } = require('../controllers/dashboardController');

const router = express.Router();

router.use(authenticate);
router.get('/stats', getStats);
router.get('/audit-logs', getAuditLogs);
router.get('/users', authorizeRoles('admin'), listUsers);
router.patch('/users/:id', authorizeRoles('admin'), updateUserStatus);

module.exports = router;
