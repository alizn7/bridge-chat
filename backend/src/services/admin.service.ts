import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../db';
import { disconnectUser, isOnline, onlineCount } from '../realtime';
import { badRequest, notFound } from '../utils/http';
import { logAction } from '../utils/logger';
import { removeFiles } from './upload.service';

const LOG_GROUPS: Record<string, string[]> = {
  login: ['LOGIN'],
  failed: ['LOGIN_FAILED'],
  invite: ['REGISTER', 'INVITE_CREATED', 'INVITE_TOGGLED', 'INVITE_DELETED', 'INVITE_USED'],
  group: ['GROUP_CREATED', 'GROUP_JOINED', 'GROUP_LEFT', 'GROUP_MEMBER_REMOVED'],
  role: ['ROLE_CHANGED'],
  account: ['USER_ACTIVATED', 'USER_DEACTIVATED', 'USER_DELETED', 'PASSWORD_CHANGED', 'PASSWORD_RESET'],
};
// Version 1 logged every message and search. Those rows are hidden, not shown as activity.
const HIDDEN = ['MSG_SENT', 'USER_SEARCH', 'CONVERSATION_STARTED'];

const logUser = { select: { id: true, username: true, displayName: true } };

const withTargets = async <T extends { meta: string | null }>(logs: T[]) => {
  const parsed = logs.map((l) => {
    try {
      return { ...l, meta: l.meta ? (JSON.parse(l.meta) as Record<string, unknown>) : {} };
    } catch {
      return { ...l, meta: {} as Record<string, unknown> };
    }
  });
  const ids = parsed.flatMap((l) => [l.meta.targetUserId, l.meta.targetId]).filter((v): v is number => typeof v === 'number');
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, username: true, displayName: true },
  });
  const names = new Map(users.map((u) => [u.id, u.displayName || u.username]));
  return parsed.map((l) => {
    const id = (l.meta.targetUserId ?? l.meta.targetId) as number | undefined;
    return { ...l, targetName: (id && names.get(id)) || (l.meta.targetUsername as string) || null };
  });
};

export const getStats = async () => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const usable = Prisma.sql`"isActive" AND "usedCount" < "maxUses"`;

  const [totalUsers, activeUsers, groups, directs, weekMessages, invites, days, logs] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.conversation.count({ where: { isGroup: true } }),
    prisma.conversation.count({ where: { isGroup: false } }),
    prisma.message.count({ where: { createdAt: { gte: weekAgo }, type: { not: 'system' } } }),
    prisma.$queryRaw<Array<{ active: number; seats: number }>>`
      SELECT COUNT(*)::int AS active, COALESCE(SUM("maxUses" - "usedCount"), 0)::int AS seats
      FROM "InviteCode" WHERE ${usable}`,
    prisma.$queryRaw<Array<{ day: string; count: number }>>`
      WITH days AS (
        SELECT generate_series(
          (now() AT TIME ZONE ${config.timezone})::date - 13, (now() AT TIME ZONE ${config.timezone})::date, '1 day'
        )::date AS day
      ), counts AS (
        SELECT ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${config.timezone})::date AS day, COUNT(*)::int AS count
        FROM "Message" WHERE "type" <> 'system' AND "createdAt" > now() AT TIME ZONE 'UTC' - interval '15 days'
        GROUP BY 1
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COALESCE(c.count, 0) AS count
      FROM days d LEFT JOIN counts c ON c.day = d.day ORDER BY d.day`,
    prisma.log.findMany({
      where: { action: { notIn: HIDDEN } },
      orderBy: { id: 'desc' },
      take: 6,
      include: { user: logUser },
    }),
  ]);

  return {
    users: { total: totalUsers, active: activeUsers, online: onlineCount() },
    messages: { days, twoWeeks: days.reduce((sum, d) => sum + d.count, 0), week: weekMessages },
    conversations: { groups, directs },
    invites: { active: invites[0].active, seats: invites[0].seats },
    logs: await withTargets(logs),
  };
};

type ServiceState = 'up' | 'down' | 'unknown';

const probe = async (url: string): Promise<{ state: ServiceState; ms: number | null }> => {
  if (!url) return { state: 'unknown', ms: null };
  const started = performance.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'manual' });
    return { state: res.status < 500 ? 'up' : 'down', ms: Math.round(performance.now() - started) };
  } catch {
    return { state: 'down', ms: null };
  }
};

export const getServices = async () => {
  const started = performance.now();
  const [nginx, frontend, postgres] = await Promise.all([
    probe(config.healthTargets.nginx),
    probe(config.healthTargets.frontend),
    prisma.$queryRaw`SELECT 1`.then(
      () => ({ state: 'up' as ServiceState, ms: Math.round(performance.now() - started) }),
      () => ({ state: 'down' as ServiceState, ms: null })
    ),
  ]);
  return [
    { name: 'nginx', ...nginx },
    { name: 'frontend', ...frontend },
    { name: 'backend', state: 'up' as ServiceState, ms: null },
    { name: 'postgres', ...postgres },
  ];
};

