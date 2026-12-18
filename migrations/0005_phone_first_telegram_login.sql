-- Pending phone-first Telegram login handshakes.
-- Store only the keyed phone fingerprint and a hash of the opaque Telegram deep-link nonce.
CREATE TABLE IF NOT EXISTS telegram_login_requests (
  request_hash TEXT PRIMARY KEY,
  phone_hash TEXT NOT NULL,
  telegram_user_id TEXT,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  consumed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_telegram_login_requests_user_expiry
  ON telegram_login_requests(telegram_user_id, expires_at DESC)
  WHERE consumed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_telegram_login_requests_expiry
  ON telegram_login_requests(expires_at);
