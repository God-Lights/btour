CREATE TABLE solo (
 owner TEXT PRIMARY KEY NOT NULL,
 player TEXT UNIQUE NOT NULL,
 best INTEGER,
 achieved INTEGER,
 ticket TEXT,
 started INTEGER
);
