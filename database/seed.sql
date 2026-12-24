USE secure_file_sharing;

INSERT IGNORE INTO users (full_name, email, password_hash, role, storage_quota_bytes)
VALUES (
  'System Administrator',
  'admin@cryptovault.local',
  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
  'admin',
  10737418240
);
