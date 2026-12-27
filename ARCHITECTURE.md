# Architecture

One private group contains all active accounts. Administrators provision accounts using the server-side seed command.

The React client holds short-lived access JWTs in memory and uses an HttpOnly refresh cookie. Express routes validate requests and call injected application services. Domain types and repository contracts have no framework dependencies. Prisma implements MySQL persistence. Socket.IO authenticates connections and publishes committed messages. Clients deduplicate messages by ID and reload history after reconnecting.

## Data model

Users own sessions and messages. Read receipts link users and messages with a unique pair. Sessions store only a hash of a random refresh secret. Messages have a per-sender client-generated idempotency key. Indexed creation time and ID support stable cursor pagination.

## HTTP contract

All routes use /api. POST /auth/login, /auth/refresh and /auth/logout manage sessions. GET /auth/me returns the current user. GET /group and /group/members return group details and presence. GET /messages accepts cursor and limit, POST /messages accepts content and clientId. POST /messages/read accepts messageIds. GET /messages/unread returns a count. GET and PATCH /settings manage preferences. GET /health checks database connectivity.

## Socket contract

Connect with an access token in the Socket.IO auth object. Clients emit typing with a boolean. The server emits message:new, presence:update and typing:update. Messages are submitted via HTTP so retrying the same clientId is safe. On reconnect the client refreshes its token and reloads history.

## Message and account management

PATCH /messages/:id edits an owned message with content and revision. DELETE /messages/:id takes a revision and clears the content while retaining the message ID and deletion time. A stale revision returns 409. POST /messages/resolve refreshes loaded messages after reconnect. Socket events message:edited and message:deleted carry the updated message and revision.

Administrators use GET and POST /admin/users, PATCH and DELETE /admin/users/:id, and POST /admin/users/:id/password. Account deletion anonymizes the user row, revokes sessions and preserves the message foreign keys and history. Deactivation and password reset also revoke sessions. Administrators cannot delete or deactivate themselves. The server disconnects affected sockets and emits user:deleted or user:deactivated to other clients. Account updates emit user:updated.

Writes lock the acting account and relevant user rows in a consistent order where applicable. Message changes are serialized with the sender's account changes. Authorization is checked against current database state. The additive migration adds deletion and edit timestamps and message revisions.
