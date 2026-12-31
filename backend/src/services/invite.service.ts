import { randomInt } from 'crypto';
import { prisma } from '../db';
import { badRequest, notFound } from '../utils/http';
import { logAction } from '../utils/logger';

// No 0/O, 1/I/L: people read these codes out loud and copy them by hand.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const PERSONAL_USES = 5;

const newCode = () => {
  const block = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `GZR-${block()}-${block()}`;
};

export const createInvite = async (maxUses: number, userId: number, ip: string) => {
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 1000) {
    throw badRequest('تعداد نفرات باید بین ۱ تا ۱۰۰۰ باشد');
  }
  const invite = await prisma.inviteCode.create({ data: { code: newCode(), maxUses, createdBy: userId } });
  await logAction('INVITE_CREATED', ip, userId, { code: invite.code, maxUses });
  return invite;
};

export const getMyInvite = async (userId: number) => {
  const invites = await prisma.inviteCode.findMany({
    where: { createdBy: userId, isActive: true },
    orderBy: { id: 'desc' },
    take: 20,
  });
  return invites.find((i) => i.usedCount < i.maxUses) ?? invites[0] ?? null;
};

export const createMyInvite = async (userId: number, ip: string) => {
  const current = await getMyInvite(userId);
  if (current && current.usedCount < current.maxUses) throw badRequest('کد فعلی شما هنوز جای خالی دارد');
  return createInvite(PERSONAL_USES, userId, ip);
};

export const listInvites = async (page: number, limit = 24) => {
  const [invites, total] = await Promise.all([
    prisma.inviteCode.findMany({
      include: { creator: { select: { username: true, displayName: true } } },
      orderBy: [{ isActive: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.inviteCode.count(),
  ]);
  return { invites, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) };
};

const findInvite = async (id: number) => {
  const invite = await prisma.inviteCode.findUnique({ where: { id } });
  if (!invite) throw notFound('کد دعوت پیدا نشد');
  return invite;
};

export const toggleInvite = async (id: number, adminId: number, ip: string) => {
  const invite = await findInvite(id);
  const updated = await prisma.inviteCode.update({ where: { id }, data: { isActive: !invite.isActive } });
  await logAction('INVITE_TOGGLED', ip, adminId, { code: invite.code, isActive: updated.isActive });
  return updated;
};

export const deleteInvite = async (id: number, adminId: number, ip: string) => {
  const invite = await findInvite(id);
  await prisma.inviteCode.delete({ where: { id } });
  await logAction('INVITE_DELETED', ip, adminId, { code: invite.code });
  return { success: true };
};
