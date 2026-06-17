# Bridge Chat (پلترنت)

**[فارسی](#فارسی) · [English](#english)**

---

<a name="فارسی"></a>
<div dir="rtl" align="right">

# پل (Bridge Chat)

یک پیام‌رسان بلادرنگِ **self-hosted** و دعوت‌نامه‌ای که طوری ساخته شده که **کاملاً روی یک سرور (VPS) و بدون هیچ CDN یا وابستگی خارجی** کار کند — برای پایداری در شرایط شبکه‌ی محدود/ملی.

این ریپو به‌اندازه‌ی یک اپلیکیشن، یک **مطالعه‌ی موردی DevOps** هم هست: سخت‌ترین و جالب‌ترین بخش پروژه، گرفتنِ یک کدِ کارا و رساندنش به یک دیپلویِ زنده، روی دامنه‌ی اختصاصی، امن با TLS، و پایدار در شرایط واقعی شبکه بود. شرح کامل دیپلوی — هر خطا و راه‌حلش — در [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) آمده.

> **استک:** Node.js · TypeScript · Express · Prisma · PostgreSQL · Socket.IO · Next.js 14 · Tailwind CSS · Docker Compose · nginx

## ویژگی‌ها

- **ثبت‌نام دعوت‌نامه‌ای** — حساب فقط با کد دعوت معتبر ساخته می‌شود.
- **چت خصوصی و گروهی** با لینک دعوت قابل‌اشتراک برای گروه‌ها.
- **پیام‌رسانی بلادرنگ** روی WebSocket (Socket.IO) با نمایش تایپینگ و وضعیت آنلاین/آفلاین.
- **پنل ادمین** — مدیریت کاربران (بلاک، تغییر نقش، ریست رمز)، مدیریت کدهای دعوت، و لاگ ممیزی.
- **PWA** — قابل‌نصب روی موبایل با تجربه‌ی اپ‌مانند.
- **بدون CDN و حریم‌محور** — فونت‌ها و assetها لوکال سرو می‌شوند تا اپ به سرورهای خارجی وابسته نباشد.
- **لبه‌های امن** — هدرهای امنیتی Helmet، محدودیت نرخ به‌ازای هر مسیر، و هش رمز با bcrypt.

## معماری

سه سرویسِ کانتینری‌شده به‌علاوه‌ی یک reverse proxy (nginx)، همه روی یک شبکه‌ی bridge خصوصیِ Docker. فقط پورت ۸۰ به host باز است.

<div dir="ltr" align="left">

```
                Browser
                   |  HTTPS
                   v
        +----------------------+
        | CDN (TLS termination)|   <- SSL offloading: HTTPS to user,
        +----------------------+      HTTP to origin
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

</div>

| لایه     | تکنولوژی                                            | مسئولیت                                       |
|----------|-----------------------------------------------------|-----------------------------------------------|
| فرانت‌اند | Next.js 14 (App Router، build استندالون)، Tailwind  | رابط کاربری، روی پورت ۳۰۰۰                     |
| بک‌اند    | Node.js، Express، Prisma، Socket.IO                 | REST API، احراز هویت (JWT)، پیام‌رسانی بلادرنگ |
| دیتابیس  | PostgreSQL 15                                        | کاربران، مکالمات، پیام‌ها، دعوت‌ها، لاگ‌ها      |
| پراکسی   | nginx                                              | reverse proxy، محدودیت نرخ، کش فایل‌های static |

## شروع سریع (لوکال)

پیش‌نیاز: Docker و Docker Compose.

<div dir="ltr" align="left">

```bash
# 1. Configure  (پیکربندی)
cp .env.example .env
#    set strong values for: POSTGRES_PASSWORD, JWT_SECRET, ADMIN_PASSWORD
#    generate a secret:  openssl rand -hex 48

# 2. Build & run  (build و اجرا)
cd devops
docker compose up -d --build

# 3. Open  (باز کردن)
#    App:   http://localhost
#    Admin: http://localhost/admin   (ADMIN_USERNAME / ADMIN_PASSWORD)
```

</div>

در اولین بوت، کانتینر بک‌اند به‌صورت خودکار schema دیتابیس را می‌سازد و اولین کاربر ادمین و کد دعوت را از مقادیر `.env` می‌سازد (seed).

## دیپلوی production

شرح کاملِ مسیر — اتصال دامنه از طریق CDN، مدل SSL offloading، تزریق متغیرهای محیطی در زمان build، تنظیم CORS برای دامنه و `www`، و هر خطایی که در مسیر پیش آمد — در **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)** آمده.

نکات کلیدی production:

- مقادیر `FRONTEND_URL`، `NEXT_PUBLIC_API_URL` و `NEXT_PUBLIC_SOCKET_URL` را در `.env` **پیش از build** روی دامنه‌ی واقعی بگذار — متغیرهای `NEXT_PUBLIC_*` در زمان build داخل باندل سمت کلاینت «پخته» می‌شوند، نه در زمان اجرا.
- `FRONTEND_URL` فهرستِ جداشده با کاما را می‌پذیرد تا دامنه‌ی اصلی، `www`، و IP خام همگی از CORS رد شوند:
  `FRONTEND_URL=https://example.com,https://www.example.com`
- اگر یک CDN عهده‌دار TLS است، پروتکل origin را روی **HTTP** بگذار (origin، یعنی nginx، روی پورت ۸۰ گوش می‌دهد) و عبور **WebSocket** را فعال کن.

## ساختار پروژه

<div dir="ltr" align="left">

```
bridge-chat/
|-- backend/                # API با Node.js + Express + Prisma
|   |-- prisma/schema.prisma
|   |-- src/
|   |   |-- controllers/    # هندلرهای درخواست
|   |   |-- services/       # منطق کسب‌وکار (auth، users، messages، admin)
|   |   |-- sockets/        # هندلرهای بلادرنگ Socket.IO
|   |   |-- middleware/     # گاردهای auth و admin
|   |   |-- utils/          # jwt، logger، seed
|   |   `-- server.ts       # ورودی اپ / CORS / اتصال اجزا
|   `-- Dockerfile
|-- frontend/               # Next.js 14 (App Router)
|   |-- app/                # مسیرها: auth، chat، admin، join
|   |-- components/chat/    # حباب پیام، sidebar، input
|   |-- hooks/              # useSocket، useAuth
|   |-- lib/                # کلاینت api، admin api، کلاینت socket
|   `-- Dockerfile
|-- devops/
|   |-- docker-compose.yml  # ارکستریشن سرویس‌ها
|   |-- nginx/nginx.conf    # reverse proxy + محدودیت نرخ + کش static
|   |-- backup.sh / healthcheck.sh
|   `-- tunnel/             # یادداشت‌های relay اختیاری (Rathole / FRP)
|-- docs/
|   |-- DEPLOYMENT.md       # مطالعه‌ی موردی دیپلوی (حتماً بخوان!)
|   `-- RESUME.md           # خلاصه‌ی پروژه برای رزومه
`-- .env.example
```

</div>

## نکات امنیتی

- هیچ secretی کامیت نشده. تمام اعتبارنامه‌ها از `.env` می‌آیند (gitignore شده)؛ ریپو فقط `.env.example` با placeholder دارد.
- رمزها با bcrypt (۱۲ راند) هش می‌شوند. احراز هویت stateless از طریق JWT است.
- nginx محدودیت نرخ به‌ازای مسیر اعمال می‌کند (سخت‌گیرانه‌تر روی `/api/auth/`).
- بلافاصله پس از اولین ورود، رمز ادمینِ seed‌شده را عوض کن.

## نقشه‌ی راه / محدودیت‌های شناخته‌شده

- **پاسخ/reply به پیام** — طراحی شده اما هنوز پیاده نشده.
- **آپلود تصویر** — در بک‌اند سیم‌کشی شده؛ صیقل UI باقی مانده.
- **Migrationها** — پروژه فعلاً از `prisma db push` در بوت استفاده می‌کند؛ تاریخچه‌ی migration نسخه‌بندی‌شده گام بعدی طبیعی برای یک دیپلوی بلندمدت است.
- **اتصال پایدار برای برخی اپراتورهای موبایل** زیر فیلترینگ سنگین، نیازمند relay/tunnel اختصاصی است (به `devops/tunnel/` نگاه کن).

## لایسنس

MIT — به [`LICENSE`](LICENSE) نگاه کن.

</div>

---

<a name="english"></a>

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
