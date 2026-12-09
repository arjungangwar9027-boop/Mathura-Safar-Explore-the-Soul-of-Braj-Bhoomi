import { Router } from 'express';
import {
  getMeta,
  getPlaceById,
  listPlaces,
} from '../controllers/placeController.ts';

const router = Router();

router.get('/', listPlaces);
router.get('/meta', getMeta);
router.get('/:id', getPlaceById);

export default router;
