import { NextFunction, Request, Response } from 'express';
import { prisma } from '../db';
import { verifyToken } from '../utils/jwt';

export interface SessionUser {
  id: number;
  username: string;
  displayName: string | null;
  role: string;
}

export interface AuthRequest extends Request {
  user: SessionUser;
}

// The account is read on every request so that blocking someone, changing their
// role or resetting their password takes effect at once, not when the token expires.
export const resolveSession = async (token: string): Promise<SessionUser | null> => {
  try {
    const payload = verifyToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, username: true, displayName: true, role: true, isActive: true, tokenVersion: true },
    });
    if (!user || !user.isActive || user.tokenVersion !== (payload.tv ?? 0)) return null;
    return { id: user.id, username: user.username, displayName: user.displayName, role: user.role };
  } catch (error) {
    if (error instanceof Error && ['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(error.name)) {
      return null;
    }
    throw error;
  }
};

export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'ابتدا وارد شوید' });
    return;
  }
  resolveSession(header.slice(7))
    .then((user) => {
      if (!user) {
        res.status(401).json({ error: 'نشست شما تمام شده است. دوباره وارد شوید' });
        return;
      }
      (req as AuthRequest).user = user;
      next();
    })
    .catch(next);
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if ((req as AuthRequest).user?.role !== 'ADMIN') {
    res.status(403).json({ error: 'این بخش فقط برای ادمین است' });
    return;
  }
  next();
};
