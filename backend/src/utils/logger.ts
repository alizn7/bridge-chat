import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export type LogAction =
  | 'REGISTER'
  | 'LOGIN'
  | 'LOGIN_FAILED'
  | 'MSG_SENT'
  | 'INVITE_CREATED'
  | 'INVITE_USED'
  | 'INVITE_TOGGLED'
  | 'INVITE_DELETED'
  | 'GROUP_CREATED'
  | 'GROUP_JOINED'
  | 'USER_SEARCH'
  | 'CONVERSATION_STARTED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED'
  | 'USER_DELETED'
  | 'ROLE_CHANGED'
  | 'PASSWORD_RESET';

export const logAction = async (
  action: LogAction,
  ip: string,
  userId?: number,
  meta?: Record<string, unknown>
): Promise<void> => {
  try {
    await prisma.log.create({
      data: {
        action,
        ip,
        userId: userId ?? null,
        meta: meta ? JSON.stringify(meta) : null,
      },
    });
  } catch (error) {
    console.error('Logger error:', error);
  }
};

export const consoleLog = (level: 'INFO' | 'WARN' | 'ERROR', message: string, data?: unknown): void => {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${level}]`;
  if (data) {
    console.log(`${prefix} ${message}`, data);
  } else {
    console.log(`${prefix} ${message}`);
  }
};
