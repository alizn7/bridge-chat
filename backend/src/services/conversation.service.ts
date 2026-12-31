import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { emitToConversation, emitToUser, isOnline, joinConversation, leaveConversation } from '../realtime';
import { badRequest, forbidden, notFound } from '../utils/http';
import { logAction } from '../utils/logger';
import { addSystemMessage, assertMember } from './message.service';

const MAX_GROUP_SIZE = 200;

const preview = {
  id: true,
  type: true,
  content: true,
  deletedAt: true,
  createdAt: true,
  sender: { select: { id: true, username: true, displayName: true } },
  attachment: { select: { name: true } },
} satisfies Prisma.MessageSelect;

const include = {
  members: {
    include: {
      user: { select: { id: true, username: true, displayName: true, avatar: true, lastSeenAt: true, isActive: true } },
    },
    orderBy: { joinedAt: 'asc' },
  },
  messages: { orderBy: { id: 'desc' }, take: 1, select: preview },
  pinnedMessage: { select: preview },
} satisfies Prisma.ConversationInclude;

type Row = Prisma.ConversationGetPayload<{ include: typeof include }>;

const shorten = <T extends { content: string }>(m: T | null | undefined): T | null =>
  m ? { ...m, content: m.content.slice(0, 160) } : null;

const toDto = (c: Row, viewerId: number, unread: number) => {
  const mine = c.members.find((m) => m.userId === viewerId);
  return {
    id: c.id,
    isGroup: c.isGroup,
    name: c.name,
    avatar: c.avatar,
    inviteLink: c.inviteLink,
    role: mine?.role ?? 'MEMBER',
    muted: mine?.muted ?? false,
    lastReadId: mine?.lastReadId ?? 0,
    unread,
    lastMessageAt: c.lastMessageAt,
    lastMessage: shorten(c.messages[0]),
    pinned: shorten(c.pinnedMessage),
    members: c.members.map((m) => ({
      id: m.user.id,
      username: m.user.username,
      displayName: m.user.displayName,
      avatar: m.user.avatar,
      lastSeenAt: m.user.lastSeenAt,
      online: isOnline(m.userId),
      role: m.role,
      lastReadId: m.lastReadId,
    })),
  };
};

const countUnread = async (userId: number, conversationId?: number) => {
  const rows = await prisma.$queryRaw<Array<{ id: number; unread: number }>>`
    SELECT ms."conversationId" AS id, COUNT(m."id")::int AS unread
    FROM "Membership" ms
    JOIN "Message" m ON m."conversationId" = ms."conversationId" AND m."id" > ms."lastReadId"
    WHERE ms."userId" = ${userId} AND m."senderId" <> ${userId} AND m."deletedAt" IS NULL AND m."type" <> 'system'
      AND (${conversationId ?? null}::int IS NULL OR ms."conversationId" = ${conversationId ?? null}::int)
    GROUP BY ms."conversationId"`;
  return new Map(rows.map((r) => [r.id, r.unread]));
};

export const listConversations = async (userId: number) => {
  const [rows, unread] = await Promise.all([
    prisma.conversation.findMany({
      where: { members: { some: { userId } } },
      include,
      orderBy: { lastMessageAt: 'desc' },
    }),
    countUnread(userId),
  ]);
  return rows.map((c) => toDto(c, userId, unread.get(c.id) ?? 0));
};

export const getConversation = async (id: number, userId: number) => {
  await assertMember(id, userId);
  const [row, unread] = await Promise.all([
    prisma.conversation.findUniqueOrThrow({ where: { id }, include }),
    countUnread(userId, id),
  ]);
  return toDto(row, userId, unread.get(id) ?? 0);
};

const changed = (id: number) => emitToConversation(id, 'conversation:changed', { id });

export const startDirect = async (userId: number, targetId: number) => {
  if (userId === targetId) throw badRequest('نمی‌توانید با خودتان گفت‌وگو کنید');
  const target = await prisma.user.findFirst({ where: { id: targetId, isActive: true }, select: { id: true } });
  if (!target) throw notFound('کاربر پیدا نشد');

  const directKey = `${Math.min(userId, targetId)}:${Math.max(userId, targetId)}`;
  const existing = await prisma.conversation.findUnique({ where: { directKey }, select: { id: true } });
  if (existing) return getConversation(existing.id, userId);

  try {
    const { id } = await prisma.conversation.create({
      data: { directKey, members: { create: [{ userId }, { userId: targetId }] } },
    });
    joinConversation([userId, targetId], id);
    changed(id);
    return getConversation(id, userId);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const raced = await prisma.conversation.findUniqueOrThrow({ where: { directKey }, select: { id: true } });
      return getConversation(raced.id, userId);
    }
    throw error;
  }
};

export const createGroup = async (
  creatorId: number,
  input: { name: string; avatar: string | null; memberIds: number[] },
  ip: string
) => {
  if (input.name.length < 2) throw badRequest('نام گروه حداقل ۲ نویسه باشد');

  // Only people the creator could find in search can be added directly.
  const wanted = [...new Set(input.memberIds)].filter((id) => id !== creatorId).slice(0, MAX_GROUP_SIZE - 1);
  const users = await prisma.user.findMany({
    where: { id: { in: wanted }, isActive: true, OR: [{ allowSearch: true }, { role: 'ADMIN' }] },
    select: { id: true },
  });

  const { id } = await prisma.conversation.create({
    data: {
      isGroup: true,
      name: input.name,
      avatar: input.avatar,
      inviteLink: randomUUID(),
      members: { create: [{ userId: creatorId, role: 'OWNER' }, ...users.map((u) => ({ userId: u.id }))] },
    },
  });
  joinConversation([creatorId, ...users.map((u) => u.id)], id);
  await addSystemMessage(id, creatorId, 'group_created');
  await logAction('GROUP_CREATED', ip, creatorId, { group: input.name });
  changed(id);
  return getConversation(id, creatorId);
};

