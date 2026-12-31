<div align="center">

<img src="frontend/public/icon.svg" width="72" alt="">

# گذر · Bridge Chat

**پیام‌رسان خصوصی روی سرور خودتان، که با اینترنت ناپایدار هم کار می‌کند.**

[![CI](https://github.com/alizn7/bridge-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/alizn7/bridge-chat/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-ff7253)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-0d4f5b)

[English](README.md) · **فارسی** · [شرح استقرار (انگلیسی)](docs/DEPLOYMENT.md)

</div>

![صفحه‌ی اصلی گذر](docs/screenshots/home.webp)

<div dir="rtl">

گذر یک پیام‌رسان خصوصی برای تیم‌های کوچک است. همه‌چیز روی یک سرور اجرا می‌شود: رابط کاربری، API، پایگاه داده و فایل‌ها. به CDN، فونت یا سرویس خارجی نیاز ندارد. برای همین با قطع شدن اینترنت بین‌الملل هم کار می‌کند.

## نکته‌های مهندسی

| مسئله | راه‌حل | کد |
|---|---|---|
| ارتباط وسط ارسال قطع می‌شود | پیام در یک صف ماندگار می‌نشیند. هر پیام شناسه‌ای یکتا از سمت کاربر دارد. ارسال دوباره، پیام تکراری نمی‌سازد | [`ChatProvider`](frontend/components/chat/ChatProvider.tsx)، [`message.service`](backend/src/services/message.service.ts) |
| در نسخه‌ی ۱ هر کاربر می‌توانست هر چتی را بشنود | سرور از روی فهرست اعضا اتاق‌های سوکت را تعیین می‌کند. کاربر نمی‌تواند اتاقی بخواهد | [`chat.socket`](backend/src/sockets/chat.socket.ts) |
| توکن کاربر مسدود تا انقضا معتبر می‌ماند | توکن شماره‌ی نسخه دارد. مسدود کردن یا عوض شدن رمز، همه‌ی نشست‌ها را فوری می‌بندد | [`auth.middleware`](backend/src/middleware/auth.middleware.ts) |
| دیتابیس‌های قبلی با `db push` ساخته شده بودند | برنامه آن‌ها را می‌شناسد و در یک تراکنش ارتقا می‌دهد. داده‌ای از دست نمی‌رود | [`migrate`](backend/src/utils/migrate.ts)، [`0002_gozar`](backend/prisma/migrations/0002_gozar/migration.sql) |
| بدون دسترسی به `binaries.prisma.sh` ساخت ایمیج شکست می‌خورد | Prisma بدون موتور باینری اجرا می‌شود. ساخت ایمیج فقط npm می‌خواهد | [`Dockerfile`](backend/Dockerfile) |
| دو نفر هم‌زمان آخرین جای کد دعوت را می‌گیرند | سقف ظرفیت داخل شرط خود `UPDATE` است | [`auth.service`](backend/src/services/auth.service.ts) |
| فایل آپلودی روی دامنه‌ی خود برنامه است | نوع فایل از بایت‌هایش مشخص می‌شود. نوع ناشناخته فقط دانلود می‌شود | [`upload.service`](backend/src/services/upload.service.ts) |

## اندازه‌گیری

یک نمونه‌ی بک‌اند روی دو هسته‌ی پردازنده اجرا شد. PostgreSQL و برنامه‌ی تولید بار هم روی همان دو هسته بودند. گروه‌ها ۲۰ نفره بودند. هر نفر ۲۰ ثانیه، ثانیه‌ای یک پیام فرستاد.

| کاربر آنلاین | پیام در ثانیه | تحویل در ثانیه | میانه | صدک ۹۵ | گم‌شده |
|---|---|---|---|---|---|
| ۱۰۰ | ۱۰۰ | ۱٬۹۰۰ | ۹ م‌ث | ۱۸ م‌ث | ۰ از ۳۸٬۰۰۰ |
| ۲۰۰ | ۲۰۰ | ۳٬۸۰۰ | ۴۱ م‌ث | ۲۹۱ م‌ث | ۰ از ۷۶٬۰۰۰ |

زمان از لحظه‌ی ارسال تا رسیدن به عضو دیگر است. با ۳۰۰ پیام در ثانیه این ماشین اشباع می‌شود و تأخیر به چند ثانیه می‌رسد. تکرار آزمایش با `npm run bench` ممکن است ([کد](backend/bench/realtime.ts)).

## تصویرها

| چت | حالت تیره |
|---|---|
| ![چت گروهی](docs/screenshots/chat.webp) | ![حالت تیره](docs/screenshots/chat-dark.webp) |
| **داشبورد ادمین** | **گوشی** |
| ![داشبورد ادمین](docs/screenshots/admin.webp) | ![نمای گوشی](docs/screenshots/mobile.webp) |

<details>
<summary>صفحه‌های دیگر</summary>

| | |
|---|---|
| ![ثبت‌نام](docs/screenshots/register.webp) | ![دعوت به گروه](docs/screenshots/join.webp) |
| ![کاربران](docs/screenshots/users.webp) | ![کدهای دعوت](docs/screenshots/invites.webp) |
| ![لاگ‌ها](docs/screenshots/logs.webp) | ![تنظیمات](docs/screenshots/settings.webp) |

</details>

## امکانات

- **چت:** خصوصی و گروهی، پاسخ، واکنش، ویرایش، حذف برای همه و سنجاق
- **رسانه:** عکس، فایل و پیام صوتی. عکس در مرورگر کوچک و موقعیت مکانی آن پاک می‌شود
- **وضعیت:** تیک خوانده‌شدن، تعداد نخوانده، «در حال نوشتن»، آنلاین بودن و آخرین بازدید
- **جست‌وجو** در همه‌ی پیام‌ها و پرش به همان پیام
- **ادمین:** نمودار روزانه، وضعیت زنده‌ی سرویس‌ها، کاربران، کدهای دعوت و لاگ بدون متن پیام‌ها
- **ظاهر:** راست‌چین فارسی، روشن و تیره، نمای گوشی و نصب به شکل PWA

## معماری

</div>

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| C["CDN<br/>optional TLS"]
  C -->|HTTP| N["nginx :80<br/>routing, rate limits"]
  N -->|"/"| F["frontend :3000<br/>Next.js"]
  N -->|"/api, /socket.io"| A["backend :4000<br/>Express, Socket.IO"]
  A --> P[("PostgreSQL")]
  A --> U[("uploads volume")]
```

<div dir="rtl">

| لایه | فناوری |
|---|---|
| فرانت‌اند | Next.js 16، React 19، TypeScript، Tailwind CSS |
| بک‌اند | Node.js 22، Express، Socket.IO، Prisma 7 |
| داده | PostgreSQL 15 با migration نسخه‌بندی‌شده |
| عملیات | Docker Compose، nginx، GitHub Actions، متریک Prometheus، اسکریپت پشتیبان و سلامت |

نمودار مسیر یک پیام در زمان قطعی، در [نسخه‌ی انگلیسی](README.md#architecture) است.

## کیفیت

- **تست یکپارچه** روی PostgreSQL و سوکت واقعی اجرا می‌شود. رقابت بر سر کد دعوت، ارسال تکراری، کنترل دسترسی، بستن نشست و ارتقای دیتابیس نسخه‌ی ۱ را پوشش می‌دهد.
- **CI** هر دو برنامه را بررسی نوع می‌کند و تست‌ها را اجرا می‌کند. بعد کل استک Docker را بالا می‌آورد و هر سرویس را از پشت nginx چک می‌کند.
- **پایش:** مسیر `/ready` برای سلامت و `/metrics` برای Prometheus است. nginx متریک‌ها را بیرون نمی‌دهد.

## شروع سریع

پیش‌نیاز: Docker و Compose.

</div>

```bash
git clone https://github.com/alizn7/bridge-chat.git && cd bridge-chat
cp .env.example .env
# set POSTGRES_PASSWORD, JWT_SECRET (openssl rand -hex 48) and ADMIN_PASSWORD

cd devops
docker compose --env-file ../.env up -d --build
```

<div dir="rtl">

برنامه روی `http://localhost` بالا می‌آید. با `ADMIN_USERNAME` و `ADMIN_PASSWORD` وارد شوید.

برای دیدن برنامه با داده‌ی نمونه، روی یک نصب خالی که عمومی نیست:

</div>

```bash
docker compose --env-file ../.env exec -e DEMO_PASSWORD=pick-one backend node dist/utils/demo.js
# then sign in as ali.dev
```

<div dir="rtl">

پشت CDN، مقدار `TRUST_PROXY=2` را بگذارید و عبور WebSocket را روشن کنید. خطاهای واقعی استقرار روی VPS و راه‌حلشان در [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) آمده است. روش ارتقا از نسخه‌ی ۱ هم همان‌جاست. راه‌اندازی بدون Docker در [نسخه‌ی انگلیسی](README.md#quick-start) است.

## محدودیت‌ها

- پیام‌ها رمزنگاری سرتاسری ندارند. صاحب سرور به دیتابیس دسترسی دارد.
- ضبط صدا و اعلان مرورگر به HTTPS نیاز دارند.
- اعلان وقتی می‌رسد که برنامه در پس‌زمینه باز باشد. Web Push به سرورهای Google و Apple وابسته است.
- هر کس آدرس کامل یک فایل را داشته باشد، می‌تواند بازش کند. آدرس‌ها UUID تصادفی‌اند.
- بک‌اند یک نمونه است. برای چند نمونه، آداپتور Redis لازم است.

## مجوز

[MIT](LICENSE). فونت‌های وزیرمتن و لاله‌زار با مجوز SIL OFL 1.1 همراه برنامه‌اند.

</div>
