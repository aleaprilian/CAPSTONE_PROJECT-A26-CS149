import cors from 'cors';
import express, { Router } from 'express';
import { createHealthController } from './controllers/healthController.js';
import { asyncHandler, errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { createAiRouter } from './routes/aiRoutes.js';
import { createAnalyticsRouter } from './routes/analyticsRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createCategoryRouter } from './routes/categoryRoutes.js';
import { createDocsRouter } from './routes/docsRoutes.js';
import { createMutationRouter } from './routes/mutationRoutes.js';
import { createNotificationRouter } from './routes/notificationRoutes.js';
import { createProductRouter } from './routes/productRoutes.js';
import { createRestockRouter } from './routes/restockRoutes.js';
import { registerSettingsAndProfileRoutes } from './routes/settingsRoutes.js';
import { createAiBridgeService } from './services/aiBridgeService.js';
import { createEmailService } from './services/emailService.js';

/**
 * Membangun instance Express dengan repositori & jembatan AI terinjeksi agar mudah diuji.
 */
export function createApp(
  repo,
  {
    corsOrigins = ['http://localhost:5173'],
    jwtSecret = 'royalstore-dev-jwt-secret-a26-cs149',
    nodeEnv = process.env.NODE_ENV || 'development',
    emailService = null,
    smtpConfig = null,
    aiBridge = null,
    aiServiceUrl = '',
    aiSyncApiKey = '',
    aiTimeoutMs = 12000,
    restockRefreshCooldownMs = 0,
  } = {},
) {
  const app = express();
  const bridge =
    aiBridge ||
    createAiBridgeService({
      aiServiceUrl,
      aiSyncApiKey,
      timeoutMs: aiTimeoutMs,
    });
  const mailer =
    emailService ||
    createEmailService({
      ...(smtpConfig || {}),
      nodeEnv,
    });

  const healthController = createHealthController(repo);
  const apiRouter = Router();
  const mutationRouter = createMutationRouter(repo, bridge);

  app.use(
    cors({
      origin: corsOrigins.includes('*') ? true : corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));

  apiRouter.get('/health', asyncHandler(healthController.getHealth));
  apiRouter.use(createDocsRouter());
  apiRouter.use('/auth', createAuthRouter(repo, { jwtSecret, emailService: mailer, nodeEnv }));
  registerSettingsAndProfileRoutes(apiRouter, repo);
  apiRouter.use('/categories', createCategoryRouter(repo));
  apiRouter.use('/products', createProductRouter(repo, bridge));
  apiRouter.use('/mutations', mutationRouter);
  apiRouter.use('/transactions', mutationRouter);
  apiRouter.use('/notifications', createNotificationRouter(repo));
  apiRouter.use('/analytics', createAnalyticsRouter(repo));
  apiRouter.use('/restock', createRestockRouter(repo, bridge, { refreshCooldownMs: restockRefreshCooldownMs }));
  apiRouter.use('/ai', createAiRouter(repo, bridge, { jwtSecret }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'royalstore-backend',
      message: 'RoyalStore REST API aktif. Lihat dokumentasi Swagger di /api/docs atau status di /api/v1/health.',
      endpoints: {
        health: '/api/v1/health',
        docs: '/api/docs',
        openapi: '/api/v1/openapi.json',
      },
    });
  });

  app.use('/api', apiRouter);
  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
