import { Router } from 'express';
import { syncOfflineData } from '../controllers/syncController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';

const router = Router();

router.post('/', authMiddleware, syncOfflineData);

export default router;
