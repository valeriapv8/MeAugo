FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.web.json ./
COPY backend/package.json ./backend/
COPY archivos/package.json ./archivos/
COPY frontend-admin/package.json ./frontend-admin/
COPY frontend-publico/package.json ./frontend-publico/
RUN npm ci --workspace frontend-admin --include-workspace-root=false
COPY frontend-admin ./frontend-admin
RUN npm run build -w frontend-admin

FROM nginx:1.28-alpine
COPY --from=build /app/frontend-admin/dist /usr/share/nginx/html/admin
COPY infra/nginx/admin.conf /etc/nginx/conf.d/default.conf
