-- PlayHub progression: XP, levels, badges and a server-backed leaderboard.
-- XP is earned from completed games only; it is never wagered or deducted.
CREATE TABLE IF NOT EXISTS player_progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),
  games_played INTEGER NOT NULL DEFAULT 0 CHECK(games_played >= 0),
  wins INTEGER NOT NULL DEFAULT 0 CHECK(wins >= 0),
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS player_badges (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, badge_id)
);
CREATE TABLE IF NOT EXISTS game_progress_awards (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  xp_awarded INTEGER NOT NULL CHECK(xp_awarded >= 0),
  outcome TEXT NOT NULL CHECK(outcome IN ('win','participation','draw')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY(room_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_player_progress_leaderboard
  ON player_progress(xp DESC, wins DESC, games_played ASC);
