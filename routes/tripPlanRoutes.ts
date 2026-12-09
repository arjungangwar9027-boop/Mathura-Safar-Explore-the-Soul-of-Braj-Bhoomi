import { Router } from 'express';
import {
  createTripPlan,
  deleteTripPlan,
  getTripPlanById,
  listTripPlans,
  updateTripPlan,
} from '../controllers/tripPlanController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';

const router = Router();

router.use(authMiddleware);
router.get('/', listTripPlans);
router.get('/:id', getTripPlanById);
router.post('/', createTripPlan);
router.put('/:id', updateTripPlan);
router.delete('/:id', deleteTripPlan);

export default router;
