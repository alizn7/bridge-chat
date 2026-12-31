import { Router } from 'express';
import * as c from '../controllers/admin.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';
import { handle } from '../utils/http';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/invites', handle(c.listInvites));
router.post('/invites', handle(c.createInvite));
router.patch('/invites/:id/toggle', handle(c.toggleInvite));
router.delete('/invites/:id', handle(c.deleteInvite));

export default router;
