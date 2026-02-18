import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import {
  getSystemStats,
  getAllUsers,
  getUserDetails,
  toggleUserActive,
  changeUserRole,
  resetUserPassword,
  deleteUser,
  getAllInviteCodes,
  toggleInviteCode,
  deleteInviteCode,
  getSystemLogs,
} from '../services/admin.service';

const ip = (req: AuthRequest) => req.ip || req.connection?.remoteAddress || 'unknown';

// ── آمار ──
export const statsController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const stats = await getSystemStats();
    res.json(stats);
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};

// ── کاربران ──
export const usersController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = req.query.search as string | undefined;
    const role = req.query.role as string | undefined;
    const isActive =
      req.query.isActive === 'true' ? true :
      req.query.isActive === 'false' ? false :
      undefined;

    const result = await getAllUsers(page, limit, search, role, isActive);
    res.json(result);
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};

export const userDetailController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: 'شناسه نامعتبر' }); return; }
    const result = await getUserDetails(userId);
    res.json(result);
  } catch (e) {
    res.status(404).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};

export const toggleActiveController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const targetId = parseInt(req.params.userId);
    const result = await toggleUserActive(targetId, req.user!.userId, ip(req));
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};

export const changeRoleController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const targetId = parseInt(req.params.userId);
    const { role } = req.body;
    if (!role) { res.status(400).json({ error: 'نقش الزامی است' }); return; }
    const result = await changeUserRole(targetId, role, req.user!.userId, ip(req));
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};

export const resetPasswordController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const targetId = parseInt(req.params.userId);
    const { newPassword } = req.body;
    if (!newPassword) { res.status(400).json({ error: 'رمز جدید الزامی است' }); return; }
    const result = await resetUserPassword(targetId, newPassword, req.user!.userId, ip(req));
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};

export const deleteUserController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const targetId = parseInt(req.params.userId);
    const result = await deleteUser(targetId, req.user!.userId, ip(req));
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};

// ── کدهای دعوت ──
export const inviteCodesController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const result = await getAllInviteCodes(page);
    res.json(result);
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};

export const toggleInviteController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const inviteId = parseInt(req.params.inviteId);
    const result = await toggleInviteCode(inviteId, req.user!.userId, ip(req));
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};

export const deleteInviteController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const inviteId = parseInt(req.params.inviteId);
    const result = await deleteInviteCode(inviteId, req.user!.userId, ip(req));
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};

// ── لاگ‌ها ──
export const logsController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const userId = req.query.userId ? parseInt(req.query.userId as string) : undefined;
    const action = req.query.action as string | undefined;
    const result = await getSystemLogs(page, 30, userId, action);
    res.json(result);
  } catch {
    res.status(500).json({ error: 'خطای سرور' });
  }
};

// ── ایجاد کد دعوت توسط ادمین ──
export const createInviteController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { maxUses = 5 } = req.body;
    const { createInviteCode } = await import('../services/admin.service');
    const result = await createInviteCode(maxUses, req.user!.userId, ip(req));
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'خطا' });
  }
};
