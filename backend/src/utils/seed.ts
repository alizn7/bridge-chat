import bcrypt from 'bcrypt';
import { config } from '../config';
import { prisma } from '../db';

const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
const code = process.env.ADMIN_INVITE_CODE || 'FIRST_INVITE';
const maxUses = parseInt(process.env.ADMIN_INVITE_MAX_USES || '100', 10);

const seed = async () => {
  let admin = await prisma.user.findUnique({ where: { username } });
  if (!admin) {
    if (password.length < 6) throw new Error('Set ADMIN_PASSWORD (at least 6 characters) before the first start');
    admin = await prisma.user.create({
      data: {
        username,
        displayName: 'مدیر سیستم',
        passwordHash: await bcrypt.hash(password, config.bcryptRounds),
        role: 'ADMIN',
      },
    });
    console.log(`Admin created: ${username}`);
  }

  // Only on an empty table: an invite the admin deleted must not come back after a restart.
  if ((await prisma.inviteCode.count()) === 0) {
    await prisma.inviteCode.create({ data: { code, maxUses, createdBy: admin.id } });
    console.log(`Invite code created: ${code} (${maxUses} uses)`);
  }
};

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
