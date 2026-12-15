PRAGMA foreign_keys = ON;

-- Accounts are linked to a verified identity provider subject.
-- Never store passwords or provider secrets in this database.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  auth_provider TEXT NOT NULL,
  provider_subject TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER,
  UNIQUE (auth_provider, provider_subject)
);

CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  avatar_key TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  game_type TEXT NOT NULL,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('waiting', 'playing', 'finished', 'closed')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER
);

CREATE INDEX idx_rooms_game_status_created
  ON rooms(game_type, status, created_at);

CREATE TABLE room_players (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seat INTEGER NOT NULL,
  joined_at INTEGER NOT NULL,
  last_active_at INTEGER,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'spectator')),
  PRIMARY KEY (room_id, user_id),
  UNIQUE (room_id, seat)
);

CREATE INDEX idx_room_players_user ON room_players(user_id);

-- Store compact, necessary game events only. Live state belongs to the
-- room's Durable Object; this table is for replay/audit when enabled.
CREATE TABLE game_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  sequence_no INTEGER NOT NULL,
  actor_user_id TEXT REFERENCES users(id),
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (room_id, sequence_no)
);

CREATE INDEX idx_game_events_room_sequence
  ON game_events(room_id, sequence_no);

CREATE TABLE game_results (
  room_id TEXT PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL,
  result_json TEXT NOT NULL,
  finished_at INTEGER NOT NULL
);
