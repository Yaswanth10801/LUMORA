import { env } from './env'
import { supabase } from './supabase'

/**
 * Shared API base URL for all frontend services.
 * - Dev: '/api/v1' (proxied by Vite dev server to localhost:3001)
 * - Prod with Vercel rewrite: '/api/v1'
 * - Prod with explicit VITE_API_URL: `${VITE_API_URL}/api/v1` (normalized)
 */
const rawBase = env.apiUrl.replace(/\/+$/, '')
export const API_BASE =
  rawBase.length === 0 ? '/api/v1' : rawBase.endsWith('/api/v1') ? rawBase : `${rawBase}/api/v1`

/**
 * Builds JSON request headers including the active Supabase Bearer JWT when signed in.
 */
export async function getAuthHeaders(
  extra: Record<string, string> = {},
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  }
  if (supabase) {
    const { data } = await supabase.auth.getSession()
    if (data.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`
    }
  }
  return headers
}
