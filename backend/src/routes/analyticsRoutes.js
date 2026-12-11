import { Router } from 'express';
import { createAnalyticsController } from '../controllers/analyticsController.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

export function createAnalyticsRouter(repo) {
  const router = Router();
  const controller = createAnalyticsController(repo);

  router.get('/summary', asyncHandler(controller.getSummary));
  router.get('/', asyncHandler(controller.getSummary));

  return router;
}
