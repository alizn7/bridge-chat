import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ساخت کد دعوت اولیه
  const existingInvite = await prisma.inviteCode.findUnique({
    where: { code: 'BRIDGE2024' },
  });

  if (!existingInvite) {
    await prisma.inviteCode.create({
      data: {
        code: 'BRIDGE2024',
        maxUses: 100,
        usedCount: 0,
        createdBy: 1, // بعداً با ادمین ربط داده می‌شه
      },
    });
    console.log('✅ Invite code created: BRIDGE2024');
  }

  // ساخت ادمین اولیه (اگر وجود نداشت)
  const existingAdmin = await prisma.user.findUnique({
    where: { username: 'admin' },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin@123456', 12);
    const admin = await prisma.user.create({
      data: {
        username: 'admin',
        displayName: 'مدیر سیستم',
        passwordHash,
        role: 'ADMIN',
      },
    });

    // آپدیت invite با createdBy صحیح
    await prisma.inviteCode.updateMany({
      where: { code: 'BRIDGE2024' },
      data: { createdBy: admin.id },
    });

    console.log('✅ Admin user created: admin / Admin@123456');
    console.log('⚠️  مهم: پسورد ادمین رو تغییر دهید!');
  }

  console.log('✅ Seeding done!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
