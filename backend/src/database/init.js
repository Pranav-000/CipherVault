const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');

async function initializeDatabase() {
  let rootConn;
  try {
    rootConn = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      multipleStatements: true,
    });
  } catch (err) {
    console.error('❌ Failed to connect to MySQL Server.');
    console.error(`   Host: ${env.db.host}:${env.db.port}, User: ${env.db.user}`);
    console.error(`   Reason: ${err.message}`);
    console.error('   Check backend/.env (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD) and ensure MySQL service is running.');
    process.exit(1);
  }

  try {
    const dbName = env.db.database.replace(/[^a-zA-Z0-9_]/g, '');
    await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await rootConn.query(`USE \`${dbName}\``);

    await rootConn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        email VARCHAR(190) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
        storage_quota_bytes BIGINT NOT NULL DEFAULT 5368709120,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_users_email (email),
        INDEX idx_users_role (role)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rootConn.query(`
      CREATE TABLE IF NOT EXISTS files (
        id INT AUTO_INCREMENT PRIMARY KEY,
        owner_id INT NOT NULL,
        original_name VARCHAR(255) NOT NULL,
        stored_name VARCHAR(255) NOT NULL UNIQUE,
        mime_type VARCHAR(150) NOT NULL,
        size_bytes BIGINT NOT NULL,
        sha256_hash CHAR(64) NOT NULL,
        encryption_algo VARCHAR(40) NOT NULL DEFAULT 'AES-256-GCM',
        iv_hex VARCHAR(64) NOT NULL,
        auth_tag_hex VARCHAR(64) NOT NULL,
        encrypted_dek_b64 TEXT NOT NULL,
        description VARCHAR(500) DEFAULT '',
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        download_count INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_files_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_files_owner (owner_id),
        INDEX idx_files_deleted (is_deleted),
        INDEX idx_files_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rootConn.query(`
      CREATE TABLE IF NOT EXISTS file_shares (
        id INT AUTO_INCREMENT PRIMARY KEY,
        file_id INT NOT NULL,
        shared_by INT NOT NULL,
        shared_with_user_id INT NULL,
        share_token VARCHAR(128) NOT NULL UNIQUE,
        access_code_hash VARCHAR(255) NULL,
        permission ENUM('view', 'download') NOT NULL DEFAULT 'download',
        max_downloads INT NULL,
        downloads_used INT NOT NULL DEFAULT 0,
        expires_at DATETIME NULL,
        is_revoked TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_shares_file FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE,
        CONSTRAINT fk_shares_by FOREIGN KEY (shared_by) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_shares_with FOREIGN KEY (shared_with_user_id) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_shares_token (share_token),
        INDEX idx_shares_file (file_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rootConn.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        file_id INT NULL,
        action VARCHAR(64) NOT NULL,
        details VARCHAR(500) DEFAULT '',
        ip_address VARCHAR(64) DEFAULT '',
        status ENUM('success', 'failure') NOT NULL DEFAULT 'success',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_audit_file FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL,
        INDEX idx_audit_user (user_id),
        INDEX idx_audit_action (action),
        INDEX idx_audit_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [existingAdmins] = await rootConn.query('SELECT id FROM users WHERE email = ?', [env.admin.email]);
    if (existingAdmins.length === 0) {
      const hash = await bcrypt.hash(env.admin.password, 10);
      await rootConn.query(
        'INSERT INTO users (full_name, email, password_hash, role, storage_quota_bytes) VALUES (?, ?, ?, ?, ?)',
        [env.admin.name, env.admin.email, hash, 'admin', 10737418240]
      );
      console.log(`✅ Default admin created: ${env.admin.email}`);
    } else {
      console.log(`ℹ️  Admin account already exists (${env.admin.email}) — skipped.`);
    }

    console.log(`✅ Database '${dbName}' and all tables are ready.`);
  } finally {
    await rootConn.end();
  }
}

if (require.main === module) {
  initializeDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Database initialization error:', err.message);
      process.exit(1);
    });
}

module.exports = { initializeDatabase };
