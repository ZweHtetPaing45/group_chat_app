# Architecture

One private group contains all active accounts. Administrators provision accounts from the user management dashboard or the server-side seed command.

The React client holds short-lived access JWTs in memory and uses an HttpOnly refresh cookie. Express routes validate requests and call injected application services. Domain types and repository contracts have no framework dependencies. Prisma implements MySQL persistence. Socket.IO authenticates connections and publishes committed messages. Clients deduplicate messages by ID and reload history after reconnecting.

## Data model

Users own sessions and messages. Read receipts link users and messages with a unique pair. Sessions store only a hash of a random refresh secret. Messages have a per-sender client-generated idempotency key. Indexed creation time and ID support stable cursor pagination.

## HTTP contract

All routes use /api. POST /auth/login, /auth/refresh and /auth/logout manage sessions. GET /auth/me returns the current user. GET /group and /group/members return group details and presence. GET /messages accepts cursor and limit and returns the current generation. POST /messages accepts content, clientId and generation. POST /messages/read accepts messageIds. GET /messages/unread returns count and generation. GET and PATCH /settings manage preferences. GET /health checks database connectivity.

## Socket contract

Connect with an access token in the Socket.IO auth object. Clients emit typing with a boolean. The server emits message:new, presence:update and typing:update. Messages are submitted via HTTP so retrying the same clientId is safe. On reconnect the client refreshes its token and reloads history.

## Message and account management

PATCH /messages/:id edits an owned message with content and revision. DELETE /messages/:id takes a revision and clears the content while retaining the message ID and deletion time. A stale revision returns 409. POST /messages/resolve refreshes loaded messages after reconnect. Socket events message:edited and message:deleted carry the updated message and revision.

Administrators use GET and POST /admin/users, PATCH and DELETE /admin/users/:id, and POST /admin/users/:id/password. Account deletion anonymizes the user row, revokes sessions and preserves the message foreign keys and history. Deactivation and password reset also revoke sessions. Administrators cannot delete or deactivate themselves. The server disconnects affected sockets and emits user:deleted or user:deactivated to other clients. Account updates emit user:updated.

Users can edit or delete their own messages. Administrators can also moderate any message. Authorization is checked against the acting account's current database role. The additive migrations add deletion and edit timestamps, message revisions and a singleton chat generation.

Any authenticated active member or administrator can permanently clear the entire group with DELETE /messages, supplying the current generation and confirmation "DELETE ALL". A transaction locks the chat state, deletes read receipts and messages, and increments the generation. Message writes and read receipts use the same lock. A stale clear or send returns 409. The server emits messages:all-deleted after commit. Clients discard older generations, reset pagination and unread state, and resynchronize on reconnect. Deployment migrations never clear messages.

The clear integration test requires TEST_ALLOW_CHAT_CLEAR=true and a loopback MySQL database named verify or verify_<suffix>. Use an isolated disposable database only.
