import { Router } from 'express';
import {
  demoLogin,
  demoReset,
  login,
  logout,
  me,
  signup,
} from '../controllers/authController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';
import { createRateLimiter } from '../middleware/rateLimiter.ts';

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
  message: 'Too many authentication attempts. Please wait a minute.',
});

const demoLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
  message: 'Too many demo login requests. Please wait a minute.',
});

router.post('/signup', authLimiter, signup);
router.post('/login', authLimiter, login);
router.post('/demo-login', demoLimiter, demoLogin);
router.post('/demo-reset', authMiddleware, demoReset);
router.post('/logout', authMiddleware, logout);
router.get('/me', authMiddleware, me);

export default router;
