import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../db';
import { disconnectUser } from '../realtime';
import { HttpError, badRequest } from '../utils/http';
import { signToken } from '../utils/jwt';
import { logAction } from '../utils/logger';

export const profileSelect = {
  id: true,
  username: true,
  displayName: true,
  role: true,
  avatar: true,
  allowSearch: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const issue = (user: { id: number; username: string; role: string; tokenVersion: number }) =>
  signToken({ userId: user.id, username: user.username, role: user.role, tv: user.tokenVersion });

export const getProfile = (id: number) =>
  prisma.user.findUniqueOrThrow({ where: { id }, select: profileSelect });

export const registerUser = async (
  dto: { username: string; password: string; displayName: string; inviteCode: string },
  ip: string
) => {
  const username = dto.username.toLowerCase();
  const code = dto.inviteCode.trim();
  const passwordHash = await bcrypt.hash(dto.password, config.bcryptRounds);

  const user = await prisma.$transaction(async (tx) => {
    const invite = await tx.inviteCode.findUnique({ where: { code } });
    if (!invite || !invite.isActive) throw badRequest('کد دعوت نامعتبر است');

    // The usage limit lives in the WHERE clause so two people cannot take the last seat.
    const claimed = await tx.inviteCode.updateMany({
      where: { id: invite.id, isActive: true, usedCount: { lt: invite.maxUses } },
      data: { usedCount: { increment: 1 } },
    });
    if (claimed.count === 0) throw badRequest('ظرفیت این کد دعوت پر شده است');

    if (await tx.user.findUnique({ where: { username } })) {
      throw badRequest('این نام کاربری قبلاً ثبت شده است');
    }
    return tx.user.create({ data: { username, displayName: dto.displayName || null, passwordHash } });
  });

  await logAction('REGISTER', ip, user.id, { code });
  return { token: issue(user), user: await getProfile(user.id) };
};

export const loginUser = async (dto: { username: string; password: string }, ip: string) => {
  const username = dto.username.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { username } });
  const valid = user ? await bcrypt.compare(dto.password, user.passwordHash) : false;

  if (!user || !valid) {
    await logAction('LOGIN_FAILED', ip, user?.id, { username: username.slice(0, 40) });
    throw new HttpError(401, 'نام کاربری یا رمز عبور اشتباه است');
  }
  if (!user.isActive) throw new HttpError(403, 'این حساب غیرفعال شده است');

  await logAction('LOGIN', ip, user.id);
  return { token: issue(user), user: await getProfile(user.id) };
};

export const changePassword = async (
  userId: number,
  current: string,
  next: string,
  ip: string,
  keepSocketId?: string
) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(current, user.passwordHash))) throw badRequest('رمز فعلی درست نیست');

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(next, config.bcryptRounds), tokenVersion: { increment: 1 } },
  });
  disconnectUser(userId, keepSocketId);
  await logAction('PASSWORD_CHANGED', ip, userId);
  return { token: issue(updated) };
};
