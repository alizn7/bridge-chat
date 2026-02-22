# Resume material — Bridge Chat

Ready-to-use blurbs for a CV, LinkedIn, or a portfolio page. Pick the length that
fits. Replace `github.com/<you>/bridge-chat` with your actual repo URL.

---

## One-line (CV project header)

> **Bridge Chat** — Self-hosted real-time chat platform (Next.js · Node.js · Socket.IO · PostgreSQL · Docker · nginx). Designed, containerised and deployed end-to-end on a single VPS with a CDN-backed custom domain and TLS.

## Short version (3–4 bullets, for a CV)

**Bridge Chat — Full-stack real-time chat application** · *personal project*
`Next.js` `TypeScript` `Node.js` `Express` `Prisma` `PostgreSQL` `Socket.IO` `Docker` `nginx`

- Built a full-stack, invite-only chat app with real-time messaging, presence and
  typing indicators over WebSockets, plus an admin panel for user, invite and audit-log management.
- Containerised the entire stack (frontend, backend, PostgreSQL, nginx) with Docker
  Compose on a private bridge network, exposing only the reverse proxy.
- Deployed end-to-end on a single VPS: connected a custom domain through a CDN with
  TLS termination (SSL offloading) and WebSocket passthrough.
- Diagnosed and fixed real production issues across the stack — Prisma/OpenSSL
  runtime linking, Next.js build-time env injection, nginx MIME/Content-Type, CORS
  for apex + `www`, and Socket.IO reconnection.

## Longer version (case-study paragraph, for a portfolio)

Bridge Chat is a self-hosted, invite-only real-time chat platform I designed and
deployed solo. The backend is a TypeScript/Express API using Prisma over PostgreSQL,
with Socket.IO powering real-time messaging, presence and typing indicators; the
frontend is a Next.js 14 (App Router) PWA. The whole system runs as four Docker
containers — Next.js, the API, PostgreSQL and an nginx reverse proxy — orchestrated
with Docker Compose on a private network, with only nginx exposed.

The most valuable part of the project was the deployment. I took the app live on a
single VPS and worked through a series of real-world problems: Prisma's query engine
failing to load `libssl` on Alpine, Next.js `NEXT_PUBLIC_*` variables needing to be
injected at build time rather than runtime, nginx serving static assets with the
wrong MIME type, Socket.IO permanently dropping after a fixed retry count, and CORS
rejecting the `www` subdomain. I then attached a custom domain through a CDN, which
introduced an SSL-offloading topology (HTTPS at the edge, HTTP to the origin) and
required configuring the origin protocol and WebSocket passthrough correctly. Each
fix is documented in the repo's deployment case study.

## Skills demonstrated (keywords)

`Full-stack` `TypeScript` `Node.js` `Express` `REST API` `Prisma ORM` `PostgreSQL`
`WebSockets` `Socket.IO` `Next.js` `React` `Tailwind CSS` `Docker` `Docker Compose`
`nginx` `reverse proxy` `CI/CD mindset` `Linux/VPS` `DNS` `CDN` `TLS/SSL`
`debugging` `JWT auth` `rate limiting`

---

# نسخه فارسی

## یک‌خطی (تیتر پروژه در رزومه)

> **Bridge Chat** — پیام‌رسان بلادرنگ self-hosted (Next.js · Node.js · Socket.IO · PostgreSQL · Docker · nginx). طراحی، کانتینری‌سازی و دیپلویِ کامل روی یک سرور اختصاصی، با دامنه‌ی متصل از طریق CDN و TLS.

## نسخه کوتاه (چند بولت برای رزومه)

**Bridge Chat — اپلیکیشن چت بلادرنگ فول‌استک** · *پروژه شخصی*
`Next.js` `TypeScript` `Node.js` `Express` `Prisma` `PostgreSQL` `Socket.IO` `Docker` `nginx`

- توسعه‌ی یک اپ چتِ دعوت‌نامه‌ای فول‌استک با پیام‌رسانی بلادرنگ، نمایش وضعیت آنلاین و
  تایپینگ روی WebSocket، به‌همراه پنل ادمین برای مدیریت کاربران، کدهای دعوت و لاگ‌ها.
- کانتینری‌سازی کل استک (فرانت‌اند، بک‌اند، PostgreSQL، nginx) با Docker Compose روی یک
  شبکه‌ی bridge خصوصی، به‌طوری‌که فقط reverse proxy از بیرون در دسترس است.
- دیپلوی کامل روی یک VPS: اتصال دامنه‌ی اختصاصی از طریق CDN با TLS termination (مدل
  SSL offloading) و عبور WebSocket.
- عیب‌یابی و رفع مشکلات واقعیِ production در کل استک — لینک‌شدن Prisma/OpenSSL در
  زمان اجرا، تزریق متغیرهای محیطی Next.js در build time، مشکل MIME/Content-Type در
  nginx، تنظیم CORS برای دامنه و www، و reconnect در Socket.IO.

## نسخه بلند (یک پاراگراف مطالعه‌ی موردی)

پروژه‌ی Bridge Chat یک پیام‌رسان بلادرنگِ self-hosted و دعوت‌نامه‌ای است که به‌صورت
انفرادی طراحی و دیپلوی کردم. بک‌اند یک API با TypeScript/Express است که از Prisma روی
PostgreSQL استفاده می‌کند و Socket.IO پیام‌رسانی بلادرنگ، وضعیت آنلاین و تایپینگ را
فراهم می‌کند؛ فرانت‌اند یک PWA با Next.js 14 (App Router) است. کل سیستم به‌صورت چهار
کانتینر Docker — Next.js، API، PostgreSQL و nginx — با Docker Compose روی یک شبکه‌ی
خصوصی اجرا می‌شود و فقط nginx در معرض بیرون است.

ارزشمندترین بخش پروژه، مرحله‌ی دیپلوی بود. اپ را روی یک VPS بالا آوردم و مجموعه‌ای از
مشکلات واقعی را حل کردم: خطای بارگذاری libssl توسط Prisma روی Alpine، نیاز به تزریق
متغیرهای NEXT_PUBLIC_ در build time به‌جای runtime، سرو شدن فایل‌های static با
Content-Type اشتباه در nginx، قطع دائمی Socket.IO پس از تعداد ثابت تلاش، و رد شدن
زیردامنه‌ی www توسط CORS. سپس دامنه را از طریق CDN متصل کردم که توپولوژی SSL offloading
را وارد کرد (HTTPS در لبه، HTTP به سمت origin) و نیازمند تنظیم درست پروتکل origin و
عبور WebSocket بود. شرح هر اصلاح در مستند deployment ریپو آمده است.
