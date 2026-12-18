-- PlayHub migration 0003: rate-limit Telegram code-only login verification.
-- Apply after migrations 0001 and 0002 on a staging database first.
-- The bucket key is an HMAC of the client IP and is not reversible to the IP address.

CREATE TABLE IF NOT EXISTS auth_login_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  updated_at INTEGER NOT NULL
);
