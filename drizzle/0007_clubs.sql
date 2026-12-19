-- Teams (clubs) for team matches. One account belongs to at most one club.
CREATE TABLE IF NOT EXISTS clubs (
 id TEXT PRIMARY KEY NOT NULL,
 name TEXT NOT NULL COLLATE NOCASE UNIQUE,
 color TEXT NOT NULL,
 owner TEXT NOT NULL,
 invite TEXT NOT NULL UNIQUE,
 created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS club_members (
 user_id TEXT PRIMARY KEY NOT NULL,
 club_id TEXT NOT NULL,
 joined INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS club_members_club ON club_members(club_id, joined);
