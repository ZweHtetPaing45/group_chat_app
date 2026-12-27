CREATE TABLE users (
 id VARCHAR(32) NOT NULL PRIMARY KEY, username VARCHAR(40) NOT NULL,
 display_name VARCHAR(80) NOT NULL, email VARCHAR(254) NOT NULL,
 password_hash VARCHAR(60) NOT NULL, avatar VARCHAR(500), is_active BOOLEAN NOT NULL DEFAULT true,
 sound_enabled BOOLEAN NOT NULL DEFAULT true, desktop_enabled BOOLEAN NOT NULL DEFAULT false,
 theme VARCHAR(10) NOT NULL DEFAULT 'system',
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) NOT NULL,
 UNIQUE KEY users_username_key(username), UNIQUE KEY users_email_key(email)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE messages (
 id VARCHAR(32) NOT NULL PRIMARY KEY, sender_id VARCHAR(32) NOT NULL, client_id VARCHAR(36) NOT NULL,
 message_type VARCHAR(16) NOT NULL DEFAULT 'text', content TEXT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) NOT NULL,
 UNIQUE KEY messages_sender_id_client_id_key(sender_id,client_id),
 KEY messages_created_at_id_idx(created_at,id),
 CONSTRAINT messages_sender_id_fkey FOREIGN KEY(sender_id) REFERENCES users(id) ON DELETE RESTRICT
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE message_reads (
 id VARCHAR(32) NOT NULL PRIMARY KEY, user_id VARCHAR(32) NOT NULL, message_id VARCHAR(32) NOT NULL,
 read_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE KEY message_reads_user_id_message_id_key(user_id,message_id), KEY message_reads_message_id_idx(message_id),
 CONSTRAINT message_reads_user_id_fkey FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 CONSTRAINT message_reads_message_id_fkey FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE sessions (
 id VARCHAR(32) NOT NULL PRIMARY KEY, user_id VARCHAR(32) NOT NULL, token_hash CHAR(64) NOT NULL,
 expires_at DATETIME(3) NOT NULL, revoked_at DATETIME(3), created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 KEY sessions_user_id_idx(user_id), KEY sessions_expires_at_idx(expires_at),
 CONSTRAINT sessions_user_id_fkey FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

