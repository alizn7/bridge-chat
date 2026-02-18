FROM node:20-alpine

WORKDIR /app

# نصب همه dependencies (شامل devDependencies برای build)
COPY package*.json ./
RUN npm ci

# کپی prisma schema و generate client
COPY prisma ./prisma
RUN npx prisma generate

# کپی بقیه فایل‌ها و build
COPY . .
RUN npm run build

EXPOSE 4000

# migrate + اجرا
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
