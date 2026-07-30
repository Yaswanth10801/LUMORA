import { ApiClient } from '@lumora/sdk'

import { clearPersistedSession } from './authStorage'
import { env } from './env'
import { supabase } from './supabase'

/**
 * The app's single API client (`planner.md` Step 2.5).
 *
 * The token getter reads from Supabase's in-memory session, so the SDK never
 * needs to know where the session lives — and the JWT never gets copied into
 * app state where it could leak into a store, a log, or a devtools snapshot.
 */
export const api = new ApiClient({
  baseUrl: env.apiUrl,

  getAccessToken: async () => {
    if (supabase === null) return null
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  },

  refreshAccessToken: async () => {
    if (supabase === null) return null
    const { data, error } = await supabase.auth.refreshSession()
    if (error !== null) return null
    return data.session?.access_token ?? null
  },

  onSessionExpired: () => {
    clearPersistedSession()
    void supabase?.auth.signOut()
  },
})
