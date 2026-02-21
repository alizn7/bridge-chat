import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// All bootstrap values come from the environment so nothing sensitive is
// committed to the repository. Defaults are safe placeholders for local dev.
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ChangeMe_Admin123!';
const ADMIN_INVITE_CODE = process.env.ADMIN_INVITE_CODE || 'FIRST_INVITE';
const ADMIN_INVITE_MAX_USES = parseInt(process.env.ADMIN_INVITE_MAX_USES || '100', 10);

async function main() {
  console.log('🌱 Seeding database...');

  // 1) Create the first admin (idempotent).
  let admin = await prisma.user.findUnique({ where: { username: ADMIN_USERNAME } });

  if (!admin) {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    admin = await prisma.user.create({
      data: {
        username: ADMIN_USERNAME,
        displayName: 'مدیر سیستم',
        passwordHash,
        role: 'ADMIN',
      },
    });
    console.log(`✅ Admin user created: ${ADMIN_USERNAME}`);
    console.log('⚠️  Change the admin password after first login.');
  } else {
    console.log(`ℹ️  Admin "${ADMIN_USERNAME}" already exists — skipping.`);
  }

  // 2) Create the first invite code, owned by the admin (idempotent).
  const existingInvite = await prisma.inviteCode.findUnique({
    where: { code: ADMIN_INVITE_CODE },
  });

  if (!existingInvite) {
    await prisma.inviteCode.create({
      data: {
        code: ADMIN_INVITE_CODE,
        maxUses: ADMIN_INVITE_MAX_USES,
        usedCount: 0,
        createdBy: admin.id,
      },
    });
    console.log(`✅ Invite code created: ${ADMIN_INVITE_CODE} (${ADMIN_INVITE_MAX_USES} uses)`);
  } else {
    console.log(`ℹ️  Invite code "${ADMIN_INVITE_CODE}" already exists — skipping.`);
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
