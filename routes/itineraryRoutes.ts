import { Router } from 'express';
import {
  cloneItinerary,
  getCircuitById,
  getItineraryById,
  listCircuits,
  listItineraries,
} from '../controllers/itineraryController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';

export const circuitRouter = Router();
circuitRouter.get('/', listCircuits);
circuitRouter.get('/:id', getCircuitById);

export const itineraryRouter = Router();
itineraryRouter.get('/', listItineraries);
itineraryRouter.get('/:id', getItineraryById);
itineraryRouter.post('/:id/clone', authMiddleware, cloneItinerary);
