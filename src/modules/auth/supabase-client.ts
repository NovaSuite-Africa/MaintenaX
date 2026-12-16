import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

let cachedClient: SupabaseClient | null = null;

function readSupabaseEnv(): { url: string; anonKey: string } {
  const metaEnv = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env;

  const url =
    metaEnv?.VITE_SUPABASE_URL ??
    metaEnv?.NEXT_PUBLIC_SUPABASE_URL ??
    (typeof process !== 'undefined' ? process.env?.NEXT_PUBLIC_SUPABASE_URL : undefined);

  const anonKey =
    metaEnv?.VITE_SUPABASE_ANON_KEY ??
    metaEnv?.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    (typeof process !== 'undefined'
      ? process.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY
      : undefined);

  if (!url || !anonKey) {
    throw new SupabaseConfigError(
      'Variables Supabase manquantes (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ou NEXT_PUBLIC_SUPABASE_*).',
    );
  }

  return { url, anonKey };
}

export function getMaintenaxSupabaseClient(): SupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const { url, anonKey } = readSupabaseEnv();
  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}
