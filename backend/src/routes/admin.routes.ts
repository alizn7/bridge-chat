import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import {
  statsController,
  usersController,
  userDetailController,
  toggleActiveController,
  changeRoleController,
  resetPasswordController,
  deleteUserController,
  inviteCodesController,
  createInviteController,
  toggleInviteController,
  deleteInviteController,
  logsController,
} from '../controllers/admin.controller';

const router = Router();

// همه روت‌های ادمین نیاز به احراز هویت و نقش ADMIN دارند
router.use(authenticate, requireAdmin);

// آمار
router.get('/stats', statsController);

// کاربران
router.get('/users',                           usersController);
router.get('/users/:userId',                   userDetailController);
router.patch('/users/:userId/toggle-active',   toggleActiveController);
router.patch('/users/:userId/role',            changeRoleController);
router.patch('/users/:userId/reset-password',  resetPasswordController);
router.delete('/users/:userId',               deleteUserController);

// کدهای دعوت
router.get('/invites',              inviteCodesController);
router.post('/invites',             createInviteController);
router.patch('/invites/:inviteId/toggle', toggleInviteController);
router.delete('/invites/:inviteId', deleteInviteController);

// لاگ‌ها
router.get('/logs', logsController);

export default router;
