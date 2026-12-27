# Commons

A private, single-room group chat built with React, TypeScript, Express, Socket.IO, Prisma and MySQL. Accounts are provisioned by an administrator. There is no registration endpoint, room creation, or direct messaging.

## Features

- Username or email sign-in, bcrypt password hashes, short-lived JWT access tokens, rotating HttpOnly refresh cookies and revocable sessions
- Durable text messages, idempotent sending, cursor pagination, read receipts, unread counts, typing and presence
- Responsive desktop panels and mobile drawers, light and dark themes, keyboard-accessible controls and notification preferences
- In-app alerts, optional sound and browser notifications, with permission and secure-context checks
- MySQL migrations, administrator provisioning, health checks, automated tests and container deployment

## Architecture

For a free-tier HTTPS deployment with MySQL and Socket.IO, see the [Railway deployment guide](deploy/railway/README.md).

See [ARCHITECTURE.md](ARCHITECTURE.md) for the data model and transport contract.

The backend separates domain contracts, application use cases, Prisma and security adapters, and HTTP/Socket.IO presentation. Dependencies are assembled in `backend/src/server.ts`. The frontend separates pages, reusable components, API and socket services, session state and chat features.

Messages are written through the authenticated HTTP API before Socket.IO broadcasts them. Retrying a send with the same client ID returns the original message. Reconnection reloads missed history and merges messages by ID. Presence and rate limits are held in process memory, so deploy one backend instance. Horizontal scaling requires a shared Socket.IO adapter, distributed presence and a shared rate-limit store.

## Local setup

Requirements are Node.js 22.18 or later, npm and MySQL 8.0 or later. Create a dedicated database and a database user with permissions on that database.

1. Install dependencies.

   ```sh
   npm ci
   ```

2. Start MySQL and create a database and user with access to it. From an interactive terminal in the project root, run

   ```sh
   npm run setup
   ```

   Enter the MySQL host, port, database name, username and password. Setup creates `backend/.env` with a random JWT secret. It leaves an existing file untouched. The default web origin is `http://localhost:5173`.

   Alternatively, copy `backend/.env.example` to `backend/.env` and fill in `DATABASE_URL` and `JWT_SECRET` yourself. URL-encode special characters in database credentials. Generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Keep the file private.

3. Generate the Prisma client and apply migrations.

   ```sh
   npm run generate -w backend
   npm run migrate -w backend
   ```

4. Provision accounts. Create a private JSON file outside version control using the following structure. Supply a unique password of at least 12 characters and at most 72 UTF-8 bytes for each account.

   ```json
   [
     {
       "username": "team_admin",
       "displayName": "Team Admin",
       "email": "admin@example.com",
       "password": "REPLACE_WITH_A_UNIQUE_PASSWORD"
     }
   ]
   ```

   Set `SEED_USERS_FILE` in `backend/.env` to the file's absolute path and run `npm run seed -w backend`. Remove the private file when it is no longer needed. Usernames contain 3–40 lowercase letters, digits or underscores. Optional fields are `avatar` for an HTTPS image URL and `isActive` for account status.

   To update an existing account, use `npm run seed -w backend -- --update` with the same username and the desired display name and email. Omit the password to preserve it. Changing a password or setting `isActive` to false revokes that user's sessions. Account changes are applied per account.

5. Start both services.

   ```sh
   npm run dev
   ```

   Open `http://localhost:5173`. Vite proxies API and Socket.IO traffic to port 3000. If you change the backend port or origin, update the Vite proxy and `WEB_ORIGIN` accordingly.

## Docker deployment

Docker Compose runs MySQL, a one-shot migration job, the backend and an unprivileged Nginx frontend. The frontend proxies API and WebSocket traffic to the backend. The database is not published to the host.

1. Copy `.env.example` to `.env` in the repository root. Set all passwords and `JWT_SECRET` to strong random values. Use URL-safe hexadecimal values for the MySQL password because Compose constructs the connection URL. Set `WEB_ORIGIN` to the exact public HTTPS origin, with no trailing slash.
2. Configure a TLS reverse proxy on the host in front of the frontend's loopback `HTTP_PORT` (default 8080). Forward WebSocket upgrades for `/socket.io/`. Production requires HTTPS for secure cookies and browser notifications. Configure the proxy to overwrite `X-Forwarded-For` with the client address and set `TRUSTED_PROXY_CIDR` to the proxy address as seen by the frontend container. This lets rate limits distinguish clients safely. The default trusts loopback only.
3. Build and start the services.

   ```sh
   docker compose up --build -d
   docker compose ps
   ```

4. Provision accounts through the migration image. Mount a private account JSON file read-only and pass its container path. On a Unix shell, for example.

   ```sh
   docker compose run --rm --no-deps \
     -v /absolute/path/users.local.json:/run/users.json:ro \
     -e SEED_USERS_FILE=/run/users.json migrate \
     ./node_modules/.bin/tsx backend/prisma/seed.ts
   ```

   Append `--update` to the command for explicit account changes. Restrict access to the file and Docker daemon.

   Grant the first account administrator access using its username from the private seed file.

   ```sh
   docker compose run --rm --no-deps migrate \
     ./node_modules/.bin/tsx backend/prisma/grant-admin.ts YOUR_ADMIN_USERNAME
   ```

   Sign in with that account and select **User management** to create members. The migration image provides the administrator command without exposing a public registration endpoint.