const findByInvite = async (inviteLink: string) => {
  const group = await prisma.conversation.findUnique({
    where: { inviteLink },
    include: { members: { include: { user: { select: { id: true, displayName: true, username: true, avatar: true } } } } },
  });
  if (!group?.isGroup) throw notFound('این لینک دعوت معتبر نیست یا عوض شده است');
  return group;
};

export const previewInvite = async (inviteLink: string, userId: number) => {
  const group = await findByInvite(inviteLink);
  const owner = group.members.find((m) => m.role === 'OWNER')?.user;
  return {
    name: group.name,
    avatar: group.avatar,
    memberCount: group.members.length,
    onlineCount: group.members.filter((m) => isOnline(m.userId)).length,
    ownerName: owner ? owner.displayName || owner.username : null,
    people: group.members.slice(0, 4).map((m) => m.user),
    conversationId: group.members.some((m) => m.userId === userId) ? group.id : null,
  };
};

export const joinByInvite = async (inviteLink: string, userId: number, ip: string) => {
  const group = await findByInvite(inviteLink);
  if (!group.members.some((m) => m.userId === userId)) {
    if (group.members.length >= MAX_GROUP_SIZE) throw badRequest('ظرفیت این گروه پر شده است');
    const last = await prisma.message.aggregate({ where: { conversationId: group.id }, _max: { id: true } });
    const added = await prisma.membership.createMany({
      data: [{ conversationId: group.id, userId, lastReadId: last._max.id ?? 0 }],
      skipDuplicates: true,
    });
    if (added.count > 0) {
      joinConversation([userId], group.id);
      await addSystemMessage(group.id, userId, 'joined');
      await logAction('GROUP_JOINED', ip, userId, { group: group.name });
      changed(group.id);
    }
  }
  return getConversation(group.id, userId);
};

const assertOwner = async (id: number, userId: number) => {
  const membership = await assertMember(id, userId);
  if (!membership.conversation.isGroup) throw badRequest('این گفت‌وگو گروه نیست');
  if (membership.role !== 'OWNER') throw forbidden('فقط سازنده‌ی گروه می‌تواند این کار را بکند');
};

export const updateGroup = async (id: number, userId: number, data: { name?: string; avatar?: string | null }) => {
  await assertOwner(id, userId);
  if (data.name !== undefined && data.name.length < 2) throw badRequest('نام گروه حداقل ۲ نویسه باشد');
  await prisma.conversation.update({ where: { id }, data });
  changed(id);
  return getConversation(id, userId);
};

export const rotateInvite = async (id: number, userId: number) => {
  await assertOwner(id, userId);
  await prisma.conversation.update({ where: { id }, data: { inviteLink: randomUUID() } });
  changed(id);
  return getConversation(id, userId);
};

export const setMuted = async (id: number, userId: number, muted: boolean) => {
  await assertMember(id, userId);
  await prisma.membership.update({ where: { conversationId_userId: { conversationId: id, userId } }, data: { muted } });
  emitToUser(userId, 'conversation:changed', { id });
  return { muted };
};

export const setPinned = async (id: number, userId: number, messageId: number | null) => {
  const membership = await assertMember(id, userId);
  if (membership.conversation.isGroup && membership.role !== 'OWNER') {
    throw forbidden('فقط سازنده‌ی گروه می‌تواند پیام را سنجاق کند');
  }
  if (messageId) {
    const message = await prisma.message.findFirst({
      where: { id: messageId, conversationId: id, deletedAt: null, type: { not: 'system' } },
    });
    if (!message) throw notFound('پیام پیدا نشد');
  }
  await prisma.conversation.update({ where: { id }, data: { pinnedMessageId: messageId } });
  changed(id);
  return getConversation(id, userId);
};

export const removeMember = async (id: number, actorId: number, targetId: number, ip: string) => {
  const membership = await assertMember(id, actorId);
  if (!membership.conversation.isGroup) throw badRequest('از گفت‌وگوی خصوصی نمی‌شود خارج شد');
  const leaving = actorId === targetId;
  if (!leaving) await assertOwner(id, actorId);

  const removed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.membership.deleteMany({ where: { conversationId: id, userId: targetId } });
    if (count === 0) return false;
    const rest = await tx.membership.findMany({ where: { conversationId: id }, orderBy: { joinedAt: 'asc' } });
    if (rest.length > 0 && !rest.some((m) => m.role === 'OWNER')) {
      await tx.membership.update({
        where: { conversationId_userId: { conversationId: id, userId: rest[0].userId } },
        data: { role: 'OWNER' },
      });
    }
    return true;
  });
  if (!removed) throw notFound('این کاربر عضو گروه نیست');

  leaveConversation(targetId, id);
  emitToUser(targetId, 'conversation:removed', { id });
  await addSystemMessage(id, targetId, leaving ? 'left' : 'removed');
  await logAction(leaving ? 'GROUP_LEFT' : 'GROUP_MEMBER_REMOVED', ip, actorId, { conversationId: id, targetId });
  changed(id);
  return { success: true };
};
