import { Prisma } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../db';
import { emitToConversation } from '../realtime';
import { badRequest, forbidden, notFound } from '../utils/http';
import { messagesCounter } from '../utils/metrics';
import { removeFiles } from './upload.service';

const PAGE = 40;
export const REACTIONS = ['👍', '❤️', '😂', '😍', '👏', '🔥', '😮', '😢'];

const include = {
  sender: { select: { id: true, username: true, displayName: true, avatar: true } },
  attachment: {
    select: { id: true, kind: true, name: true, mime: true, size: true, width: true, height: true, duration: true },
  },
  reactions: { select: { emoji: true, userId: true }, orderBy: { createdAt: 'asc' } },
  replyTo: {
    select: {
      id: true,
      content: true,
      type: true,
      deletedAt: true,
      sender: { select: { id: true, username: true, displayName: true } },
    },
  },
} satisfies Prisma.MessageInclude;

type MessageRow = Prisma.MessageGetPayload<{ include: typeof include }>;

export const toMessageDto = (m: MessageRow) => {
  const reactions = new Map<string, number[]>();
  for (const r of m.reactions) reactions.set(r.emoji, [...(reactions.get(r.emoji) ?? []), r.userId]);

  return {
    id: m.id,
    clientId: m.clientId,
    conversationId: m.conversationId,
    type: m.type,
    content: m.content,
    sender: m.sender,
    attachment: m.attachment,
    reactions: [...reactions].map(([emoji, userIds]) => ({ emoji, userIds })),
    replyTo: m.replyTo && {
      id: m.replyTo.id,
      type: m.replyTo.type,
      content: m.replyTo.content.slice(0, 160),
      deleted: Boolean(m.replyTo.deletedAt),
      sender: m.replyTo.sender,
    },
    editedAt: m.editedAt,
    deletedAt: m.deletedAt,
    createdAt: m.createdAt,
  };
};

export const assertMember = async (conversationId: number, userId: number) => {
  const membership = await prisma.membership.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: { select: { isGroup: true } } },
  });
  if (!membership) throw forbidden('شما عضو این گفت‌وگو نیستید');
  return membership;
};

export interface SendInput {
  conversationId: number;
  clientId?: string;
  content: string;
  replyToId?: number;
  attachmentId?: string;
}

export const sendMessage = async (senderId: number, input: SendInput) => {
  const { conversationId, clientId } = input;
  const content = input.content.trim();

  if (content.length > config.maxMessageLength) throw badRequest('پیام خیلی بلند است');
  if (!content && !input.attachmentId) throw badRequest('پیام خالی است');
  await assertMember(conversationId, senderId);

  const findSent = () =>
    clientId
      ? prisma.message.findUnique({ where: { senderId_clientId: { senderId, clientId } }, include })
      : Promise.resolve(null);

  const already = await findSent();
  if (already) return { message: toMessageDto(already), duplicate: true };

  if (input.replyToId) {
    const target = await prisma.message.findFirst({ where: { id: input.replyToId, conversationId }, select: { id: true } });
    if (!target) throw badRequest('پیامی که به آن پاسخ می‌دهید پیدا نشد');
  }

  try {
    const message = await prisma.$transaction(async (tx) => {
      let type = 'text';
      if (input.attachmentId) {
        const attachment = await tx.attachment.findFirst({
          where: { id: input.attachmentId, uploaderId: senderId, messageId: null },
        });
        if (!attachment) throw badRequest('فایل پیدا نشد. دوباره بفرستید');
        type = attachment.kind;
      }
      const created = await tx.message.create({
        data: {
          type,
          content,
          clientId,
          senderId,
          conversationId,
          replyToId: input.replyToId,
          attachment: input.attachmentId ? { connect: { id: input.attachmentId } } : undefined,
        },
        include,
      });
      await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: created.createdAt } });
      await tx.membership.update({
        where: { conversationId_userId: { conversationId, userId: senderId } },
        data: { lastReadId: created.id },
      });
      return created;
    });
    const dto = toMessageDto(message);
    messagesCounter.inc({ type: dto.type });
    emitToConversation(conversationId, 'message:new', dto);
    return { message: dto, duplicate: false };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const raced = await findSent();
      if (raced) return { message: toMessageDto(raced), duplicate: true };
    }
    throw error;
  }
};

export const addSystemMessage = async (conversationId: number, actorId: number, content: string) => {
  const message = await prisma.message.create({
    data: { type: 'system', content, senderId: actorId, conversationId },
    include,
  });
  await prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: message.createdAt } });
  emitToConversation(conversationId, 'message:new', toMessageDto(message));
};