const userSelect = {
  id: true,
  username: true,
  displayName: true,
  avatar: true,
  role: true,
  isActive: true,
  allowSearch: true,
  lastSeenAt: true,
  createdAt: true,
  _count: { select: { sentMessages: { where: { type: { not: 'system' } } }, memberships: true } },
} satisfies Prisma.UserSelect;

export const listUsers = async (page: number, filters: { search?: string; role?: string }, limit = 20) => {
  const where: Prisma.UserWhereInput = {};
  if (filters.search) {
    where.OR = [
      { username: { contains: filters.search, mode: 'insensitive' } },
      { displayName: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  if (filters.role === 'ADMIN' || filters.role === 'USER') where.role = filters.role;

  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, select: userSelect, orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit }),
    prisma.user.count({ where }),
  ]);
  return {
    users: users.map((u) => ({ ...u, online: isOnline(u.id) })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
};

export const getUserDetails = async (id: number) => {
  const user = await prisma.user.findUnique({ where: { id }, select: userSelect });
  if (!user) throw notFound('کاربر پیدا نشد');
  const logs = await prisma.log.findMany({
    where: { userId: id, action: { notIn: HIDDEN } },
    orderBy: { id: 'desc' },
    take: 20,
    include: { user: logUser },
  });
  return { user: { ...user, online: isOnline(id) }, logs: await withTargets(logs) };
};

const findTarget = async (id: number) => {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw notFound('کاربر پیدا نشد');
  return user;
};

export const toggleActive = async (id: number, adminId: number, ip: string) => {
  const user = await findTarget(id);
  if (user.role === 'ADMIN') throw badRequest('حساب ادمین را نمی‌شود غیرفعال کرد');
  const updated = await prisma.user.update({ where: { id }, data: { isActive: !user.isActive }, select: userSelect });
  if (!updated.isActive) disconnectUser(id);
  await logAction(updated.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED', ip, adminId, {
    targetUserId: id,
    targetUsername: user.username,
  });
  return updated;
};

export const changeRole = async (id: number, role: string, adminId: number, ip: string) => {
  if (!['USER', 'ADMIN'].includes(role)) throw badRequest('نقش نامعتبر است');
  if (id === adminId) throw badRequest('نقش خودتان را نمی‌توانید تغییر دهید');
  const user = await findTarget(id);
  const updated = await prisma.user.update({ where: { id }, data: { role }, select: userSelect });
  await logAction('ROLE_CHANGED', ip, adminId, { targetUserId: id, targetUsername: user.username, from: user.role, to: role });
  return updated;
};

export const resetPassword = async (id: number, password: string, adminId: number, ip: string) => {
  if (password.length < 6) throw badRequest('رمز باید حداقل ۶ نویسه باشد');
  const user = await findTarget(id);
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(password, config.bcryptRounds), tokenVersion: { increment: 1 } },
  });
  disconnectUser(id);
  await logAction('PASSWORD_RESET', ip, adminId, { targetUserId: id, targetUsername: user.username });
  return { success: true };
};

export const deleteUser = async (id: number, adminId: number, ip: string) => {
  const user = await findTarget(id);
  if (user.role === 'ADMIN') throw badRequest('حساب ادمین را نمی‌شود حذف کرد');

  const files = await prisma.attachment.findMany({
    where: {
      OR: [{ uploaderId: id }, { message: { conversation: { isGroup: false, members: { some: { userId: id } } } } }],
    },
    select: { id: true },
  });
  const orphanedGroups = await prisma.membership.findMany({
    where: { userId: id, role: 'OWNER', conversation: { isGroup: true } },
    select: { conversationId: true },
  });

  disconnectUser(id);
  await prisma.$transaction(async (tx) => {
    await tx.conversation.deleteMany({ where: { isGroup: false, members: { some: { userId: id } } } });
    await tx.user.delete({ where: { id } });
    for (const { conversationId } of orphanedGroups) {
      const heir = await tx.membership.findFirst({ where: { conversationId }, orderBy: { joinedAt: 'asc' } });
      if (heir) {
        await tx.membership.update({
          where: { conversationId_userId: { conversationId, userId: heir.userId } },
          data: { role: 'OWNER' },
        });
      }
    }
  });
  await removeFiles(files.map((f) => f.id));
  await logAction('USER_DELETED', ip, adminId, { targetUsername: user.username });
  return { success: true };
};

export const listLogs = async (page: number, group?: string, limit = 30) => {
  const actions = group ? LOG_GROUPS[group] : undefined;
  const where: Prisma.LogWhereInput = { action: actions ? { in: actions } : { notIn: HIDDEN } };
  const [logs, total] = await Promise.all([
    prisma.log.findMany({
      where,
      include: { user: logUser },
      orderBy: { id: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.log.count({ where }),
  ]);
  return { logs: await withTargets(logs), total, page, totalPages: Math.max(1, Math.ceil(total / limit)) };
};
