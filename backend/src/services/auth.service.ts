import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { config } from '../config';
import { signToken } from '../utils/jwt';
import { logAction } from '../utils/logger';

const prisma = new PrismaClient();

export interface RegisterDto {
  username: string;
  password: string;
  displayName?: string;
  inviteCode: string;
}

export interface LoginDto {
  username: string;
  password: string;
}

export const registerUser = async (dto: RegisterDto, ip: string) => {
  // چک کد دعوت
  const invite = await prisma.inviteCode.findUnique({
    where: { code: dto.inviteCode, isActive: true },
  });

  if (!invite) {
    throw new Error('کد دعوت نامعتبر است');
  }

  if (invite.usedCount >= invite.maxUses) {
    throw new Error('کد دعوت به حداکثر استفاده رسیده');
  }

  // چک username تکراری
  const existingUser = await prisma.user.findUnique({
    where: { username: dto.username },
  });

  if (existingUser) {
    throw new Error('این نام کاربری قبلاً ثبت شده');
  }

  // هش پسورد
  const passwordHash = await bcrypt.hash(dto.password, config.bcryptRounds);

  // ساخت کاربر و آپدیت invite در یک transaction
  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        username: dto.username.toLowerCase().trim(),
        displayName: dto.displayName?.trim() || null,
        passwordHash,
      },
    });

    await tx.inviteCode.update({
      where: { id: invite.id },
      data: { usedCount: { increment: 1 } },
    });

    return newUser;
  });

  await logAction('REGISTER', ip, user.id, { username: user.username, inviteCode: dto.inviteCode });

  const token = signToken({ userId: user.id, username: user.username, role: user.role });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    },
  };
};

export const loginUser = async (dto: LoginDto, ip: string) => {
  const user = await prisma.user.findUnique({
    where: { username: dto.username.toLowerCase().trim() },
  });

  if (!user) {
    await logAction('LOGIN_FAILED', ip, undefined, { username: dto.username });
    throw new Error('نام کاربری یا رمز عبور اشتباه است');
  }

  if (!user.isActive) {
    throw new Error('حساب کاربری غیرفعال است');
  }

  const isValid = await bcrypt.compare(dto.password, user.passwordHash);
  if (!isValid) {
    await logAction('LOGIN_FAILED', ip, user.id, { username: dto.username });
    throw new Error('نام کاربری یا رمز عبور اشتباه است');
  }

  await logAction('LOGIN', ip, user.id);

  const token = signToken({ userId: user.id, username: user.username, role: user.role });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    },
  };
};
