FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --chmod=644 package.json package-lock.json ./
COPY --chmod=644 backend/package.json ./backend/
COPY --chmod=644 archivos/package.json ./archivos/
COPY --chmod=644 frontend-admin/package.json ./frontend-admin/
COPY --chmod=644 frontend-publico/package.json ./frontend-publico/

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
COPY --chmod=644 backend/prisma.config.ts ./backend/
COPY --chmod=755 backend/entrypoint.sh /usr/local/bin/meaugo-entrypoint
RUN chmod 755 /app/backend /app/archivos /app/frontend-admin /app/frontend-publico \
    && chmod -R u=rwX,go=rX /app/backend/prisma
USER node
EXPOSE 3000
ENTRYPOINT ["meaugo-entrypoint"]
CMD ["node", "backend/dist/index.js"]
