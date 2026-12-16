import dotenv from 'dotenv';

dotenv.config();

export function getEnvConfig() {
  const port = Number.parseInt(process.env.PORT || '3000', 10);
  const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
  const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const supabaseStorageBucket = (process.env.SUPABASE_STORAGE_BUCKET || 'product-images').trim();
  const requestedMode = (process.env.STORAGE_MODE || 'auto').trim().toLowerCase();

  let storageMode = 'memory';
  if (requestedMode === 'supabase') {
    if (!supabaseUrl || !supabaseServiceRoleKey) {
      throw new Error(
        'STORAGE_MODE=supabase membutuhkan SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.',
      );
    }
    storageMode = 'supabase';
  } else if (requestedMode === 'auto' && supabaseUrl && supabaseServiceRoleKey) {
    storageMode = 'supabase';
  }

  const aiTimeoutMs = Number.parseInt(process.env.AI_TIMEOUT_MS || '12000', 10);
  const smtpPort = Number.parseInt(process.env.SMTP_PORT || '465', 10);
  const smtpSecureRaw = (process.env.SMTP_SECURE || '').trim().toLowerCase();
  const smtpSecure = smtpSecureRaw ? smtpSecureRaw === 'true' : (Number.isNaN(smtpPort) ? 465 : smtpPort) === 465;

  return {
    port: Number.isNaN(port) ? 3000 : port,
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigins,
    storageMode,
    supabaseUrl,
    supabaseServiceRoleKey,
    supabaseStorageBucket,
    jwtSecret: (process.env.JWT_SECRET || 'royalstore-dev-jwt-secret-a26-cs149').trim(),
    adminDefaultUsername: (process.env.ADMIN_DEFAULT_USERNAME || 'egi_royalthrift').trim(),
    adminDefaultEmail: (process.env.ADMIN_DEFAULT_EMAIL || 'egi@royalstore.id').trim(),
    adminDefaultPassword: process.env.ADMIN_DEFAULT_PASSWORD || 'royalstore123',
    smtpHost: (process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
    smtpPort: Number.isNaN(smtpPort) ? 465 : smtpPort,
    smtpSecure,
    smtpUser: (process.env.SMTP_USER || '').trim(),
    smtpPass: (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim(),
    smtpFrom: (process.env.SMTP_FROM || '').trim(),
    aiServiceUrl: (process.env.AI_SERVICE_URL || 'http://localhost:8000').trim().replace(/\/+$/, ''),
    aiSyncApiKey: (process.env.AI_SYNC_API_KEY || '').trim(),
    aiTimeoutMs: Number.isNaN(aiTimeoutMs) ? 12000 : aiTimeoutMs,
  };
}
