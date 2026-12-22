-- PlayHub roles: all verified accounts are players; one may additionally be an admin.
-- Admin assignment is derived server-side from the verified phone fingerprint,
-- never from a client-supplied role or username.
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'
  CHECK (role IN ('user', 'admin'));

CREATE INDEX IF NOT EXISTS idx_users_role_created
  ON users(role, created_at);
