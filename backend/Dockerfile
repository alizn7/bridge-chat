# ── Builder stage ──
FROM node:20-alpine AS builder

WORKDIR /app

# OpenSSL & libc6-compat are required by Prisma's query engine on Alpine.
# Without them you get: "Error loading shared library libssl.so.1.1"
RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ── Runner stage ──
FROM node:20-alpine AS runner

WORKDIR /app

# Prisma needs OpenSSL at runtime too.
RUN apk add --no-cache openssl libc6-compat

ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY prisma ./prisma

EXPOSE 4000

# Sync the schema to the database (creates tables on a fresh DB),
# seed the first admin + invite code, then start the server.
CMD ["sh", "-c", "npx prisma db push --skip-generate && node dist/utils/seed.js; node dist/server.js"]
