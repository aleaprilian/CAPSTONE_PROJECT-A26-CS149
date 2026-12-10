import { Router } from 'express';
import { createRestockController } from '../controllers/restockController.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

export function createRestockRouter(repo, aiBridge, options = {}) {
  const router = Router();
  const controller = createRestockController(repo, aiBridge, options);

  router.get('/', asyncHandler(controller.getRecommendations));
  router.post('/narrative', asyncHandler(controller.generateNarrative));

  return router;
}
