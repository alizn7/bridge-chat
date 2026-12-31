import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { changePassword, getProfile, loginUser, registerUser } from '../services/auth.service';
import { badRequest, text } from '../utils/http';

const ip = (req: Request) => req.ip || 'unknown';

const newPassword = (value: unknown): string => {
  const password = typeof value === 'string' ? value : '';
  if (password.length < 6) throw badRequest('رمز عبور باید حداقل ۶ نویسه باشد');
  // bcrypt ignores everything after byte 72, so a longer password would give false confidence.
  if (Buffer.byteLength(password) > 72) throw badRequest('رمز عبور خیلی بلند است');
  return password;
};

export const register = async (req: Request, res: Response) => {
  const username = text(req.body.username, 64);
  const inviteCode = text(req.body.inviteCode, 64);
  if (!username || !inviteCode) throw badRequest('کد دعوت و نام کاربری لازم است');
  if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
    throw badRequest('نام کاربری باید ۳ تا ۳۰ نویسه باشد: حروف انگلیسی، عدد، نقطه و خط زیر');
  }
  const password = newPassword(req.body.password);
  const displayName = text(req.body.displayName, 40);
  res.status(201).json(await registerUser({ username, password, displayName, inviteCode }, ip(req)));
};

export const login = async (req: Request, res: Response) => {
  const username = text(req.body.username, 64);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!username || !password) throw badRequest('نام کاربری و رمز عبور لازم است');
  res.json(await loginUser({ username, password }, ip(req)));
};

export const me = async (req: AuthRequest, res: Response) => {
  res.json({ user: await getProfile(req.user.id) });
};

export const password = async (req: AuthRequest, res: Response) => {
  const current = typeof req.body.current === 'string' ? req.body.current : '';
  res.json(await changePassword(req.user.id, current, newPassword(req.body.next), ip(req), text(req.body.socketId, 40) || undefined));
};
