import { Router } from 'express';
import * as c from '../controllers/chat.controller';
import { authenticate } from '../middleware/auth.middleware';
import { handle } from '../utils/http';

const router = Router();

router.use(authenticate);

router.get('/conversations', handle(c.listConversations));
router.post('/conversations/direct/:userId', handle(c.startDirect));
router.get('/conversations/:id', handle(c.getConversation));
router.get('/conversations/:id/messages', handle(c.listMessages));

export default router;
