-- Service profiles for GL Account users. Nicknames are unique ignoring case.
CREATE TABLE IF NOT EXISTS profiles (
 user_id TEXT PRIMARY KEY NOT NULL,
 nickname TEXT NOT NULL COLLATE NOCASE UNIQUE,
 number INTEGER NOT NULL,
 team TEXT NOT NULL,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS game_sessions_owner ON game_sessions(owner);
