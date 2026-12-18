-- PlayHub migration 0002: identity, verified phone, social graph and room controls.
-- Apply once to the PLAYHUB_DB D1 database after taking a backup.

ALTER TABLE users ADD COLUMN phone_e164 TEXT;
ALTER TABLE users ADD COLUMN telegram_user_id TEXT;
ALTER TABLE users ADD COLUMN username TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_e164
  ON users(phone_e164) WHERE phone_e164 IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_telegram_user_id
  ON users(telegram_user_id) WHERE telegram_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username
  ON users(username COLLATE NOCASE) WHERE username IS NOT NULL;

-- Store only a keyed hash of the OTP, never the plaintext code.
CREATE TABLE IF NOT EXISTS otp_challenges (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL,
  telegram_user_id TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 8),
  consumed_at INTEGER,
  created_at INTEGER NOT NULL,
  last_sent_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_phone_created
  ON otp_challenges(phone_e164, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_expiry
  ON otp_challenges(expires_at);

-- A user may have only one pending request for a given unordered pair.
CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  requester_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','accepted','rejected','cancelled')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(requester_user_id <> recipient_user_id)
);
CREATE INDEX IF NOT EXISTS idx_friend_requests_recipient_status
  ON friend_requests(recipient_user_id, status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_friend_requests_one_pending_pair
  ON friend_requests(
    CASE WHEN requester_user_id < recipient_user_id THEN requester_user_id ELSE recipient_user_id END,
    CASE WHEN requester_user_id < recipient_user_id THEN recipient_user_id ELSE requester_user_id END
  ) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS friendships (
  user_low_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(user_low_id, user_high_id),
  CHECK(user_low_id < user_high_id)
);
CREATE INDEX IF NOT EXISTS idx_friendships_high ON friendships(user_high_id);

-- Nullable room codes preserve compatibility with existing rooms.
ALTER TABLE rooms ADD COLUMN room_code TEXT;
ALTER TABLE rooms ADD COLUMN is_locked INTEGER NOT NULL DEFAULT 0
  CHECK(is_locked IN (0,1));
ALTER TABLE rooms ADD COLUMN settings_json TEXT NOT NULL DEFAULT '{}';
CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_room_code
  ON rooms(room_code) WHERE room_code IS NOT NULL;
