-- PlayHub migration 0004: keep a keyed phone fingerprint, not the raw phone number.
-- Apply after migrations 0002 and 0003. The PHONE_HASH_SECRET must remain stable.

DROP INDEX IF EXISTS idx_users_phone_e164;
DROP INDEX IF EXISTS idx_otp_phone_created;

ALTER TABLE users DROP COLUMN phone_e164;
ALTER TABLE otp_challenges DROP COLUMN phone_e164;

ALTER TABLE users ADD COLUMN phone_hash TEXT;
ALTER TABLE otp_challenges ADD COLUMN phone_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_hash
  ON users(phone_hash) WHERE phone_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_otp_phone_hash_created
  ON otp_challenges(phone_hash, created_at DESC);
