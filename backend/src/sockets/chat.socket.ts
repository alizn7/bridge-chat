import { Server, Socket } from 'socket.io';
import { prisma } from '../db';
import { SessionUser, resolveSession } from '../middleware/auth.middleware';
import { addSocket, convRoom, isOnline, removeSocket, setIO, userRoom } from '../realtime';
import { consoleLog } from '../utils/logger';

const conversationRooms = (socket: Socket) => [...socket.rooms].filter((r) => r.startsWith('conversation:'));

export const setupSocketHandlers = (io: Server): void => {
  setIO(io);

  io.use((socket, next) => {
    const token = String(socket.handshake.auth.token ?? '');
    resolveSession(token)
      .then((user) => {
        if (!user) return next(new Error('unauthorized'));
        socket.data.user = user;
        next();
      })
      .catch(() => next(new Error('unavailable')));
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user as SessionUser;

    // Listeners are attached before the first await so early events are not lost.
    socket.on('typing', (data: Record<string, unknown>) => {
      const room = convRoom(Number(data?.conversationId));
      if (!socket.rooms.has(room)) return;
      socket.to(room).emit('typing', {
        conversationId: Number(data.conversationId),
        userId: user.id,
        name: user.displayName || user.username,
        active: Boolean(data.active),
      });
    });

    socket.on('disconnecting', () => {
      const rooms = conversationRooms(socket);
      if (!removeSocket(user.id, socket.id)) return;
      const lastSeenAt = new Date();
      if (rooms.length > 0) io.to(rooms).emit('presence', { userId: user.id, online: false, lastSeenAt });
      prisma.user
        .updateMany({ where: { id: user.id }, data: { lastSeenAt } })
        .catch((error) => consoleLog('ERROR', 'lastSeenAt update failed', error));
    });

    try {
      // The server decides the rooms. A client cannot ask to listen to a chat.
      await socket.join(userRoom(user.id));
      const memberships = await prisma.membership.findMany({
        where: { userId: user.id },
        select: { conversationId: true, conversation: { select: { members: { select: { userId: true } } } } },
      });
      if (!socket.connected) return;
      await socket.join(memberships.map((m) => convRoom(m.conversationId)));

      const cameOnline = addSocket(user.id, socket.id);
      const contacts = new Set(memberships.flatMap((m) => m.conversation.members.map((x) => x.userId)));
      socket.emit('ready', { online: [...contacts].filter(isOnline) });
      if (cameOnline && memberships.length > 0) {
        socket.to(conversationRooms(socket)).emit('presence', { userId: user.id, online: true, lastSeenAt: null });
      }
    } catch (error) {
      consoleLog('ERROR', 'Socket setup failed', error);
      socket.disconnect(true);
    }
  });
};
