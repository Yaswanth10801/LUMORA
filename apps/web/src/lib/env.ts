/**
 * Browser environment contract (`.env.example`, `planner.md` Part 3.4).
 *
 * ⚠️ Only `VITE_`-prefixed values exist here, and only non-secret ones.
 * Anything in this file ships to every visitor — see `AI_FOLLOWER.md` §8.
 */

const read = (value: string | undefined): string | null => {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

export const env = {
  // In development, empty string uses same-origin Vite proxy (/api -> :3001) to eliminate CORS and cross-origin browser blocking (e.g. Brave Shields)
  apiUrl: import.meta.env.DEV ? '' : (read(import.meta.env.VITE_API_URL) ?? ''),
  supabaseUrl: read(import.meta.env.VITE_SUPABASE_URL),
  /** The anon/publishable key. Public by design — it is not a secret. */
  supabaseAnonKey: read(import.meta.env.VITE_SUPABASE_ANON_KEY),
} as const

/**
 * False when `.env` has no Supabase values yet (blocker B-001). The app still
 * runs — auth screens explain what is missing instead of throwing.
 */
export const isAuthConfigured = env.supabaseUrl !== null && env.supabaseAnonKey !== null
