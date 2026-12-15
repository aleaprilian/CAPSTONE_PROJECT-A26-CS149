import { createApp } from './app.js';
import { getEnvConfig } from './config/env.js';
import { createRepositoryFromEnv } from './repositories/index.js';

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

app.listen(config.port, () => {
  console.log(
    `[RoyalStore Backend] berjalan di http://localhost:${config.port} (mode: ${repo.mode} | Swagger UI: http://localhost:${config.port}/api/docs)`,
  );
});
