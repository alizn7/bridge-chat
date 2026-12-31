# Deployment Case Study

This document walks through how Bridge Chat went from a working codebase to a live,
domain-backed, TLS-secured deployment on a single VPS — and, more usefully, through
every problem encountered along the way and how each was diagnosed and fixed.

> Sections 1 to 7 describe version 1 and are kept as the original record.
> [Section 8](#8-upgrading-from-version-1) covers what version 2 changed.

The goal here is not a glossy "it just works" story. The interesting engineering was
in the debugging.

## 1. Target environment

- **Server:** a small VPS (4 GB RAM, 2 vCPU, SSD) — comfortably enough for 100+
  concurrent users (a socket connection costs ~1–2 MB; the whole stack idles well
  under the available RAM).
- **Goal:** everything containerised, reproducible with `docker compose up`, and no
  dependency on foreign CDNs so the app keeps working under restrictive network
  conditions.

## 2. Containerisation

Each service runs in its own container, orchestrated by Docker Compose:

```
bridge_postgres   PostgreSQL 15
bridge_backend    Express + Prisma + Socket.IO  (:4000)
bridge_frontend   Next.js standalone            (:3000)
bridge_nginx      reverse proxy                 (:80)
```

All four share a private Docker **bridge network** and talk to each other by service
name (`backend`, `frontend`, `postgres`). Only nginx's port 80 is published to the
host; the application ports are never directly exposed.

## 3. Problems hit, and the fixes

### 3.1 Prisma could not load `libssl.so.1.1`

**Symptom**

```
Error loading shared library libssl.so.1.1: No such file or directory
```

The backend container started, then crashed immediately and was reported as
`unhealthy`, which blocked every dependent container from starting.

**Cause** — `node:20-alpine` ships OpenSSL 3, but Prisma's query engine expects the
older `libssl 1.1`.

**Fix** — install the compatibility libraries in the Dockerfile, in both the builder
and the runtime stage:

```dockerfile
RUN apk add --no-cache openssl libc6-compat
```

### 3.2 `NEXT_PUBLIC_*` variables resolved to `localhost` in the browser

**Symptom** — after login the browser tried to reach `http://localhost/api/...` and
`http://localhost/socket.io/...` and got `ERR_CONNECTION_REFUSED`, even though the
correct URL was set in `docker-compose.yml`.

**Cause** — this is the key Next.js gotcha: `NEXT_PUBLIC_*` variables are **inlined
into the client bundle at build time**, not read at runtime. Setting them only as
runtime `environment:` had no effect because the bundle was already built with the
fallback (`localhost`).

**Fix** — pass them as build **args** so they exist during `next build`:

```dockerfile
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SOCKET_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL
```

and wire them through compose:

```yaml
build:
  args:
    NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL}
    NEXT_PUBLIC_SOCKET_URL: ${NEXT_PUBLIC_SOCKET_URL}
```

The frontend must be **rebuilt** (not just restarted) whenever these change.

### 3.3 Static assets returned 403 / failed to execute

**Symptom** — the page loaded blank; the console showed Next.js chunks under
`/_next/static/...` failing.

**Cause** — the nginx config did not `include /etc/nginx/mime.types`, so JavaScript
and CSS were served with the wrong `Content-Type` and the browser refused them.

**Fix** — add the MIME types and a dedicated, aggressively-cached location for build
assets:

```nginx
http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    # ...
    location /_next/static/ {
        proxy_pass http://frontend/_next/static/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

(A useful debugging lesson here: `curl -I` against the asset from the server returned
`200`, which proved nginx was fine and the remaining failures were stale browser
cache — confirmed by retrying in a private window.)

### 3.4 Real-time chat kept dropping ("قطع") until a manual refresh

**Symptom** — after a few minutes the connection showed as disconnected and messages
could not be sent until the page was refreshed.

**Cause** — the Socket.IO client was configured with `reconnectionAttempts: 5`; after
five failed reconnects it gave up permanently.

**Fix** — retry indefinitely with a capped back-off:

```ts
reconnectionAttempts: Infinity,
reconnectionDelay: 1000,
reconnectionDelayMax: 10000,
```

### 3.5 Group invite "share" button did nothing

**Symptom** — clicking share threw a React error and copied nothing.

**Cause** — `navigator.clipboard` is only available in **secure contexts** (HTTPS or
`localhost`). Over plain HTTP it is `undefined` and throws.

**Fix** — try the Clipboard API only in a secure context, and fall back to a hidden
`<textarea>` + `document.execCommand('copy')`, which works on any origin.

### 3.6 CORS blocked requests from `www`

**Symptom** — once the domain was attached, users landing on `www.example.com` were
blocked:

```
Access-Control-Allow-Origin has a value 'https://example.com'
that is not equal to the supplied origin 'https://www.example.com'
```

**Cause** — the allowed origin was a single string.

**Fix** — accept a comma-separated list of origins and allow apex, `www`, and the raw
IP:

```ts
const allowedOrigins = (process.env.FRONTEND_URL || '*')
  .split(',').map(o => o.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));
