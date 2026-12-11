import { Router } from 'express';
import multer from 'multer';
import { createAiController } from '../controllers/aiController.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
});

function acceptAnySingleFile(req, _res, next) {
  if (!req.file && Array.isArray(req.files) && req.files.length > 0) {
    req.file = req.files[0];
  }
  next();
}

export function createAiRouter(repo, aiBridge, { jwtSecret = '' } = {}) {
  const router = Router();
  const controller = createAiController(repo, aiBridge, { jwtSecret });

  router.post(
    '/classify',
    upload.any(),
    acceptAnySingleFile,
    asyncHandler(controller.classifyClothing),
  );
  router.post('/chat', asyncHandler(controller.chatAssistant));

  return router;
}
