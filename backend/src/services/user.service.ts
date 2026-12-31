import { prisma } from '../db';
import { emitToConversation } from '../realtime';
import { badRequest } from '../utils/http';
import { profileSelect } from './auth.service';

export const searchUsers = async (rawQuery: string, requesterId: number) => {
  const query = rawQuery.trim().replace(/^@/, '');
  if (query.length < 2) throw badRequest('حداقل ۲ نویسه بنویسید');

  // Admins can always be found, so any member is able to reach support.
  return prisma.user.findMany({
    where: {
      id: { not: requesterId },
      isActive: true,
      AND: [
        {
          OR: [
            { username: { contains: query, mode: 'insensitive' } },
            { displayName: { contains: query, mode: 'insensitive' } },
          ],
        },
        { OR: [{ allowSearch: true }, { role: 'ADMIN' }] },
      ],
    },
    select: { id: true, username: true, displayName: true, avatar: true },
    orderBy: { username: 'asc' },
    take: 10,
  });
};

export const updateProfile = async (
  userId: number,
  data: { displayName?: string | null; avatar?: string | null; allowSearch?: boolean }
) => {
  const user = await prisma.user.update({ where: { id: userId }, data, select: profileSelect });

  if (data.displayName !== undefined || data.avatar !== undefined) {
    const memberships = await prisma.membership.findMany({ where: { userId }, select: { conversationId: true } });
    for (const { conversationId } of memberships) {
      emitToConversation(conversationId, 'user:updated', {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatar: user.avatar,
      });
    }
  }
  return user;
};
