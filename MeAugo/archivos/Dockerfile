FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY archivos/package.json ./archivos/
COPY frontend-admin/package.json ./frontend-admin/
COPY frontend-publico/package.json ./frontend-publico/
RUN npm ci --workspace archivos --include-workspace-root=false

FROM deps AS build
COPY tsconfig.node.json ./
COPY archivos/tsconfig*.json ./archivos/
COPY archivos/src ./archivos/src
RUN npm run build -w archivos && npm prune --omit=dev --workspace archivos --include-workspace-root=false

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
RUN mkdir -p /app/uploads && chown node:node /app/uploads
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/archivos/dist ./dist
COPY --chmod=644 archivos/package.json ./
USER node
EXPOSE 3001
CMD ["node", "dist/index.js"]
