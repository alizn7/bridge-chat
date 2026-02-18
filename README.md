# 🌉 پل (Bridge Chat)

پیام‌رسان امن، خصوصی و مستقل — طراحی‌شده برای شبکه ملی ایران.

## ✨ ویژگی‌ها

- 🔐 **دعوت‌نامه‌ای** — فقط با کد دعوت می‌توان ثبت‌نام کرد
- 💬 **چت خصوصی و گروهی** — با لینک دعوت گروه
- 🖼️ **ارسال تصویر** — ذخیره لوکال، بدون CDN خارجی
- 🟢 **آنلاین/آفلاین** — نمایش وضعیت کاربران در لحظه
- 🛡️ **پنل ادمین کامل** — مدیریت کاربران، کدهای دعوت، لاگ‌ها
- 📱 **PWA** — نصب روی موبایل مثل یک اپ واقعی
- 🌐 **تانل** — اتصال از خارج کشور با Rathole/FRP
- 🔒 **Rate limiting** — محافظت در برابر Brute-force

## 🚀 راه‌اندازی سریع

```bash
# ۱. کپی کردن env
cp .env.example .env
# ویرایش .env — حتماً پسوردها را عوض کنید!
nano .env

# ۲. اجرا
cd devops
docker compose up -d

# ۳. اجرای migration و seed ادمین
docker exec bridge_backend npx prisma migrate deploy
docker exec bridge_backend npx ts-node src/utils/seed.ts
```

بعد از راه‌اندازی:
- چت: http://localhost
- ادمین: http://localhost/admin (username: admin, رمز از .env)

## 📁 ساختار پروژه

```
bridge-chat/
├── backend/          # Node.js + Express + Prisma
├── frontend/         # Next.js 14 + Tailwind
├── devops/
│   ├── nginx/        # nginx.conf
│   ├── tunnel/       # راه‌اندازی تانل (Rathole/FRP)
│   ├── healthcheck.sh
│   └── backup.sh
└── .env.example
```

## 🌐 راه‌اندازی تانل

برای دسترسی از خارج ایران، فایل‌های `devops/tunnel/` را مطالعه کنید.
سه گزینه وجود دارد: Cloudflare Tunnel، Rathole، یا FRP.

## 📋 پنل ادمین

آدرس: `/admin` — فقط با `role=ADMIN`

- داشبورد آمار کلی
- مدیریت کاربران (بلاک، تغییر نقش، ریست رمز)
- مدیریت کدهای دعوت (ایجاد، غیرفعال، حذف)
- لاگ‌های سیستم با فیلتر

## 🔧 نکات مهم

- همه فونت‌ها لوکال (`public/fonts/Vazir.woff2`)
- هیچ CDN خارجی استفاده نمی‌شود
- بکاپ خودکار: `devops/backup.sh` را به cron اضافه کنید
- Health check: `devops/healthcheck.sh`
