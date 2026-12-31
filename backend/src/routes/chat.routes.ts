import { Router } from 'express';
import * as c from '../controllers/chat.controller';
import { authenticate } from '../middleware/auth.middleware';
import { searchLimiter, uploadLimiter } from '../middleware/limits';
import { receiveFile } from '../middleware/upload.middleware';
import { handle } from '../utils/http';

const router = Router();

router.use(authenticate);

router.get('/users/search', searchLimiter, handle(c.findUsers));
router.patch('/users/me', handle(c.patchMe));

router.get('/conversations', handle(c.listConversations));
router.post('/conversations/direct/:userId', handle(c.startDirect));
router.post('/conversations/group', handle(c.createGroup));
router.get('/conversations/invite/:link', handle(c.previewInvite));
router.post('/conversations/join/:link', handle(c.joinGroup));
router.get('/conversations/:id', handle(c.getConversation));
router.patch('/conversations/:id', handle(c.patchGroup));
router.put('/conversations/:id/mute', handle(c.muteConversation));
router.put('/conversations/:id/pin', handle(c.pinMessage));
router.post('/conversations/:id/invite', handle(c.rotateInvite));
router.delete('/conversations/:id/members/:userId', handle(c.removeMember));
router.get('/conversations/:id/messages', handle(c.listMessages));
router.get('/conversations/:id/media', handle(c.listMedia));

router.get('/messages/search', searchLimiter, handle(c.searchMessages));
router.patch('/messages/:id', handle(c.patchMessage));
router.delete('/messages/:id', handle(c.deleteMessage));
router.put('/messages/:id/reactions', handle(c.reactToMessage));

router.post('/uploads', uploadLimiter, receiveFile, handle(c.uploadFile));

router.get('/invites/mine', handle(c.myInvite));
router.post('/invites/mine', handle(c.createMyInvite));

export default router;