5. Verify `/api/health` through the public origin. Back up the `mysql_data` volume using a database backup procedure and test restoration. Deploy updates by rebuilding and rerunning migrations. Do not remove the volume unless you intend to delete the database.

   `/api/health/live` checks the backend process. `/api/health/ready` and `/api/health` check MySQL connectivity. The frontend container exposes `/healthz` internally.

For non-container production builds, run `npm run build`, apply migrations with `npm run migrate -w backend`, and start the backend with `npm run start -w backend`. Serve `frontend/dist` behind a TLS reverse proxy that routes `/api/` and `/socket.io/` to the backend. Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` and `WEB_ORIGIN`. Set `TRUST_PROXY_HOPS` only to the number of trusted proxies between the client and the backend. The Compose setup uses one trusted Nginx hop.

## API and events

All HTTP routes are under `/api`. Protected routes require `Authorization: Bearer <accessToken>`. Login, refresh and logout require an `Origin` matching `WEB_ORIGIN`. The refresh cookie is scoped to `/api/auth`, HttpOnly, SameSite Strict and Secure in production.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /auth/login | Sign in with `login` and `password` |
| POST | /auth/refresh | Rotate the refresh cookie and issue an access token |
| POST | /auth/logout | Revoke the current session |
| GET | /auth/me | Current user |
| GET | /group | Group name and member count |
| GET | /group/members | Active members and presence |
| GET | /messages | Newest-first history, with optional `cursor` and `limit` |
| POST | /messages | Send `content` and UUID `clientId` |
| POST | /messages/read | Mark up to 200 `messageIds` as read |
| GET | /messages/unread | Unread count |
| GET / PATCH | /settings | Read or update notification and theme preferences |
| GET | /health | Database-backed readiness check |

Socket.IO connects with `auth: { token: accessToken }`. The client emits `typing` with a boolean. The server emits `message:new`, `presence:update` and `typing:update`. Connections expire with the access token. Active sockets are revalidated every 30 seconds to enforce administrator changes. Logout disconnects the current session immediately.

## Administrator interface

Apply migrations and regenerate the Prisma client with the development server stopped.

```sh
npm run generate -w backend
npm run migrate -w backend
npm run grant-admin -w backend -- admin
npm run dev
```

The grant command assigns the administrator role to an existing active account. Substitute its username if needed. Sign out and back in, then select **User management** in the workspace sidebar. Administrators can search accounts and create member accounts. New accounts receive the member role. Only the server-side grant command can promote an account.

The protected endpoints are `GET /api/admin/users` and `POST /api/admin/users`. Account creation accepts `username`, `displayName`, `email` and `password`. Passwords must contain at least 12 characters and fit within bcrypt’s 72-byte limit.

## Notifications

Sound starts after a user interaction unlocks browser audio. Alerts are suppressed for the sender and while the conversation is focused at the latest message. Desktop notifications require permission and a secure context, including HTTPS or localhost. The service worker displays notifications on supported browsers. Permission denial is handled in Preferences.

Notifications require the application to be open and connected. There is no background push delivery after the browser closes.

## Verification

```sh
npm run build
npm test
```

The unit and component suites run without a database. To run the HTTP and Socket.IO integration suite, create a separate MySQL test database, apply migrations to it, and set `TEST_DATABASE_URL` to its connection string before running `npm test`. The suite creates and removes its own test accounts and messages. Never point it at a production database.

## Security and operations

Passwords are hashed with bcrypt at cost 12. Refresh secrets are random and stored as SHA-256 hashes. Access tokens last ten minutes and are held in browser memory. Sessions are checked on protected requests. Refresh rotation uses an atomic update, and the browser serializes refresh requests across tabs when Web Locks is available.

Input validation, request limits, Helmet, origin checks and parameterized Prisma queries protect the API. Message text is rendered as text by React. Keep database and JWT secrets in a secret manager, restrict database access, and rotate secrets and credentials according to your operational policy. Configure TLS, monitoring, backups and infrastructure-level rate limiting before public deployment.

The production container omits development and optional dependencies. The current Prisma 6 CLI dependency tree has npm audit advisories for `deepmerge-ts` and `effect`. These packages are used by the trusted build and migration tooling and are excluded from the runtime image. Review the advisories and plan a Prisma major-version upgrade when validating your deployment. Run `npm audit --omit=dev --omit=optional` to check the runtime dependency set.

## Mobile applications

The Expo workspace in [mobile/README.md](mobile/README.md) contains the Android and iOS clients, build instructions, signing guidance and push notification setup. Both clients use the existing backend and MySQL database.

Account settings includes password change. The protected `POST /api/account/password` endpoint verifies the current password and revokes all sessions after a successful change. Native clients use rotating refresh tokens through `/api/mobile/auth` and store them in the device keychain.

