FROM node:22-alpine AS builder
WORKDIR /app

# The app applies its own migrations and uses the engine-free Prisma client, so
# nothing is downloaded from binaries.prisma.sh. Pointing Prisma at an existing
# file stops it from trying.
ENV PRISMA_SCHEMA_ENGINE_BINARY=/bin/true

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json prisma.config.ts ./
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
# prune keeps the Prisma CLI as an optional peer; the server never uses it.
RUN npm run build && npm prune --omit=dev --no-audit --no-fund \
 && rm -rf node_modules/prisma node_modules/typescript node_modules/@prisma/engines \
      node_modules/@prisma/studio-core node_modules/@prisma/dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json docker-entrypoint.sh ./
COPY --chown=node:node prisma/migrations ./prisma/migrations
COPY --chown=node:node demo ./demo

EXPOSE 4000
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
