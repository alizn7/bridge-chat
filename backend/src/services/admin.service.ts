import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { config } from '../config';
import { logAction } from '../utils/logger';

const prisma = new PrismaClient();

// ── آمار کلی سیستم ──
export const getSystemStats = async () => {
  const [
    totalUsers,
    activeUsers,
    totalMessages,
    totalConversations,
    totalGroups,
    totalInvites,
    usedInvites,
    recentLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.message.count(),
    prisma.conversation.count({ where: { isGroup: false } }),
    prisma.conversation.count({ where: { isGroup: true } }),
    prisma.inviteCode.count(),
    prisma.inviteCode.aggregate({ _sum: { usedCount: true } }),
    prisma.log.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { user: { select: { username: true } } },
    }),
  ]);

  // پیام‌های ۷ روز گذشته
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentMessages = await prisma.message.count({
    where: { createdAt: { gte: sevenDaysAgo } },
  });

  // کاربران جدید ۷ روز گذشته
  const newUsers = await prisma.user.count({
    where: { createdAt: { gte: sevenDaysAgo } },
  });

  return {
    totalUsers,
    activeUsers,
    inactiveUsers: totalUsers - activeUsers,
    totalMessages,
    recentMessages,
    newUsers,
    totalConversations,
    totalGroups,
    totalInvites,
    usedInviteCount: usedInvites._sum.usedCount || 0,
    recentLogs,
  };
};

// ── لیست کاربران با فیلتر و صفحه‌بندی ──
export const getAllUsers = async (
  page = 1,
  limit = 20,
  search?: string,
  role?: string,
  isActive?: boolean
) => {
  const where: Record<string, unknown> = {};

  if (search) {
    where.OR = [
      { username: { contains: search, mode: 'insensitive' } },
      { displayName: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (role) where.role = role;
  if (isActive !== undefined) where.isActive = isActive;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        isActive: true,
        allowSearch: true,
        createdAt: true,
        _count: { select: { sentMessages: true, conversations: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total, page, limit, totalPages: Math.ceil(total / limit) };
};

// ── جزئیات یک کاربر ──
export const getUserDetails = async (userId: number) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      isActive: true,
      allowSearch: true,
      createdAt: true,
      _count: { select: { sentMessages: true, conversations: true } },
    },
  });

  if (!user) throw new Error('کاربر پیدا نشد');

  const recentLogs = await prisma.log.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return { user, recentLogs };
};

// ── فعال/غیرفعال کردن کاربر ──
export const toggleUserActive = async (
  targetUserId: number,
  adminId: number,
  ip: string
) => {
  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user) throw new Error('کاربر پیدا نشد');
  if (user.role === 'ADMIN') throw new Error('نمی‌توان حساب ادمین را تغییر داد');

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { isActive: !user.isActive },
    select: { id: true, username: true, isActive: true },
  });

  await logAction(
    updated.isActive ? 'USER_ACTIVATED' as never : 'USER_DEACTIVATED' as never,
    ip,
    adminId,
    { targetUserId, targetUsername: user.username }
  );

  return updated;
};

// ── تغییر نقش کاربر ──
export const changeUserRole = async (
  targetUserId: number,
  newRole: string,
  adminId: number,
  ip: string
) => {
  if (!['USER', 'ADMIN'].includes(newRole)) throw new Error('نقش نامعتبر است');

  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user) throw new Error('کاربر پیدا نشد');
  if (targetUserId === adminId) throw new Error('نمی‌توانید نقش خودتان را تغییر دهید');

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { role: newRole },
    select: { id: true, username: true, role: true },
  });

  await logAction('ROLE_CHANGED', ip, adminId, {
    targetUserId,
    oldRole: user.role,
    newRole,
  });

  return updated;
};

// ── ریست رمز عبور کاربر ──
export const resetUserPassword = async (
  targetUserId: number,
  newPassword: string,
  adminId: number,
  ip: string
) => {
  if (newPassword.length < 6) throw new Error('رمز باید حداقل ۶ کاراکتر باشد');

  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user) throw new Error('کاربر پیدا نشد');

  const passwordHash = await bcrypt.hash(newPassword, config.bcryptRounds);

  await prisma.user.update({
    where: { id: targetUserId },
    data: { passwordHash },
  });

  await logAction('PASSWORD_RESET', ip, adminId, { targetUserId });

  return { success: true };
};

// ── حذف کاربر ──
export const deleteUser = async (
  targetUserId: number,
  adminId: number,
  ip: string
) => {
  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user) throw new Error('کاربر پیدا نشد');
  if (user.role === 'ADMIN') throw new Error('نمی‌توان ادمین را حذف کرد');
  if (targetUserId === adminId) throw new Error('نمی‌توانید خودتان را حذف کنید');

  // حذف تمام داده‌های مرتبط
  await prisma.$transaction([
    prisma.log.deleteMany({ where: { userId: targetUserId } }),
    prisma.message.deleteMany({ where: { senderId: targetUserId } }),
    prisma.user.update({
      where: { id: targetUserId },
      data: { conversations: { set: [] } },
    }),
    prisma.inviteCode.deleteMany({ where: { createdBy: targetUserId } }),
    prisma.user.delete({ where: { id: targetUserId } }),
  ]);

  await logAction('USER_DELETED', ip, adminId, {
    deletedUserId: targetUserId,
    deletedUsername: user.username,
  });

  return { success: true };
};

// ── مدیریت کدهای دعوت ──
export const getAllInviteCodes = async (page = 1, limit = 20) => {
  const [invites, total] = await Promise.all([
    prisma.inviteCode.findMany({
      include: { creator: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.inviteCode.count(),
  ]);

  return { invites, total, page, totalPages: Math.ceil(total / limit) };
};

export const toggleInviteCode = async (inviteId: number, adminId: number, ip: string) => {
  const invite = await prisma.inviteCode.findUnique({ where: { id: inviteId } });
  if (!invite) throw new Error('کد دعوت پیدا نشد');

  const updated = await prisma.inviteCode.update({
    where: { id: inviteId },
    data: { isActive: !invite.isActive },
  });

  await logAction('INVITE_TOGGLED', ip, adminId, { inviteId, code: invite.code });
  return updated;
};

export const deleteInviteCode = async (inviteId: number, adminId: number, ip: string) => {
  const invite = await prisma.inviteCode.findUnique({ where: { id: inviteId } });
  if (!invite) throw new Error('کد دعوت پیدا نشد');

  await prisma.inviteCode.delete({ where: { id: inviteId } });
  await logAction('INVITE_DELETED', ip, adminId, { inviteId, code: invite.code });
  return { success: true };
};

// ── لاگ‌های سیستم ──
export const getSystemLogs = async (
  page = 1,
  limit = 30,
  userId?: number,
  action?: string
) => {
  const where: Record<string, unknown> = {};
  if (userId) where.userId = userId;
  if (action) where.action = action;

  const [logs, total] = await Promise.all([
    prisma.log.findMany({
      where,
      include: { user: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.log.count({ where }),
  ]);

  return { logs, total, page, totalPages: Math.ceil(total / limit) };
};

// ── ایجاد کد دعوت جدید ──
export const createInviteCode = async (maxUses: number, adminId: number, ip: string) => {
  // nanoid v3 - CommonJS compatible
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { nanoid } = require('nanoid');
  const code = (nanoid(10) as string).toUpperCase();

  const invite = await prisma.inviteCode.create({
    data: { code, maxUses: Number(maxUses) || 5, createdBy: adminId },
    include: { creator: { select: { username: true } } },
  });

  await logAction('INVITE_CREATED', ip, adminId, { code, maxUses });
  return invite;
};
