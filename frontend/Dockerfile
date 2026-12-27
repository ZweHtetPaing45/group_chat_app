FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
COPY mobile/package.json mobile/package.json
RUN npm ci --workspace frontend --include-workspace-root
COPY frontend ./frontend
RUN npm run build -w frontend
FROM nginxinc/nginx-unprivileged:1.27-alpine
ENV TRUSTED_PROXY_CIDR=127.0.0.1
COPY frontend/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 8080

