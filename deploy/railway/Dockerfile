FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY mobile/package.json ./mobile/package.json
RUN npm ci --workspace backend --workspace frontend --include-workspace-root --no-audit --no-fund
COPY backend ./backend
COPY frontend ./frontend
RUN npm run build

FROM base AS runtime-deps
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY mobile/package.json ./mobile/package.json
ENV PRISMA_SKIP_POSTINSTALL_GENERATE=true
RUN npm ci --omit=dev --workspace backend --include-workspace-root --no-audit --no-fund

FROM base AS migration-deps
WORKDIR /opt/migrations
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY mobile/package.json ./mobile/package.json
ENV PRISMA_SKIP_POSTINSTALL_GENERATE=true
RUN npm ci --omit=optional --workspace backend --include-workspace-root --no-audit --no-fund

FROM base AS production
ENV NODE_ENV=production SERVE_FRONTEND=true
COPY --from=runtime-deps /app/node_modules ./node_modules
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=migration-deps /opt/migrations /opt/migrations
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/prisma ./backend/prisma
COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/frontend/dist ./frontend/dist
COPY deploy/railway/predeploy.mjs ./deploy/railway/predeploy.mjs
USER node
CMD ["node", "backend/dist/server.js"]
