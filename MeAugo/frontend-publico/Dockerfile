FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.web.json ./
COPY backend/package.json ./backend/
COPY archivos/package.json ./archivos/
COPY frontend-admin/package.json ./frontend-admin/
COPY frontend-publico/package.json ./frontend-publico/
RUN npm ci --workspace frontend-publico --include-workspace-root=false
COPY frontend-publico ./frontend-publico
RUN npm run build -w frontend-publico

FROM nginx:1.28-alpine
ENV NGINX_ENVSUBST_FILTER=^MEAUGO_REPLICA$
COPY --from=build /app/frontend-publico/dist /usr/share/nginx/html
COPY infra/nginx/publico.conf.template /etc/nginx/templates/default.conf.template
