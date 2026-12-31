import { prisma } from '../db';

export type LogAction =
  | 'REGISTER'
  | 'LOGIN'
  | 'LOGIN_FAILED'
  | 'INVITE_CREATED'
  | 'INVITE_TOGGLED'
  | 'INVITE_DELETED'
  | 'GROUP_CREATED'
  | 'GROUP_JOINED'
  | 'GROUP_LEFT'
  | 'GROUP_MEMBER_REMOVED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED'
  | 'USER_DELETED'
  | 'ROLE_CHANGED'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_RESET';

export const logAction = async (
  action: LogAction,
  ip: string,
  userId?: number,
  meta?: Record<string, unknown>
): Promise<void> => {
  try {
    await prisma.log.create({
      data: { action, ip, userId: userId ?? null, meta: meta ? JSON.stringify(meta) : null },
    });
  } catch (error) {
    consoleLog('ERROR', 'Audit log write failed', error);
  }
};

export const consoleLog = (level: 'INFO' | 'WARN' | 'ERROR', message: string, data?: unknown): void => {
  const line = `[${new Date().toISOString()}] [${level}] ${message}`;
  if (data !== undefined) console.log(line, data);
  else console.log(line);
};
