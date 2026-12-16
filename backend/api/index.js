import { createApp } from '../src/app.js';
import { getEnvConfig } from '../src/config/env.js';
import { createRepositoryFromEnv } from '../src/repositories/index.js';

const config = getEnvConfig();
const repo = createRepositoryFromEnv(config);

const app = createApp(repo, {
  corsOrigins: config.corsOrigins,
  jwtSecret: config.jwtSecret,
  nodeEnv: config.nodeEnv,
  smtpConfig: {
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
    smtpSecure: config.smtpSecure,
    smtpUser: config.smtpUser,
    smtpPass: config.smtpPass,
    smtpFrom: config.smtpFrom,
  },
  aiServiceUrl: config.aiServiceUrl,
  aiSyncApiKey: config.aiSyncApiKey,
  aiTimeoutMs: config.aiTimeoutMs,
  restockRefreshCooldownMs: 10000,
});

export default app;
