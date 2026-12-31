import { PrismaClient } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { logAction } from '../utils/logger';

const prisma = new PrismaClient();

export const getOrCreateDirectConversation = async (userId1: number, userId2: number, ip: string) => {
  // پیدا کردن چت موجود بین دو نفر
  const existing = await prisma.conversation.findFirst({
    where: {
      isGroup: false,
      AND: [
        { participants: { some: { id: userId1 } } },
        { participants: { some: { id: userId2 } } },
      ],
    },
    include: {
      participants: { select: { id: true, username: true, displayName: true } },
    },
  });

  if (existing) return existing;

  // ساخت چت جدید
  const conversation = await prisma.conversation.create({
    data: {
      isGroup: false,
      participants: {
        connect: [{ id: userId1 }, { id: userId2 }],
      },
    },
    include: {
      participants: { select: { id: true, username: true, displayName: true } },
    },
  });

  await logAction('CONVERSATION_STARTED', ip, userId1, { with: userId2 });

  return conversation;
};

export const createGroupConversation = async (
  creatorId: number,
  name: string,
  memberIds: number[],
  ip: string
) => {
  const inviteLink = uuidv4();
  const allMembers = [...new Set([creatorId, ...memberIds])];

  const conversation = await prisma.conversation.create({
    data: {
      isGroup: true,
      name: name.trim(),
      inviteLink,
      participants: {
        connect: allMembers.map((id) => ({ id })),
      },
    },
    include: {
      participants: { select: { id: true, username: true, displayName: true } },
    },
  });

  await logAction('GROUP_CREATED', ip, creatorId, { groupName: name, inviteLink });

  return conversation;
};

export const joinGroupByInviteLink = async (inviteLink: string, userId: number, ip: string) => {
  const conversation = await prisma.conversation.findUnique({
    where: { inviteLink },
    include: { participants: { select: { id: true } } },
  });

  if (!conversation) {
    throw new Error('لینک دعوت نامعتبر است');
  }

  if (!conversation.isGroup) {
    throw new Error('این لینک برای گروه نیست');
  }

  const alreadyMember = conversation.participants.some((p) => p.id === userId);
  if (alreadyMember) {
    return conversation;
  }

  const updated = await prisma.conversation.update({
    where: { id: conversation.id },
    data: { participants: { connect: { id: userId } } },
    include: {
      participants: { select: { id: true, username: true, displayName: true } },
    },
  });

  await logAction('GROUP_JOINED', ip, userId, { conversationId: conversation.id });

  return updated;
};

export const getUserConversations = async (userId: number) => {
  const conversations = await prisma.conversation.findMany({
    where: {
      participants: { some: { id: userId } },
    },
    include: {
      participants: { select: { id: true, username: true, displayName: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1, // آخرین پیام
        include: { sender: { select: { username: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return conversations;
};

export const getConversationMessages = async (
  conversationId: number,
  userId: number,
  page = 1,
  limit = 30
) => {
  // چک عضویت
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      participants: { some: { id: userId } },
    },
  });

  if (!conversation) {
    throw new Error('دسترسی به این مکالمه ندارید');
  }

  const messages = await prisma.message.findMany({
    where: { conversationId },
    include: {
      sender: { select: { id: true, username: true, displayName: true } },
    },
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
  });

  return messages.reverse(); // از قدیم به جدید
};

export const saveMessage = async (
  content: string,
  senderId: number,
  conversationId: number,
  ip: string,
  type = 'text'
) => {
  // چک عضویت
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      participants: { some: { id: senderId } },
    },
  });

  if (!conversation) {
    throw new Error('عضو این مکالمه نیستید');
  }

  const message = await prisma.message.create({
    data: {
      content,
      type,
      senderId,
      conversationId,
    },
    include: {
      sender: { select: { id: true, username: true, displayName: true } },
    },
  });

  await logAction('MSG_SENT', ip, senderId, { conversationId, messageId: message.id });

  return message;
};
