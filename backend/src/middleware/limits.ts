import { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config';
import { AuthRequest } from './auth.middleware';

const perUser = (req: Request) => `user:${(req as AuthRequest).user.id}`;
const skip = () => config.nodeEnv === 'test';
const base = { standardHeaders: true, legacyHeaders: false, skip };

export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: { error: 'تلاش‌ها زیاد شد. ۱۵ دقیقه‌ی دیگر دوباره امتحان کنید' },
});

export const searchLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  max: 40,
  keyGenerator: perUser,
  message: { error: 'جست‌وجو زیاد شد. کمی صبر کنید' },
});

export const uploadLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: perUser,
  message: { error: 'فایل‌های زیادی فرستاده‌اید. کمی صبر کنید' },
});

export const passwordLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: perUser,
  skipSuccessfulRequests: true,
  message: { error: 'تلاش‌ها زیاد شد. ۱۵ دقیقه‌ی دیگر دوباره امتحان کنید' },
});
