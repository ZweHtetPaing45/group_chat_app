-- Additive changes preserve existing accounts and messages.
ALTER TABLE users ADD COLUMN deleted_at DATETIME(3) NULL;
ALTER TABLE messages
  ADD COLUMN edited_at DATETIME(3) NULL,
  ADD COLUMN deleted_at DATETIME(3) NULL,
  ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
