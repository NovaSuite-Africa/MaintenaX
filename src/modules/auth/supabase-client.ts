import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

export type SupabaseConfigIssue =
  | 'missing'
  | 'invalid_url'
  | 'service_role_rejected'
  | null;

interface PublicSupabaseConfig {
  url: string;
  anonKey: string;
}

let cachedClient: SupabaseClient | null = null;
let runtimeConfig: PublicSupabaseConfig | null = null;
let lastConfigIssue: SupabaseConfigIssue = null;
let bootstrapPromise: Promise<boolean> | null = null;

function isLikelyServiceRoleKey(rawKey: string): boolean {
  const key = rawKey.trim();
  if (!key) return false;
  if (key.startsWith('sb_secret_')) return true;

  const parts = key.split('.');
  if (parts.length !== 3) return false;

  try {
    const padded = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(parts[1].length / 4) * 4, '=');
    const decoded =
      typeof atob === 'function'
        ? atob(padded)
        : typeof Buffer !== 'undefined'
          ? Buffer.from(padded, 'base64').toString('utf8')
          : '';
    if (!decoded) return false;
    const payload = JSON.parse(decoded) as { role?: unknown };
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

function validateConfig(
  rawUrl: string | undefined,
  rawAnonKey: string | undefined,
): { config: PublicSupabaseConfig | null; issue: SupabaseConfigIssue } {
  const url = rawUrl?.trim() ?? '';
  const anonKey = rawAnonKey?.trim() ?? '';

  if (!url || !anonKey) {
    return { config: null, issue: 'missing' };
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { config: null, issue: 'invalid_url' };
    }
  } catch {
    return { config: null, issue: 'invalid_url' };
  }

  if (isLikelyServiceRoleKey(anonKey)) {
    return { config: null, issue: 'service_role_rejected' };
  }

  return { config: { url, anonKey }, issue: null };
}

function readBuildTimeSupabaseEnv(): {
  config: PublicSupabaseConfig | null;
  issue: SupabaseConfigIssue;
} {
  const metaEnv = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env;

  const url = metaEnv?.VITE_SUPABASE_URL;
  const anonKey =
    metaEnv?.VITE_SUPABASE_ANON_KEY || metaEnv?.VITE_SUPABASE_PUBLISHABLE_KEY;

  return validateConfig(url, anonKey);
}

function readSupabaseEnv(): PublicSupabaseConfig | null {
  const buildCheck = readBuildTimeSupabaseEnv();
  if (buildCheck.config) {
    lastConfigIssue = null;
    return buildCheck.config;
  }

  if (runtimeConfig) {
    lastConfigIssue = null;
    return runtimeConfig;
  }

  // Keep more specific error reason (e.g. service_role_rejected / invalid_url)
  if (buildCheck.issue && buildCheck.issue !== 'missing') {
    lastConfigIssue = buildCheck.issue;
  } else if (!lastConfigIssue) {
    lastConfigIssue = 'missing';
  }

  return null;
}

/**
 * Loads public Supabase URL + anon/publishable key at startup:
 * 1) Uses Vite build-time env vars directly (Vercel / local .env).
 * 2) Falls back to GET /api/public-config served by server.ts (Google AI Studio
 *    runtime Secrets / Cloud Run) without ever exposing service_role keys.
 */
export async function bootstrapSupabaseConfig(): Promise<boolean> {
  const buildCheck = readBuildTimeSupabaseEnv();
  if (buildCheck.config) {
    runtimeConfig = buildCheck.config;
    lastConfigIssue = null;
    return true;
  }

  if (buildCheck.issue === 'service_role_rejected') {
    lastConfigIssue = 'service_role_rejected';
    return false;
  }

  if (runtimeConfig) {
    lastConfigIssue = null;
    return true;
  }

  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    lastConfigIssue = buildCheck.issue ?? 'missing';
    return false;
  }

  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch('/api/public-config', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) {
        lastConfigIssue = buildCheck.issue ?? 'missing';
        return false;
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        lastConfigIssue = buildCheck.issue ?? 'missing';
        return false;
      }

      const payload = (await response.json()) as {
        configured?: boolean;
        reason?: SupabaseConfigIssue;
        supabaseUrl?: string;
        supabaseAnonKey?: string;
      };

      if (!payload.configured) {
        lastConfigIssue = payload.reason ?? 'missing';
        return false;
      }

      const check = validateConfig(payload.supabaseUrl, payload.supabaseAnonKey);
      if (!check.config) {
        lastConfigIssue = check.issue ?? 'missing';
        return false;
      }

      runtimeConfig = check.config;
      lastConfigIssue = null;
      cachedClient = null;
      return true;
    } catch {
      lastConfigIssue = buildCheck.issue ?? 'missing';
      return false;
    } finally {
      window.clearTimeout(timeoutId);
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

export function getSupabaseConfigIssue(): SupabaseConfigIssue {
  readSupabaseEnv();
  return lastConfigIssue;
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
    if (lastConfigIssue === 'service_role_rejected') {
      throw new SupabaseConfigError(
        'Sécurité : une clé privilégiée (service_role / sb_secret) a été refusée dans le navigateur. Utilisez exclusivement la clé publique anon/publishable dans VITE_SUPABASE_ANON_KEY.',
      );
    }
    if (lastConfigIssue === 'invalid_url') {
      throw new SupabaseConfigError(
        'URL Supabase invalide : vérifiez que VITE_SUPABASE_URL commence par https://.',
      );
    }
    throw new SupabaseConfigError(
      'Configuration Supabase manquante : définissez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans vos variables d’environnement.',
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
