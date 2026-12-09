import { Router } from 'express';
import { createSuggestion, getMySuggestions } from '../controllers/suggestionController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';

const router = Router();

router.use(authMiddleware);
router.post('/', createSuggestion);
router.get('/', getMySuggestions);

export default router;
