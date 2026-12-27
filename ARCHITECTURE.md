# Architecture

One private group contains all active accounts. Administrators provision accounts using the server-side seed command.

The React client holds short-lived access JWTs in memory and uses an HttpOnly refresh cookie. Express routes validate requests and call injected application services. Domain types and repository contracts have no framework dependencies. Prisma implements MySQL persistence. Socket.IO authenticates connections and publishes committed messages. Clients deduplicate messages by ID and reload history after reconnecting.

## Data model

Users own sessions and messages. Read receipts link users and messages with a unique pair. Sessions store only a hash of a random refresh secret. Messages have a per-sender client-generated idempotency key. Indexed creation time and ID support stable cursor pagination.

## HTTP contract

All routes use /api. POST /auth/login, /auth/refresh and /auth/logout manage sessions. GET /auth/me returns the current user. GET /group and /group/members return group details and presence. GET /messages accepts cursor and limit, POST /messages accepts content and clientId. POST /messages/read accepts messageIds. GET /messages/unread returns a count. GET and PATCH /settings manage preferences. GET /health checks database connectivity.

## Socket contract

Connect with an access token in the Socket.IO auth object. Clients emit typing with a boolean. The server emits message:new, presence:update and typing:update. Messages are submitted via HTTP so retrying the same clientId is safe. On reconnect the client refreshes its token and reloads history.
