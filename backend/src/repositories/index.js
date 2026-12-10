import { createSupabaseClient } from '../config/supabase.js';
import { createMemoryProductRepository } from './memoryProductRepository.js';
import { createSupabaseProductRepository } from './supabaseProductRepository.js';

export function createRepositoryFromEnv(config) {
  const authDefaults = {
    defaultUsername: config.adminDefaultUsername,
    defaultEmail: config.adminDefaultEmail,
    defaultPassword: config.adminDefaultPassword,
    storageBucket: config.supabaseStorageBucket,
  };

  if (config.storageMode === 'supabase') {
    const supabase = createSupabaseClient(config.supabaseUrl, config.supabaseServiceRoleKey);
    return createSupabaseProductRepository(supabase, authDefaults);
  }
  return createMemoryProductRepository(undefined, authDefaults);
}
