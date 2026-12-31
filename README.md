<div align="center">

<img src="frontend/public/icon.svg" width="72" alt="">

# Gozar · Bridge Chat

**A self-hosted, invite-only messenger that keeps working on unreliable networks.**

[![CI](https://github.com/alizn7/bridge-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/alizn7/bridge-chat/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-ff7253)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-0d4f5b)

**English** · [فارسی](README.fa.md) · [Deployment case study](docs/DEPLOYMENT.md)

</div>

![Gozar landing page](docs/screenshots/home.webp)

Gozar ("passage" in Persian) is a private messenger for small teams. The whole system runs on
one VPS: web app, API, database and files. It needs no CDN, web font, push service or other
third party, so it stays usable when international connectivity does not.

## Engineering highlights

| Problem | What I did | Code |
|---|---|---|
| Connections drop in the middle of sending | Messages wait in a persistent outbox and carry a client-generated ID with a unique index, so a retry is stored **once** and in order | [`ChatProvider`](frontend/components/chat/ChatProvider.tsx), [`message.service`](backend/src/services/message.service.ts) |
| Any signed-in client could listen to any chat (version 1) | The server picks the socket rooms from the member list. Clients cannot ask to join one | [`chat.socket`](backend/src/sockets/chat.socket.ts) |
| A JWT stays valid after an account is blocked | Tokens carry a version. Blocking or a password reset ends every open session at once | [`auth.middleware`](backend/src/middleware/auth.middleware.ts) |
| Live databases were created with `db push`, with no history | A migration runner detects them, records a baseline and upgrades them in one transaction, with no data loss | [`migrate`](backend/src/utils/migrate.ts), [`0002_gozar`](backend/prisma/migrations/0002_gozar/migration.sql) |
| Builds fail where `binaries.prisma.sh` is blocked | Prisma runs without native engines, so the image needs only npm | [`Dockerfile`](backend/Dockerfile) |
| Two people race for the last seat of an invite code | The limit is part of the `UPDATE` condition, not a separate check | [`auth.service`](backend/src/services/auth.service.ts) |
| Uploaded files share an origin with the app | Types come from the file's bytes. Unknown types are served as sandboxed downloads | [`upload.service`](backend/src/services/upload.service.ts) |

## Measured

One backend process on 2 vCPUs, sharing them with PostgreSQL and the load generator. Groups of
20 people, each person sending one message per second for 20 seconds.

| Online users | Messages/s | Deliveries/s | p50 | p95 | Lost |
|---|---|---|---|---|---|
| 100 | 100 | 1,900 | 9 ms | 18 ms | 0 of 38,000 |
| 200 | 200 | 3,800 | 41 ms | 291 ms | 0 of 76,000 |

The time is from pressing send to arrival at another member. At 300 messages per second this
machine is saturated and delays grow to seconds. Reproduce it with `npm run bench`
([source](backend/bench/realtime.ts)).

## Screenshots

| Chat | Dark mode |
|---|---|
| ![Group chat](docs/screenshots/chat.webp) | ![Dark mode](docs/screenshots/chat-dark.webp) |
| **Admin dashboard** | **Phone** |
| ![Admin dashboard](docs/screenshots/admin.webp) | ![Phone layout](docs/screenshots/mobile.webp) |

<details>
<summary>More screens</summary>

| | |
|---|---|
| ![Register](docs/screenshots/register.webp) | ![Group invite](docs/screenshots/join.webp) |
| ![Users](docs/screenshots/users.webp) | ![Invite codes](docs/screenshots/invites.webp) |
| ![Audit log](docs/screenshots/logs.webp) | ![Settings](docs/screenshots/settings.webp) |

</details>

## Features

- **Chat:** direct and group chats, replies, reactions, editing, delete for everyone, pinned messages
- **Media:** images, files and voice messages. Photos are resized in the browser, which also strips GPS data
- **Awareness:** read receipts, unread counts, typing, online status and last seen
- **Search** across all messages, with a jump to the result in its context
- **Admin:** daily activity, live service status, users, invite codes and an audit log that never contains message text
- **Interface:** right-to-left Persian, light and dark themes, phone layout, installable PWA

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| C["CDN<br/>optional TLS"]
  C -->|HTTP| N["nginx :80<br/>routing, rate limits"]
  N -->|"/"| F["frontend :3000<br/>Next.js"]
  N -->|"/api, /socket.io"| A["backend :4000<br/>Express, Socket.IO"]
  A --> P[("PostgreSQL")]
  A --> U[("uploads volume")]
```

How one message survives a dropped connection:

```mermaid
sequenceDiagram
  participant A as Sender
  participant S as Backend
  participant D as PostgreSQL
  participant B as Other members
  A->>A: save to outbox with clientId
  A->>S: message:send (clientId)
  S->>D: INSERT, unique (senderId, clientId)
  S-->>B: message:new
  S--xA: ack lost, connection drops
  Note over A,S: reconnect
  A->>S: message:send (same clientId)
  S->>D: already stored
  S-->>A: ack with the stored message
  A->>A: remove from outbox
```

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | Node.js 22, Express, Socket.IO, Prisma 7 |
| Data | PostgreSQL 15, versioned SQL migrations |
| Operations | Docker Compose, nginx, GitHub Actions, Prometheus metrics, backup and health scripts |

## Quality

- **Integration tests** run against a real PostgreSQL and real sockets. They cover invite races, duplicate
  sends, access control, revoked sessions and upgrading a version 1 database.
- **CI** type-checks both apps, runs the tests, then starts the full Docker stack and checks every
  service through nginx.
- **Observability:** `/ready` for health checks and `/metrics` for Prometheus. nginx keeps the metrics private.

## Quick start

Requires Docker with Compose.

```bash
git clone https://github.com/alizn7/bridge-chat.git && cd bridge-chat
cp .env.example .env
# set POSTGRES_PASSWORD, JWT_SECRET (openssl rand -hex 48) and ADMIN_PASSWORD

cd devops
docker compose --env-file ../.env up -d --build
```

Open `http://localhost` and sign in with `ADMIN_USERNAME` and `ADMIN_PASSWORD`.

To look around with sample data, on an empty install that is not public:

```bash
docker compose --env-file ../.env exec -e DEMO_PASSWORD=pick-one backend node dist/utils/demo.js
# then sign in as ali.dev
```

Behind a CDN, set `TRUST_PROXY=2` and enable WebSocket passthrough. The
[deployment case study](docs/DEPLOYMENT.md) covers the real failures from putting this on a VPS,
how each one was diagnosed, and how to upgrade from version 1.

<details>
<summary>Development without Docker</summary>

```bash
# backend: needs PostgreSQL, and DATABASE_URL in backend/.env
cd backend && npm install && npx prisma generate
npm run db:migrate
DEMO_PASSWORD=demo1234 npm run db:demo
npm run dev                                                  # localhost:4000

# frontend
cd frontend && npm install
NEXT_PUBLIC_SOCKET_URL=http://localhost:4000 npm run dev     # localhost:3000

# tests create and drop their own databases
cd backend && TEST_DATABASE_URL=postgresql://postgres@localhost:5432/postgres npm test
```

If `prisma generate` cannot reach `binaries.prisma.sh`, prefix it with
`PRISMA_SCHEMA_ENGINE_BINARY=/bin/true`. Generating the client does not need that binary.

</details>

## Project layout

```
backend/    prisma/ (schema, migrations)   src/ (routes, controllers, services, sockets)   test/   bench/
frontend/   app/ (pages)   components/ (chat, admin, scene, landing)   lib/ (API, socket, formatting)
devops/     docker-compose.yml   nginx/   backup.sh   healthcheck.sh   tunnel/
docs/       DEPLOYMENT.md   screenshots/
```

## Known limits

- Messages are not end-to-end encrypted. Whoever runs the server can read the database.
- Voice recording and browser notifications need HTTPS.
- Notifications arrive while the app is open in the background. Web Push would depend on Google's and Apple's servers.
- Anyone who has the full address of a file can open it. The addresses are random UUIDs.
- The backend runs as one instance. Scaling out needs a Redis adapter for Socket.IO.

## License

[MIT](LICENSE). Bundled fonts: Vazirmatn and Lalezar, under the SIL Open Font License 1.1.
