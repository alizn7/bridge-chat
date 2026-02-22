# Bridge Chat (پل)

A self-hosted, invite-only real-time chat application built to run **entirely on a
single VPS with no external CDN or third-party dependencies** — designed to stay
usable on restricted / national-internet conditions.

This repository is as much a **DevOps case study** as it is an app: the hardest and
most interesting part of the project was taking a working codebase and getting it
deployed, reachable over a custom domain, secured with TLS, and stable under real
network conditions. The deployment story — every failure and its fix — is written
up in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

> **Stack:** Node.js · TypeScript · Express · Prisma · PostgreSQL · Socket.IO · Next.js 14 · Tailwind CSS · Docker Compose · nginx

---

## Features

- **Invite-only registration** — accounts can only be created with a valid invite code.
- **Direct & group chat** with shareable group invite links.
- **Real-time messaging** over WebSockets (Socket.IO) with typing indicators and online/offline presence.
- **Admin panel** — user management (block / role / password reset), invite-code management, and an audit log.
- **PWA** — installable on mobile, app-like experience.
- **Privacy-conscious & CDN-free** — fonts and assets are self-hosted so the app does not depend on reaching foreign servers.
- **Hardened edges** — Helmet security headers, per-route rate limiting, and bcrypt password hashing.

## Architecture

Three containerised services plus an nginx reverse proxy, all on a private Docker
bridge network. Only port 80 is exposed to the host.

```
                Browser
                   |  HTTPS
                   v
        +----------------------+
        | CDN (TLS termination)|      <- SSL offloading: HTTPS to the user,
        +----------------------+         HTTP to the origin
                   |  HTTP
                   v
        +----------------------+
        |   nginx  (port 80)   |
        +----------+-----------+
                   |
   +---------------+------------------------+
   |               |                        |
   v               v                        v
/api/*  -->  backend:4000      /socket.io -->  backend:4000 (WS)
                               /*         -->  frontend:3000
                                                     |
                               backend:4000 -->  postgres:5432
```

| Layer     | Tech                                                | Responsibility                                |
|-----------|-----------------------------------------------------|-----------------------------------------------|
| Frontend  | Next.js 14 (App Router, standalone build), Tailwind | UI, served on port 3000                       |
| Backend   | Node.js, Express, Prisma, Socket.IO                 | REST API, auth (JWT), real-time messaging     |
| Database  | PostgreSQL 15                                        | Users, conversations, messages, invites, logs |
| Proxy     | nginx                                               | Reverse proxy, rate limiting, static caching  |

## Quick start (local)

Requirements: Docker + Docker Compose.

```bash
# 1. Configure
cp .env.example .env
#    then edit .env and set strong values for:
#    POSTGRES_PASSWORD, JWT_SECRET, ADMIN_PASSWORD
#    (generate a secret with:  openssl rand -hex 48)

# 2. Build & run
cd devops
docker compose up -d --build

# 3. Open
#    App:   http://localhost
#    Admin: http://localhost/admin   (login with ADMIN_USERNAME / ADMIN_PASSWORD)
```

On first boot the backend container automatically syncs the database schema and
seeds the first admin user and invite code from your `.env` values.

## Production deployment

The full walkthrough — connecting a domain through a CDN, SSL offloading, baking
build-time environment variables, CORS for apex + `www`, and every error hit along
the way — lives in **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)**.

Key production notes:

- Set `FRONTEND_URL`, `NEXT_PUBLIC_API_URL`, and `NEXT_PUBLIC_SOCKET_URL` in `.env`
  to your real domain **before building** — `NEXT_PUBLIC_*` values are inlined into
  the client bundle at build time, not read at runtime.
- `FRONTEND_URL` accepts a comma-separated list so the apex domain, `www`, and the
  raw IP can all pass CORS:
  `FRONTEND_URL=https://example.com,https://www.example.com`
- If a CDN terminates TLS, point the CDN's origin protocol at **HTTP** (the origin
  nginx listens on port 80) and enable **WebSocket** passthrough for real-time chat.

## Project structure

```
bridge-chat/
|-- backend/                # Node.js + Express + Prisma API
|   |-- prisma/schema.prisma
|   |-- src/
|   |   |-- controllers/    # request handlers
|   |   |-- services/       # business logic (auth, users, messages, admin)
|   |   |-- sockets/        # Socket.IO real-time handlers
|   |   |-- middleware/     # auth & admin guards
|   |   |-- utils/          # jwt, logger, seed
|   |   `-- server.ts       # app entry / CORS / wiring
|   `-- Dockerfile
|-- frontend/               # Next.js 14 (App Router)
|   |-- app/                # routes: auth, chat, admin, join
|   |-- components/chat/    # message bubble, sidebar, input
|   |-- hooks/              # useSocket, useAuth
|   |-- lib/                # api client, admin api, socket client
|   `-- Dockerfile
|-- devops/
|   |-- docker-compose.yml  # orchestrates all services
|   |-- nginx/nginx.conf    # reverse proxy + rate limits + static caching
|   |-- backup.sh / healthcheck.sh
|   `-- tunnel/             # optional relay (Rathole / FRP) notes
|-- docs/
|   |-- DEPLOYMENT.md       # the deployment case study (read this!)
|   `-- RESUME.md           # resume summary of the project
`-- .env.example
```

## Security notes

- No secrets are committed. All credentials come from `.env` (gitignored); the
  repository ships only `.env.example` with placeholders.
- Passwords are hashed with bcrypt (12 rounds). Auth is stateless via JWT.
- nginx applies per-route rate limiting (stricter on `/api/auth/`).
- Change the seeded admin password immediately after first login.

## Roadmap / known limitations

- **Message reply / threading** — designed but not yet implemented.
- **Image upload** — wired through the backend; UI polish pending.
- **Migrations** — the project currently uses `prisma db push` on boot; a versioned
  migration history is a natural next step for a long-lived deployment.
- **Reliable connectivity for certain mobile carriers** under heavy filtering needs
  a dedicated relay/tunnel (see `devops/tunnel/`).

## License

MIT — see [`LICENSE`](LICENSE).
