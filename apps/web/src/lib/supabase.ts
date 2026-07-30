// Upstream declares `AuthClient` as `const AuthClient: typeof GoTrueClient`, so
// the constructor and the instance type come from two different names.
import { AuthClient, type GoTrueClient } from '@supabase/auth-js'

import { createSplitSessionStorage } from './authStorage'
import { env, isAuthConfigured } from './env'

const STORAGE_KEY = 'lumora-auth'

/**
 * Builds the auth client the way `createClient` would.
 *
 * `new URL` replaces the last path segment unless the base ends in a slash, so
 * the trailing slash is load-bearing for self-hosted URLs that carry a path.
 */
function createAuthClient(url: string, anonKey: string): GoTrueClient {
  const base = url.endsWith('/') ? url : `${url}/`

  return new AuthClient({
    url: new URL('auth/v1', base).href,
    headers: { Authorization: `Bearer ${anonKey}`, apikey: anonKey },
    storageKey: STORAGE_KEY,
    storage: createSplitSessionStorage(STORAGE_KEY),
    persistSession: true,
    autoRefreshToken: true,
    // Handles the `?code=` hand-back on /auth/callback.
    detectSessionInUrl: true,
    flowType: 'pkce',
  })
}

/** The `client.auth.*` shape every call site already speaks. */
export interface LumoraSupabase {
  auth: GoTrueClient
}

/**
 * The Supabase browser client — auth only.
 *
 * ⚠️ The browser never queries business tables directly (`planner.md` Part 2:
 * "the browser must not access business data directly"). Data goes through
 * `@lumora/sdk` → the NestJS API. This client exists for sign-in, sign-out,
 * and session refresh, nothing else.
 *
 * That permanent rule is why this builds `AuthClient` directly instead of
 * calling `createClient`: the umbrella package eagerly constructs Postgrest,
 * Realtime, Storage and Functions clients, dragging ~235 kB of source we are
 * forbidden from ever calling into the entry chunk — which lands on the
 * landing page, before anyone has signed in. Nothing is lost in the swap;
 * upstream's `SupabaseAuthClient` is `class extends AuthClient {}`.
 *
 * `null` when `.env` has no Supabase credentials yet — callers must handle it.
 */
export const supabase: LumoraSupabase | null = isAuthConfigured
  ? { auth: createAuthClient(env.supabaseUrl ?? '', env.supabaseAnonKey ?? '') }
  : null

/** Throws only where a caller genuinely cannot proceed without auth. */
export function requireSupabase(): LumoraSupabase {
  if (supabase === null) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env',
    )
  }
  return supabase
}

export const authRedirectTo = (path: string): string => `${window.location.origin}${path}`
