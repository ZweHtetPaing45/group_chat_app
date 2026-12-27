CREATE TABLE push_devices (
  id VARCHAR(32) NOT NULL PRIMARY KEY,
  session_id VARCHAR(32) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  token_cipher VARCHAR(512) NOT NULL,
  foreground_until DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY push_devices_session_id_key (session_id),
  UNIQUE KEY push_devices_token_hash_key (token_hash),
  CONSTRAINT push_devices_session_id_fkey FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE push_deliveries (
  id VARCHAR(32) NOT NULL PRIMARY KEY,
  message_id VARCHAR(32) NOT NULL,
  device_id VARCHAR(32) NOT NULL,
  state VARCHAR(16) NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  ticket_id VARCHAR(100) NULL,
  next_attempt_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  lease_until DATETIME(3) NULL,
  lease_owner VARCHAR(36) NULL,
  UNIQUE KEY push_deliveries_message_id_device_id_key (message_id,device_id),
  KEY push_deliveries_state_next_attempt_at_idx (state,next_attempt_at),
  KEY push_deliveries_device_id_idx (device_id),
  CONSTRAINT push_deliveries_message_id_fkey FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT push_deliveries_device_id_fkey FOREIGN KEY (device_id) REFERENCES push_devices(id) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
