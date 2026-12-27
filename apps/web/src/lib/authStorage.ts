/**
 * Session storage for Supabase Auth that keeps the access JWT out of any
 * persistent store (`planner.md` Step 2.4, token storage rule).
 *
 * How it works:
 *  - the **full session**, including the access JWT, lives in a module-level
 *    Map — memory only, gone the moment the tab closes
 *  - only the **refresh token** (an opaque string, not a JWT) is persisted, in
 *    a `SameSite=Strict` cookie
 *  - on reload we hand Supabase a session stub with an empty access token and
 *    `expires_at: 0`, so its recovery path immediately exchanges the refresh
 *    token for a fresh access token
 *  - PKCE code verifiers must survive the round trip to Google, so non-session
 *    keys go to `sessionStorage` (short-lived, and never a JWT)
 *
 * ⚠️ A browser cannot set an `httpOnly` cookie — only a server can. Slice 3
 * moves refresh handling behind the NestJS API, which can. Until then this is
 * the strongest available option: the access JWT is never persisted at all.
 */

const REFRESH_COOKIE = 'lumora-refresh'
const REFRESH_COOKIE_MAX_AGE_S = 60 * 60 * 24 * 30
const STORAGE_OWNER_KEY = 'lumora_storage_owner'

const UNSCOPED_USER_KEYS = [
  'lumora_active_roadmap_id',
  'lumora_custom_roadmaps',
  'lumora_dashboard_cache',
  'lumora_tutor_sessions',
  'lumora_tutor_active_session_id',
]

const UNSCOPED_USER_PREFIXES = ['lumora_workspace_', 'lumora_notes_']

function localStore(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/**
 * Clears browser caches that are not keyed by user id so one account can never
 * see another account's cached roadmaps, dashboard, tutor chats, notes, or
 * workspace data on the same device.
 */
export function clearUnscopedUserData(): void {
  const store = localStore()
  if (store === null) return

  for (const key of UNSCOPED_USER_KEYS) {
    store.removeItem(key)
  }

  const keysToRemove: string[] = []
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (key !== null && UNSCOPED_USER_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      keysToRemove.push(key)
    }
  }
  for (const key of keysToRemove) {
    store.removeItem(key)
  }
}

/**
 * Tracks which user owns the current browser's unscoped caches and wipes them
 * immediately whenever a different account signs in or the session ends.
 */
export function syncStorageOwner(userId: string | null): void {
  const store = localStore()
  if (store === null) return

  if (userId === null) {
    clearUnscopedUserData()
    store.removeItem(STORAGE_OWNER_KEY)
    return
  }

  const previousOwner = store.getItem(STORAGE_OWNER_KEY)
  if (previousOwner !== userId) {
    clearUnscopedUserData()
    store.setItem(STORAGE_OWNER_KEY, userId)
  }
}

const memory = new Map<string, string>()

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  for (const part of document.cookie.split('; ')) {
    const separator = part.indexOf('=')
    if (separator === -1) continue
    if (part.slice(0, separator) === name) return decodeURIComponent(part.slice(separator + 1))
  }
  return null
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${String(REFRESH_COOKIE_MAX_AGE_S)}; SameSite=Strict${secure}`
}

function clearCookie(name: string): void {
  if (typeof document === 'undefined') return
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Strict`
}

/** Best-effort sessionStorage — absent in SSR and blocked in some privacy modes. */
function scratch(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

interface StoredSession {
  refresh_token?: unknown
}

function refreshTokenOf(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as StoredSession
    return typeof parsed.refresh_token === 'string' && parsed.refresh_token !== ''
      ? parsed.refresh_token
      : null
  } catch {
    return null
  }
}

/** An intentionally expired session carrying only the refresh token. */
function stubSession(refreshToken: string): string {
  return JSON.stringify({
    access_token: '',
    refresh_token: refreshToken,
    expires_at: 0,
    expires_in: 0,
    token_type: 'bearer',
  })
}

export interface SplitStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export function createSplitSessionStorage(sessionKey: string): SplitStorage {
  const isSessionKey = (key: string) => key === sessionKey

  return {
    getItem(key) {
      const held = memory.get(key)
      if (held !== undefined) return held
      if (!isSessionKey(key)) return scratch()?.getItem(key) ?? null

      const refreshToken = readCookie(REFRESH_COOKIE)
      return refreshToken === null ? null : stubSession(refreshToken)
    },

    setItem(key, value) {
      memory.set(key, value)
      if (!isSessionKey(key)) {
        scratch()?.setItem(key, value)
        return
      }

      const refreshToken = refreshTokenOf(value)
      if (refreshToken === null) clearCookie(REFRESH_COOKIE)
      else writeCookie(REFRESH_COOKIE, refreshToken)
    },

    removeItem(key) {
      memory.delete(key)
      if (isSessionKey(key)) clearCookie(REFRESH_COOKIE)
      else scratch()?.removeItem(key)
    },
  }
}

/** Wipes every trace of the session. Used on sign-out and on account deletion. */
export function clearPersistedSession(): void {
  memory.clear()
  clearCookie(REFRESH_COOKIE)
  clearUnscopedUserData()
  localStore()?.removeItem(STORAGE_OWNER_KEY)
}
