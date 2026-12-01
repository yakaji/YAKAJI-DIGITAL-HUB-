import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import supabaseFileConfig from '../../supabase-config.json';
import { resolveSupabasePublicConfig, type SupabasePublicConfig } from '../utils/supabaseConfig';

export const supabasePublicConfig: SupabasePublicConfig = resolveSupabasePublicConfig({
  envUrl: import.meta.env.VITE_SUPABASE_URL,
  envProjectId: import.meta.env.VITE_SUPABASE_PROJECT_ID,
  envPublishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  fileConfig: supabaseFileConfig,
});

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabasePublicConfig.url || !supabasePublicConfig.publishableKey) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(supabasePublicConfig.url, supabasePublicConfig.publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedClient;
}

export const supabase = getSupabaseClient();
