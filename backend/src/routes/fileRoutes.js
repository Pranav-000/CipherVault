const express = require('express');
const multer = require('multer');
const { env } = require('../config/env');
const { authenticate } = require('../middleware/auth');
const {
  uploadFile,
  listFiles,
  updateFileMeta,
  deleteFile,
  downloadDecryptedFile,
  createShare,
  listShares,
  revokeShare,
  accessSharedFile,
} = require('../controllers/fileController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileSizeMb * 1024 * 1024 },
});

const router = express.Router();

router.post('/shared/:token', accessSharedFile);
router.get('/shared/:token', accessSharedFile);

router.use(authenticate);
router.post('/upload', upload.single('file'), uploadFile);
router.get('/', listFiles);
router.put('/:id', updateFileMeta);
router.delete('/:id', deleteFile);
router.get('/:id/download', downloadDecryptedFile);
router.post('/:id/share', createShare);
router.get('/shares/list', listShares);
router.post('/shares/:shareId/revoke', revokeShare);

module.exports = router;
