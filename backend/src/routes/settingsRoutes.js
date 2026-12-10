import { Router } from 'express';
import { createSettingsController } from '../controllers/settingsController.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

export function registerSettingsAndProfileRoutes(apiRouter, repo) {
  const controller = createSettingsController(repo);
  const settingsRouter = Router();

  settingsRouter.get('/', asyncHandler(controller.getSettings));
  settingsRouter.put('/', asyncHandler(controller.updateSettings));

  apiRouter.use('/settings', settingsRouter);
  apiRouter.put('/profile', asyncHandler(controller.updateProfile));
  apiRouter.put('/profile/password', asyncHandler(controller.updatePassword));
  apiRouter.put('/store/channels', asyncHandler(controller.updateChannels));
}
