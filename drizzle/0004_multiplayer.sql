CREATE TABLE game_sessions (
 token TEXT PRIMARY KEY NOT NULL,
 owner TEXT NOT NULL,
 expires INTEGER NOT NULL
);
