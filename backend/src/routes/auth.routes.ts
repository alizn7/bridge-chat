import { Router } from 'express';
import * as c from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authLimiter, passwordLimiter } from '../middleware/limits';
import { handle } from '../utils/http';

const router = Router();

router.post('/register', authLimiter, handle(c.register));
router.post('/login', authLimiter, handle(c.login));
router.get('/me', authenticate, handle(c.me));
router.post('/password', authenticate, passwordLimiter, handle(c.password));

export default router;
