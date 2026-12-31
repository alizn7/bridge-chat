import { Server, Socket } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import { verifyToken } from '../utils/jwt';
import { saveMessage } from '../services/message.service';
import { consoleLog } from '../utils/logger';

const prisma = new PrismaClient();

interface AuthSocket extends Socket {
  userId?: number;
  username?: string;
}

// نگه‌داری online users
const onlineUsers = new Map<number, string>(); // userId -> socketId

export const setupSocketHandlers = (io: Server): void => {
  // Middleware احراز هویت سوکت
  io.use((socket: AuthSocket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization;
    if (!token) {
      return next(new Error('توکن ارائه نشده'));
    }

    try {
      const cleanToken = token.replace('Bearer ', '');
      const decoded = verifyToken(cleanToken);
      socket.userId = decoded.userId;
      socket.username = decoded.username;
      next();
    } catch {
      next(new Error('توکن نامعتبر'));
    }
  });

  io.on('connection', (socket: AuthSocket) => {
    const userId = socket.userId!;
    const username = socket.username!;

    consoleLog('INFO', `User connected: ${username} (${userId})`);

    // ثبت online
    onlineUsers.set(userId, socket.id);
    io.emit('user:online', { userId });

    // ورود به room‌های مکالمات
    socket.on('conversation:join', async (conversationId: number) => {
      const isMember = await prisma.conversation
        .count({ where: { id: Number(conversationId) || 0, participants: { some: { id: userId } } } })
        .catch(() => 0);
      if (isMember) socket.join(`conversation:${conversationId}`);
    });

    socket.on('conversation:leave', (conversationId: number) => {
      socket.leave(`conversation:${conversationId}`);
    });

    // ارسال پیام
    socket.on('message:send', async (data: { conversationId: number; content: string; type?: string }) => {
      try {
        const { conversationId, content, type = 'text' } = data;

        if (!content || content.trim().length === 0) return;
        if (content.length > 2000) {
          socket.emit('error', { message: 'پیام خیلی طولانی است' });
          return;
        }

        const message = await saveMessage(
          content.trim(),
          userId,
          conversationId,
          socket.handshake.address || 'unknown',
          type
        );

        // ارسال به همه عضو‌های room
        io.to(`conversation:${conversationId}`).emit('message:new', message);

      } catch (error) {
        const msg = error instanceof Error ? error.message : 'خطا در ارسال پیام';
        socket.emit('error', { message: msg });
      }
    });

    // تایپینگ
    socket.on('typing:start', (conversationId: number) => {
      if (!socket.rooms.has(`conversation:${conversationId}`)) return;
      socket.to(`conversation:${conversationId}`).emit('typing:start', {
        userId,
        username,
        conversationId,
      });
    });

    socket.on('typing:stop', (conversationId: number) => {
      if (!socket.rooms.has(`conversation:${conversationId}`)) return;
      socket.to(`conversation:${conversationId}`).emit('typing:stop', {
        userId,
        conversationId,
      });
    });

    // قطع اتصال
    socket.on('disconnect', () => {
      onlineUsers.delete(userId);
      io.emit('user:offline', { userId });
      consoleLog('INFO', `User disconnected: ${username} (${userId})`);
    });
  });
};

export const getOnlineUsers = (): number[] => Array.from(onlineUsers.keys());
