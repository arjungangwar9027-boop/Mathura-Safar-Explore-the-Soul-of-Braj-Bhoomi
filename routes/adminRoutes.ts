import { Router } from 'express';
import {
  approveSuggestionToPlace,
  createPlace,
  getAllSuggestions,
  getAuditLogs,
  updatePlace,
  updateSuggestionStatus,
} from '../controllers/adminController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';
import { requireAdmin } from '../middleware/roleMiddleware.ts';

const router = Router();

router.use(authMiddleware);
router.use(requireAdmin);

router.get('/suggestions', getAllSuggestions);
router.patch('/suggestions/:id/status', updateSuggestionStatus);
router.post('/suggestions/:id/approve', approveSuggestionToPlace);
router.post('/places', createPlace);
router.put('/places/:id', updatePlace);
router.get('/audit-logs', getAuditLogs);

export default router;
