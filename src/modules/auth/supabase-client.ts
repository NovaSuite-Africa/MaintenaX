import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

let cachedClient: SupabaseClient | null = null;

function readSupabaseEnv(): { url: string; anonKey: string } | null {
  const metaEnv = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env;

  const url =
    metaEnv?.VITE_SUPABASE_URL?.trim() ||
    metaEnv?.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    (typeof process !== 'undefined'
      ? process.env?.VITE_SUPABASE_URL?.trim() ||
        process.env?.NEXT_PUBLIC_SUPABASE_URL?.trim()
      : undefined);

  const anonKey =
    metaEnv?.VITE_SUPABASE_ANON_KEY?.trim() ||
    metaEnv?.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    (typeof process !== 'undefined'
      ? process.env?.VITE_SUPABASE_ANON_KEY?.trim() ||
        process.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
      : undefined);

  if (!url || !anonKey) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
  } catch {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseEnv() !== null;
}

export function getMaintenaxSupabaseClient(): SupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const env = readSupabaseEnv();
  if (!env) {
    throw new SupabaseConfigError(
      'Configuration Supabase manquante ou invalide : définissez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans vos variables d’environnement.',
    );
  }

  cachedClient = createClient(env.url, env.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}