```

## 4. Domain, CDN and TLS

The domain and the VPS were bought from different providers, and the registrar
required routing the domain through its **CDN** rather than a direct A record.

This introduced the **SSL-offloading** model:

```
user  --HTTPS-->  CDN  --HTTP-->  origin nginx (:80)
```

- TLS is terminated at the CDN; the origin only speaks plain HTTP on port 80, so no
  `certbot` was needed on the server itself.
- The CDN's **origin protocol** had to be set to **HTTP** (not "auto"/HTTPS),
  otherwise it tried to reach port 443 on the origin and returned `502 Bad Gateway`.
- **WebSocket passthrough** had to be explicitly enabled on the CDN for real-time
  chat to work.
- "Rewrite HTTP to HTTPS" on the CDN handled mixed-content issues for in-page links.

## 5. Database lifecycle

On container start the backend:

```bash
npx prisma db push --skip-generate   # create/sync schema on a fresh DB
node dist/utils/seed.js              # idempotently create first admin + invite
node dist/server.js                  # start the API
```

The seed is **idempotent** and reads the admin username/password and first invite
code from environment variables, so nothing sensitive lives in the codebase.

## 6. What I would do differently

- Adopt **versioned Prisma migrations** instead of `db push` for a long-lived
  production database, so schema changes are auditable and reversible.
- Add a small **CI step** that builds both images on every push to catch the kind of
  environment-specific build failures above before they reach the server.
- Add structured request logging and a metrics endpoint for observability.

## 7. Capacity (back-of-envelope)

For the 4 GB / 2-core VPS:

- ~1–2 MB RAM per online socket -> ~200 MB for 100 concurrent users.
- backend + frontend + postgres baseline -> ~500 MB.
- A short text message is ~1 KB on the wire, so 100 users x 100 messages/day is on
  the order of ~10 MB/day — a 100 GB monthly allowance lasts a long time.

Conclusion: this single node comfortably handles well over 100 active users.

## 8. Upgrading from version 1

### Steps

```bash
devops/backup.sh          # take a backup first
git pull
cd devops
docker compose --env-file ../.env up -d --build
```

The database volume keeps its name, so the data stays where it is. On start the
backend sees that the tables were made by `prisma db push`, records that state as
migration `0001_init`, and applies `0002_gozar` in one transaction. If anything
fails, the transaction rolls back and the old tables are untouched.

- Chats, groups, messages and invite codes are kept. Old messages count as read.
- The owner of each group comes from the audit log. If the log has no record, the
  member with the oldest account becomes the owner.
- `JWT_SECRET` must have at least 32 characters. The server refuses to start otherwise.
- Behind a CDN, add `TRUST_PROXY=2` to `.env`.
- Going back to version 1 needs the backup, because the member table has changed.

### What changed, and why

| Version 1 | Version 2 |
|---|---|
| `next build` failed on type errors | Builds, and CI checks it on every push |
| Any signed-in user could join any chat's socket room by its number | The server picks the rooms from the member list |
| A blocked user stayed signed in until the token expired | Blocking, role changes and password resets apply at once |
| Two people could use the last place of an invite code | The limit is checked inside the update itself |
| nginx and the app saw every visitor as one IP | Real IPs, through `TRUST_PROXY` |
| `/api/auth/me` shared the login rate limit | Only login and registration have the strict limit |
| Images were sent as text and rejected by the 2000-character limit | Separate uploads on disk, with progress |
| Closing one tab marked the user offline | Offline only after the last tab closes |
| `prisma db push` on boot | Versioned migrations |
| A rebuild for every domain | One image for any domain |
| Every message wrote a row in the audit log | Messages and searches are no longer logged |

### Restoring a backup

Into an empty install, from the `devops` folder:

```bash
docker compose --env-file ../.env up -d postgres
gunzip -c bridge_<stamp>.sql.gz | docker exec -i bridge_postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'
docker compose --env-file ../.env up -d --build
docker exec -i bridge_backend tar -C /app -xzf - < uploads_<stamp>.tar.gz
```
