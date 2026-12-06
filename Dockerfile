FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.30.3 --activate
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
RUN pnpm install --frozen-lockfile --prod=false
COPY frontend ./frontend
COPY backend ./backend
FROM base AS web
ENV API_URL=http://api:4000
RUN pnpm --dir frontend build
ENV NODE_ENV=production
EXPOSE 3000
USER node
CMD ["pnpm", "--dir", "frontend", "start"]
FROM base AS api
ENV NODE_ENV=production
EXPOSE 4000
USER node
CMD ["node", "backend/src/server.js"]
FROM base AS app
COPY scripts/start-single.mjs ./scripts/start-single.mjs
ENV API_URL=http://127.0.0.1:4000
ENV NEXT_PUBLIC_API_URL=
RUN pnpm --dir frontend build && chown -R node:node /app/frontend/.next
ENV NODE_ENV=production
ENV API_PORT=4000
ENV PORT=3000
EXPOSE 3000
USER node
CMD ["node", "scripts/start-single.mjs"]
