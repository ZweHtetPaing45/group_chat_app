-- A singleton serializes group clears with message writes.
CREATE TABLE chat_state (
  id INTEGER NOT NULL,
  generation INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
INSERT INTO chat_state (id, generation) VALUES (1, 0);
