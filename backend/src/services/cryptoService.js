const crypto = require('crypto');
const { getMasterKekBuffer } = require('../config/env');

function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function wrapDek(dek) {
  const kek = getMasterKekBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv);
  const encrypted = Buffer.concat([cipher.update(dek), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

function unwrapDek(wrappedB64) {
  const kek = getMasterKekBuffer();
  const raw = Buffer.from(wrappedB64, 'base64');
  const iv = raw.subarray(0, 12);
  const authTag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', kek, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function encryptFileBuffer(plainBuffer) {
  const sha256Hash = computeSha256(plainBuffer);
  const dek = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
  const encryptedBuffer = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const encryptedDekB64 = wrapDek(dek);

  return {
    encryptedBuffer,
    sha256Hash,
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    encryptedDekB64,
    encryptionAlgo: 'AES-256-GCM',
  };
}

function decryptFileBuffer({ encryptedBuffer, ivHex, authTagHex, encryptedDekB64 }) {
  const dek = unwrapDek(encryptedDekB64);
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
  decipher.setAuthTag(authTag);
  const plainBuffer = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);
  const computedHash = computeSha256(plainBuffer);
  return { plainBuffer, computedHash };
}

function generateShareToken() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  computeSha256,
  encryptFileBuffer,
  decryptFileBuffer,
  generateShareToken,
};
