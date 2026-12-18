-- PlayHub migration 0007: private direct messages between accepted friends.
CREATE TABLE IF NOT EXISTS direct_messages (
  id TEXT PRIMARY KEY,
  sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_direct_messages_pair
  ON direct_messages(sender_user_id, recipient_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_direct_messages_reverse_pair
  ON direct_messages(recipient_user_id, sender_user_id, created_at);