export const getMessages = async (
  conversationId: number,
  userId: number,
  cursor: { before?: number; after?: number; around?: number }
) => {
  await assertMember(conversationId, userId);
  const older = (lt: number | undefined, take: number) =>
    prisma.message.findMany({
      where: { conversationId, id: lt ? { lt } : undefined },
      include,
      orderBy: { id: 'desc' },
      take: take + 1,
    });
  const newer = (gt: number, take: number) =>
    prisma.message.findMany({ where: { conversationId, id: { gt } }, include, orderBy: { id: 'asc' }, take: take + 1 });

  if (cursor.after) {
    const rows = await newer(cursor.after, 200);
    return { messages: rows.slice(0, 200).map(toMessageDto), hasMore: true, hasNewer: rows.length > 200 };
  }
  if (cursor.around) {
    const [before, after] = await Promise.all([older(cursor.around + 1, PAGE / 2), newer(cursor.around, PAGE / 2)]);
    return {
      messages: [...before.slice(0, PAGE / 2).reverse(), ...after.slice(0, PAGE / 2)].map(toMessageDto),
      hasMore: before.length > PAGE / 2,
      hasNewer: after.length > PAGE / 2,
    };
  }
  const rows = await older(cursor.before, PAGE);
  return { messages: rows.slice(0, PAGE).reverse().map(toMessageDto), hasMore: rows.length > PAGE, hasNewer: false };
};

const loadForMember = async (messageId: number, userId: number) => {
  const message = await prisma.message.findUnique({ where: { id: messageId } });
  if (!message) throw notFound('پیام پیدا نشد');
  const membership = await assertMember(message.conversationId, userId);
  if (message.type === 'system' || message.deletedAt) throw badRequest('این پیام قابل تغییر نیست');
  return { message, membership };
};

const broadcast = async (messageId: number) => {
  const dto = toMessageDto(await prisma.message.findUniqueOrThrow({ where: { id: messageId }, include }));
  emitToConversation(dto.conversationId, 'message:update', dto);
  return dto;
};

export const editMessage = async (messageId: number, userId: number, content: string) => {
  const { message } = await loadForMember(messageId, userId);
  if (message.senderId !== userId) throw forbidden('فقط پیام خودتان را می‌توانید ویرایش کنید');
  if (message.type === 'voice') throw badRequest('پیام صوتی ویرایش نمی‌شود');
  if (Date.now() - message.createdAt.getTime() > config.editWindowMs) throw badRequest('مهلت ویرایش (۴۸ ساعت) گذشته است');
  if (!content && message.type === 'text') throw badRequest('پیام خالی است');
  if (content.length > config.maxMessageLength) throw badRequest('پیام خیلی بلند است');
  if (content === message.content) return broadcast(messageId);
  await prisma.message.update({ where: { id: messageId }, data: { content, editedAt: new Date() } });
  return broadcast(messageId);
};

export const deleteMessage = async (messageId: number, userId: number) => {
  const { message, membership } = await loadForMember(messageId, userId);
  const canModerate = membership.conversation.isGroup && membership.role === 'OWNER';
  if (message.senderId !== userId && !canModerate) throw forbidden('اجازه‌ی حذف این پیام را ندارید');

  const files = await prisma.attachment.findMany({ where: { messageId }, select: { id: true } });
  const wasPinned = await prisma.$transaction(async (tx) => {
    await tx.message.update({ where: { id: messageId }, data: { content: '', deletedAt: new Date() } });
    await tx.reaction.deleteMany({ where: { messageId } });
    await tx.attachment.deleteMany({ where: { messageId } });
    const unpinned = await tx.conversation.updateMany({
      where: { pinnedMessageId: messageId },
      data: { pinnedMessageId: null },
    });
    return unpinned.count > 0;
  });
  await removeFiles(files.map((f) => f.id));
  if (wasPinned) emitToConversation(message.conversationId, 'conversation:changed', { id: message.conversationId });
  return broadcast(messageId);
};

export const toggleReaction = async (messageId: number, userId: number, emoji: string) => {
  if (!REACTIONS.includes(emoji)) throw badRequest('این واکنش پشتیبانی نمی‌شود');
  await loadForMember(messageId, userId);
  const removed = await prisma.reaction.deleteMany({ where: { messageId, userId, emoji } });
  if (removed.count === 0) await prisma.reaction.create({ data: { messageId, userId, emoji } });
  return broadcast(messageId);
};

export const markRead = async (conversationId: number, userId: number, messageId: number) => {
  const target = await prisma.message.findFirst({
    where: { conversationId, id: { lte: messageId } },
    orderBy: { id: 'desc' },
    select: { id: true },
  });
  if (!target) return;
  const moved = await prisma.membership.updateMany({
    where: { conversationId, userId, lastReadId: { lt: target.id } },
    data: { lastReadId: target.id },
  });
  if (moved.count > 0) emitToConversation(conversationId, 'read', { conversationId, userId, lastReadId: target.id });
};

export const searchMessages = async (userId: number, query: string, conversationId?: number) => {
  if (query.length < 2) throw badRequest('حداقل ۲ نویسه بنویسید');
  const rows = await prisma.message.findMany({
    where: {
      deletedAt: null,
      type: { not: 'system' },
      conversationId,
      conversation: { members: { some: { userId } } },
      OR: [
        { content: { contains: query, mode: 'insensitive' } },
        { attachment: { kind: 'file', name: { contains: query, mode: 'insensitive' } } },
      ],
    },
    include,
    orderBy: { id: 'desc' },
    take: 30,
  });
  return rows.map(toMessageDto);
};

export const getMedia = async (conversationId: number, userId: number) => {
  await assertMember(conversationId, userId);
  return prisma.attachment.findMany({
    where: { kind: 'image', message: { conversationId, deletedAt: null } },
    select: { id: true, name: true, width: true, height: true, messageId: true },
    orderBy: { messageId: 'desc' },
    take: 60,
  });
};
