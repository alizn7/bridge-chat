import { Router } from 'express';
import * as c from '../controllers/admin.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';
import { handle } from '../utils/http';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/stats', handle(c.stats));
router.get('/services', handle(c.services));
router.get('/logs', handle(c.logs));

router.get('/users', handle(c.users));
router.get('/users/:id', handle(c.user));
router.patch('/users/:id/toggle-active', handle(c.toggleActive));
router.patch('/users/:id/role', handle(c.changeRole));
router.patch('/users/:id/reset-password', handle(c.resetPassword));
router.delete('/users/:id', handle(c.deleteUser));

router.get('/invites', handle(c.listInvites));
router.post('/invites', handle(c.createInvite));
router.patch('/invites/:id/toggle', handle(c.toggleInvite));
router.delete('/invites/:id', handle(c.deleteInvite));

export default router;
