-- Lobby index written by the Room Durable Object. The old duels table is no longer used.
CREATE TABLE IF NOT EXISTS rooms (
 code TEXT PRIMARY KEY NOT NULL,
 title TEXT NOT NULL,
 listed INTEGER NOT NULL DEFAULT 0,
 phase TEXT NOT NULL DEFAULT 'ready',
 occupants INTEGER NOT NULL DEFAULT 0,
 host_on INTEGER NOT NULL DEFAULT 0,
 updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rooms_listing ON rooms(listed,host_on,updated);
