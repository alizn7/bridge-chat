import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware, adminMiddleware } from '../middleware/auth.middleware';
import {
  searchUsersController,
  updateVisibilityController,
  startDirectChat,
  createGroup,
  joinGroup,
  getConversations,
  getMessages,
  createInviteCode,
  getInviteCodes,
} from '../controllers/chat.controller';

const router = Router();

const searchLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 دقیقه
  max: 20,
  message: { error: 'جستجوی زیاد. کمی صبر کنید' },
});

// همه route‌ها نیاز به توکن دارند
router.use(authMiddleware);

// کاربران
router.get('/users/search', searchLimiter, searchUsersController);
router.patch('/users/visibility', updateVisibilityController);

// مکالمات
router.get('/conversations', getConversations);
router.post('/conversations/direct/:userId', startDirectChat);
router.post('/conversations/group', createGroup);
router.post('/conversations/join/:inviteLink', joinGroup);
router.get('/conversations/:conversationId/messages', getMessages);

// کد دعوت
router.post('/invites', createInviteCode);
router.get('/invites', getInviteCodes);

export default router;
