import { Router } from 'express';
import {
  clearSavedPlaces,
  getSavedPlaces,
  removeSavedPlace,
  savePlace,
} from '../controllers/savedPlaceController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';

const router = Router();

router.use(authMiddleware);
router.get('/', getSavedPlaces);
router.post('/', savePlace);
router.delete('/:place_id', removeSavedPlace);
router.delete('/', clearSavedPlaces);

export default router;
