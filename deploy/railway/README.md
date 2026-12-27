# Railway deployment

## Architecture and cost

The Node service builds the existing Vite frontend and serves its static files, REST API and Socket.IO from the same HTTPS origin. This preserves the existing secure, HttpOnly, SameSite=Strict refresh cookie. A separate MySQL service uses a persistent volume and private Railway networking. No database public TCP proxy is needed for normal operation. Run one application replica because presence and Socket.IO broadcasts are held in memory.

Railway's $0 Free plan includes $5 of usage each month, one project, up to three services, one 0.5 GB volume and a generated domain per service. Each service is limited to 0.5 GB RAM and 1 vCPU. Usage includes CPU, RAM, storage and egress. Services can sleep after 5–10 minutes without outbound traffic and wake on demand. Open database connections and WebSockets can keep them awake. When the allowance is exhausted, services stop until the next billing cycle. This is suitable for small deployments with variable availability, not a guaranteed always-on service. New accounts may start on a separate 30-day trial. Select Free and do not add payment details or upgrade. Check the dashboard's current usage and plan before deployment.

Provider comparison, checked December 2026

| Provider | Fit |
| --- | --- |
| Railway | Chosen for a persistent Node service, private MySQL and HTTPS in one project. Monthly usage cap applies. |
| Render | Free web services spin down after inactivity, have ephemeral filesystems and do not include a free persistent MySQL service. |
| Vercel | Good static hosting. Function WebSockets have execution-duration limits, and a separate origin complicates the existing strict cookies. |
| Cloudflare Pages | Good static hosting. Pages alone does not run this existing long-lived Express/Socket.IO server or MySQL. |

Sources: [Railway Free](https://docs.railway.com/pricing/free-plan), [Railway MySQL](https://docs.railway.com/databases/mysql), [private networking](https://docs.railway.com/networking/private-networking), [Render Free](https://render.com/docs/free), [Render MySQL](https://render.com/hosting/mysql), [Vercel WebSockets](https://vercel.com/docs/functions/websockets), [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/).

## Deploy

1. Sign in to Railway and connect GitHub to the repository containing this code. Use the Free plan. Commit and push the reviewed deployment changes to the branch selected for deployment. Check that .env files and *.local.json are excluded.
2. Create an empty project, then add a MySQL service. Keep its volume attached and public networking disabled. The template exposes MYSQL_URL as a reference variable.
3. Add the GitHub repository as a service. Keep the source root at the repository root. Set RAILWAY_DOCKERFILE_PATH to deploy/railway/Dockerfile. The Dockerfile builds both workspaces. Keep the default Docker start command.
4. Configure the service variables below. Generate a public Railway domain under Networking and set WEB_ORIGIN to that exact HTTPS origin, without a trailing slash. If necessary, redeploy after setting the generated domain.
5. In service deployment settings, set the pre-deploy command to `node deploy/railway/predeploy.mjs` and the health check path to `/api/health/ready`. The pre-deploy command runs Prisma migrations against the referenced MySQL service. A migration failure stops deployment.
6. Create the first administrator by setting all three BOOTSTRAP_ADMIN variables before deployment. The password must be at least 12 characters and at most 72 UTF-8 bytes. Bootstrap creates an admin only when the username and email are unused. It never resets an existing password or promotes an existing member. Remove these variables after successful provisioning. Administrators can create members in the app.
7. Verify the public domain, readiness, login and WebSocket with the smoke test below. Check two browser sessions for chat and notification behavior.

### Service variables

| Variable | Value |
| --- | --- |
| RAILWAY_DOCKERFILE_PATH | deploy/railway/Dockerfile |
| NODE_ENV | production |
| SERVE_FRONTEND | true |
| DATABASE_URL | Reference the MySQL service's MYSQL_URL using Railway's variable picker, for example `${{MySQL.MYSQL_URL}}` if the service is named MySQL. |
| JWT_SECRET | A new random secret of at least 32 characters. Generate locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. |
| WEB_ORIGIN | The generated public HTTPS origin, without a trailing slash |
| GROUP_NAME | Optional, defaults to Commons |
| REFRESH_DAYS | Optional, defaults to 14 |
| TRUST_PROXY_HOPS | Default 0. Set to 1 only after confirming a single trusted ingress proxy; rate limits otherwise see the proxy address. |
| BOOTSTRAP_ADMIN_USERNAME | Temporary initial administrator username |
| BOOTSTRAP_ADMIN_EMAIL | Temporary initial administrator email |
| BOOTSTRAP_ADMIN_PASSWORD | Temporary initial administrator password |

Railway supplies PORT. Do not set a fixed port or put secrets in Vite variables. The private database URL stays in the backend. Railway encrypts inter-service traffic with WireGuard. Browser notifications require permission and a secure context. Sound requires a user interaction to unlock playback.

## Data and recovery

Migrations initialize a fresh hosted database with the existing schema and indexes. They do not modify the local database or upload local accounts or messages. For an existing data transfer, first make a verified local backup using `mysqldump --single-transaction --routines --triggers`, then plan an import into an empty hosted database. Review privacy and account/session handling before transferring private data. Do not import over an initialized live database. The optional Railway public TCP proxy exposes MySQL externally. If it is needed for an approved import, restrict access where possible, use TLS with certificate verification, and remove the proxy afterwards. Never put the connection URL in source control. Prefer a private-network migration job for imports.

The single-node free database has no automatic failover. Arrange and verify independent encrypted backups. Check storage usage and test restore procedures before relying on it for important conversations.

## Verify and redeploy

From the repository root after `npm ci`, set SMOKE_BASE_URL to the actual public HTTPS origin and SMOKE_USERNAME and SMOKE_PASSWORD to a test account in your shell environment. Run `node deploy/railway/smoke-test.mjs`. This checks frontend HTML, database readiness, login, authenticated APIs, WebSocket authentication and logout. Set SMOKE_SEND_MESSAGE=true to additionally send a visible test message and check its broadcast and persistence. This writes a real message to the group. Do not save passwords in shell scripts or commit them. Clear environment variables when finished.

Open two independent browser sessions, send a message, check presence and typing, reload to confirm history, and test notification permission and sound in a background tab. Browsers may block notifications or audio until permission or interaction is granted.

Push future changes to the connected branch to trigger a rebuild. Pre-deploy migrations run before the new application starts. Review migration compatibility and back up before schema changes. Check deployment logs, readiness and usage after each deployment. Keep one application replica until a shared Socket.IO adapter and distributed presence are implemented.
