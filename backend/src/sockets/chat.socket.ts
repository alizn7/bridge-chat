import { Server, Socket } from 'socket.io';
import { prisma } from '../db';
import { SessionUser, resolveSession } from '../middleware/auth.middleware';
import { addSocket, convRoom, isOnline, onlineCount, removeSocket, setIO, userRoom } from '../realtime';
import { markRead, sendMessage } from '../services/message.service';
import { HttpError, idParam, optionalId } from '../utils/http';
import { consoleLog } from '../utils/logger';
import { onlineGauge } from '../utils/metrics';

const BURST = 20;
const PER_SECOND = 2;

type Ack = (reply: Record<string, unknown>) => void;

const conversationRooms = (socket: Socket) => [...socket.rooms].filter((r) => r.startsWith('conversation:'));

const createBucket = () => {
  let tokens = BURST;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(BURST, tokens + ((now - last) / 1000) * PER_SECOND);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
};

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
    const allow = createBucket();

    // Listeners are attached before the first await so early events are not lost.
    socket.on('message:send', async (data: Record<string, unknown>, ack?: Ack) => {
      const reply: Ack = typeof ack === 'function' ? ack : () => undefined;
      try {
        if (!allow()) return reply({ error: 'خیلی سریع پیام می‌فرستید. کمی صبر کنید', retry: true });
        const { message } = await sendMessage(user.id, {
          conversationId: idParam(data?.conversationId),
          clientId: typeof data.clientId === 'string' ? data.clientId.slice(0, 64) : undefined,
          content: typeof data.content === 'string' ? data.content : '',
          replyToId: optionalId(data.replyToId),
          attachmentId: typeof data.attachmentId === 'string' ? data.attachmentId : undefined,
        });
        reply({ message });
      } catch (error) {
        if (error instanceof HttpError) return reply({ error: error.message });
        consoleLog('ERROR', 'message:send failed', error);
        reply({ error: 'پیام ذخیره نشد', retry: true });
      }
    });

    socket.on('message:read', async (data: Record<string, unknown>) => {
      try {
        await markRead(idParam(data?.conversationId), user.id, idParam(data?.messageId));
      } catch (error) {
        if (!(error instanceof HttpError)) consoleLog('ERROR', 'message:read failed', error);
      }
    });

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
      onlineGauge.set(onlineCount());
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
      onlineGauge.set(onlineCount());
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
