import { PrismaClient } from '@prisma/client';
import { config } from '../config';
import { logAction } from '../utils/logger';

const prisma = new PrismaClient();

export const searchUsers = async (query: string, requesterId: number, ip: string) => {
  if (!query || query.trim().length < 2) {
    throw new Error('حداقل ۲ کاراکتر وارد کنید');
  }

  const cleanQuery = query.toLowerCase().trim().replace('@', '');

  await logAction('USER_SEARCH', ip, requesterId, { query: cleanQuery });

  // Admins are always discoverable, even if they have allowSearch = false,
  // so that any member can start a direct chat with support.
  const users = await prisma.user.findMany({
    where: {
      username: { contains: cleanQuery, mode: 'insensitive' },
      isActive: true,
      NOT: { id: requesterId }, // exclude self
      OR: [
        { allowSearch: true },
        { role: 'ADMIN' },
      ],
    },
    select: {
      id: true,
      username: true,
      displayName: true,
    },
    take: config.maxSearchResults,
  });

  return users;
};

export const getUserById = async (id: number) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new Error('کاربر پیدا نشد');
  }

  return user;
};

export const updateSearchVisibility = async (userId: number, allowSearch: boolean) => {
  return prisma.user.update({
    where: { id: userId },
    data: { allowSearch },
    select: { id: true, username: true, allowSearch: true },
  });
};
