const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'secure_file_sharing',
  },
  jwtSecret: process.env.JWT_SECRET || 'dev_insecure_jwt_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  masterKekHex: process.env.MASTER_KEK_HEX || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB || 50),
  storageDir: path.resolve(__dirname, '../../storage'),
  admin: {
    name: process.env.ADMIN_NAME || 'System Administrator',
    email: process.env.ADMIN_EMAIL || 'admin@cryptovault.local',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
  },
};

function getMasterKekBuffer() {
  const buf = Buffer.from(env.masterKekHex, 'hex');
  if (buf.length === 32) return buf;
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(env.masterKekHex).digest();
}

module.exports = { env, getMasterKekBuffer };
