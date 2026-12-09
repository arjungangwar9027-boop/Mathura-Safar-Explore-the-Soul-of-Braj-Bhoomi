import { Router } from 'express';
import { askBrajGuide } from '../controllers/aiController.ts';
import { createRateLimiter } from '../middleware/rateLimiter.ts';

const router = Router();

const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
  message: 'Ask Braj Guide rate limit reached. Please wait a minute.',
});

router.post('/ask', aiLimiter, askBrajGuide);

export default router;
