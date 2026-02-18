import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import {
  searchUsers,
  updateSearchVisibility,
} from '../services/user.service';
import {
  getOrCreateDirectConversation,
  createGroupConversation,
  joinGroupByInviteLink,
  getUserConversations,
  getConversationMessages,
} from '../services/message.service';
import { PrismaClient } from '@prisma/client';
import { logAction } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

// ===== USER =====
export const searchUsersController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const query = req.query.query as string;
    const userId = req.user!.userId;
    const ip = req.ip || 'unknown';

    const users = await searchUsers(query, userId, ip);
    res.json({ users });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطا در جستجو';
    res.status(400).json({ error: msg });
  }
};

export const updateVisibilityController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { allowSearch } = req.body;
    const userId = req.user!.userId;
    const result = await updateSearchVisibility(userId, Boolean(allowSearch));
    res.json(result);
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};

// ===== CONVERSATION =====
export const startDirectChat = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const targetId = parseInt(req.params.userId);
    const myId = req.user!.userId;
    const ip = req.ip || 'unknown';

    if (isNaN(targetId) || targetId === myId) {
      res.status(400).json({ error: 'شناسه کاربر نامعتبر است' });
      return;
    }

    const conversation = await getOrCreateDirectConversation(myId, targetId, ip);
    res.json({ conversation });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطا در شروع چت';
    res.status(400).json({ error: msg });
  }
};

export const createGroup = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, memberIds } = req.body;
    const creatorId = req.user!.userId;
    const ip = req.ip || 'unknown';

    if (!name || name.trim().length < 2) {
      res.status(400).json({ error: 'نام گروه حداقل ۲ کاراکتر باشد' });
      return;
    }

    const conversation = await createGroupConversation(
      creatorId,
      name,
      Array.isArray(memberIds) ? memberIds : [],
      ip
    );

    res.status(201).json({ conversation });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطا در ساخت گروه';
    res.status(400).json({ error: msg });
  }
};

export const joinGroup = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { inviteLink } = req.params;
    const userId = req.user!.userId;
    const ip = req.ip || 'unknown';

    const conversation = await joinGroupByInviteLink(inviteLink, userId, ip);
    res.json({ conversation });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطا در پیوستن به گروه';
    res.status(400).json({ error: msg });
  }
};

export const getConversations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const conversations = await getUserConversations(userId);
    res.json({ conversations });
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};

export const getMessages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const conversationId = parseInt(req.params.conversationId);
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;

    const messages = await getConversationMessages(conversationId, userId, page);
    res.json({ messages });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطا در دریافت پیام‌ها';
    res.status(400).json({ error: msg });
  }
};

// ===== INVITE CODE (Admin) =====
export const createInviteCode = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const ip = req.ip || 'unknown';
    const { maxUses = 5 } = req.body;

    const code = uuidv4().split('-')[0].toUpperCase(); // مثل: A1B2C3D4

    const invite = await prisma.inviteCode.create({
      data: {
        code,
        maxUses: Number(maxUses),
        createdBy: userId,
      },
    });

    await logAction('INVITE_CREATED', ip, userId, { code, maxUses });

    res.status(201).json({ invite });
  } catch {
    res.status(500).json({ error: 'خطا در ساخت کد دعوت' });
  }
};

export const getInviteCodes = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const role = req.user!.role;

    const where = role === 'ADMIN' ? {} : { createdBy: userId };

    const invites = await prisma.inviteCode.findMany({
      where,
      include: { creator: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ invites });
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};
