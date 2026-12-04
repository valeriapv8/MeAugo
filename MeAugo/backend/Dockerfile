FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY archivos/package.json ./archivos/
COPY frontend-admin/package.json ./frontend-admin/
COPY frontend-publico/package.json ./frontend-publico/
RUN chmod a+r package.json package-lock.json backend/package.json archivos/package.json frontend-admin/package.json frontend-publico/package.json

FROM base AS build
COPY backend/prisma ./backend/prisma
COPY backend/prisma.config.ts ./backend/
RUN npm ci --workspace backend --include-workspace-root=false
COPY tsconfig.node.json ./
COPY backend/tsconfig*.json ./backend/
COPY backend/src ./backend/src
RUN npm run generate -w backend && npm run build -w backend \
    && npm prune --omit=dev --workspace backend --include-workspace-root=false

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/prisma ./backend/prisma
COPY backend/prisma.config.ts ./backend/
COPY backend/entrypoint.sh /usr/local/bin/meaugo-entrypoint
RUN chmod 755 /usr/local/bin/meaugo-entrypoint
USER node
EXPOSE 3000
ENTRYPOINT ["meaugo-entrypoint"]
CMD ["node", "backend/dist/index.js"]
