import { Router } from 'express';
import { createNotificationController } from '../controllers/notificationController.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

export function createNotificationRouter(repo) {
  const router = Router();
  const controller = createNotificationController(repo);

  router.get('/', asyncHandler(controller.listNotifications));
  router.patch('/read-all', asyncHandler(controller.markAllRead));
  router.patch('/read', asyncHandler(controller.markAllRead));
  router.patch('/:productId/read', asyncHandler(controller.markRead));

  return router;
}
