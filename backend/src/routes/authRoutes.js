import { Router } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

export function createAuthRouter(repo, options = {}) {
  const router = Router();
  const controller = createAuthController(repo, options);

  router.post('/login', asyncHandler(controller.login));
  router.get('/me', asyncHandler(controller.me));
  router.post('/forgot-password', asyncHandler(controller.forgotPassword));
  router.post('/verify-code', asyncHandler(controller.verifyCode));
  router.post('/reset-password', asyncHandler(controller.resetPassword));

  return router;
}
