import { Request, Response } from 'express';
import { registerUser, loginUser } from '../services/auth.service';

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password, displayName, inviteCode } = req.body;

    if (!username || !password || !inviteCode) {
      res.status(400).json({ error: 'نام کاربری، رمز عبور و کد دعوت الزامی است' });
      return;
    }

    if (username.length < 3 || username.length > 30) {
      res.status(400).json({ error: 'نام کاربری باید بین ۳ تا ۳۰ کاراکتر باشد' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد' });
      return;
    }

    // فقط حروف انگلیسی، عدد، آندرلاین و نقطه
    if (!/^[a-zA-Z0-9_.]+$/.test(username)) {
      res.status(400).json({ error: 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه و آندرلاین باشد' });
      return;
    }

    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const result = await registerUser({ username, password, displayName, inviteCode }, ip);

    res.status(201).json({ message: 'ثبت‌نام موفق', ...result });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطا در ثبت‌نام';
    res.status(400).json({ error: msg });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: 'نام کاربری و رمز عبور الزامی است' });
      return;
    }

    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const result = await loginUser({ username, password }, ip);

    res.status(200).json({ message: 'ورود موفق', ...result });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطا در ورود';
    res.status(401).json({ error: msg });
  }
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = (req as { user?: { userId: number; username: string; role: string } }).user;
    if (!user) {
      res.status(401).json({ error: 'احراز هویت نشده' });
      return;
    }
    res.json({ userId: user.userId, username: user.username, role: user.role });
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};
