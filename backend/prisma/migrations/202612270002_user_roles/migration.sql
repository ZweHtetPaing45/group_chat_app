ALTER TABLE users ADD COLUMN role ENUM('member','admin') NOT NULL DEFAULT 'member';
