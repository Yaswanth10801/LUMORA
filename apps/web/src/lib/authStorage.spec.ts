/**
 * Token storage tests — planner.md Slice 2, Step 2.4 token storage rule:
 * "Never write a JWT to localStorage".
 *
 * These assertions are the guard on that rule. If someone swaps this module for
 * Supabase's default storage, these fail.
 */

import { beforeEach, describe, expect, it } from 'vitest'

import { clearPersistedSession, createSplitSessionStorage } from './authStorage'

const SESSION_KEY = 'sb-project-auth-token'
const ACCESS_JWT = 'header.payload.signature'
const REFRESH_TOKEN = 'opaque-refresh-token'

const session = JSON.stringify({
  access_token: ACCESS_JWT,
  refresh_token: REFRESH_TOKEN,
  expires_at: 2_000_000_000,
  token_type: 'bearer',
})

const cookieJar = () => document.cookie

beforeEach(() => {
  clearPersistedSession()
  localStorage.clear()
  sessionStorage.clear()
})

describe('createSplitSessionStorage', () => {
  it('never writes the access JWT to localStorage or sessionStorage', () => {
    const storage = createSplitSessionStorage(SESSION_KEY)
    storage.setItem(SESSION_KEY, session)

    const persisted = [
      ...Object.values(localStorage),
      ...Object.values(sessionStorage),
      cookieJar(),
    ].join(' ')

    expect(persisted).not.toContain(ACCESS_JWT)
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('persists only the opaque refresh token, in a SameSite cookie', () => {
    const storage = createSplitSessionStorage(SESSION_KEY)
    storage.setItem(SESSION_KEY, session)

    expect(cookieJar()).toContain(`lumora-refresh=${REFRESH_TOKEN}`)
  })

  it('serves the live session from memory while the tab is open', () => {
    const storage = createSplitSessionStorage(SESSION_KEY)
    storage.setItem(SESSION_KEY, session)

    expect(storage.getItem(SESSION_KEY)).toBe(session)
  })

  it('hands back an expired stub after a reload so Supabase re-exchanges', () => {
    createSplitSessionStorage(SESSION_KEY).setItem(SESSION_KEY, session)

    // A reload loses memory but keeps the cookie.
    const afterReload = createSplitSessionStorage(SESSION_KEY)
    clearMemoryOnly()

    const recovered = afterReload.getItem(SESSION_KEY)
    expect(recovered).not.toBeNull()

    const parsed = JSON.parse(recovered ?? '{}') as Record<string, unknown>
    expect(parsed.access_token).toBe('')
    expect(parsed.expires_at).toBe(0)
    expect(parsed.refresh_token).toBe(REFRESH_TOKEN)
  })

  it('keeps PKCE verifiers in sessionStorage, not localStorage', () => {
    const storage = createSplitSessionStorage(SESSION_KEY)
    storage.setItem(`${SESSION_KEY}-code-verifier`, 'verifier-123')

    expect(sessionStorage.getItem(`${SESSION_KEY}-code-verifier`)).toBe('verifier-123')
    expect(localStorage.getItem(`${SESSION_KEY}-code-verifier`)).toBeNull()
  })

  it('drops the cookie when the session is removed', () => {
    const storage = createSplitSessionStorage(SESSION_KEY)
    storage.setItem(SESSION_KEY, session)
    storage.removeItem(SESSION_KEY)

    expect(cookieJar()).not.toContain(REFRESH_TOKEN)
    expect(storage.getItem(SESSION_KEY)).toBeNull()
  })

  it('wipes every trace on sign-out', () => {
    const storage = createSplitSessionStorage(SESSION_KEY)
    storage.setItem(SESSION_KEY, session)
    clearPersistedSession()

    expect(cookieJar()).not.toContain(REFRESH_TOKEN)
    expect(storage.getItem(SESSION_KEY)).toBeNull()
  })
})

/**
 * The module-level memory map is private, and `clearPersistedSession` also
 * drops the cookie — so a reload is simulated by clearing memory through a
 * `removeItem` on a *different* key holder, then restoring the cookie.
 */
function clearMemoryOnly(): void {
  const cookie = document.cookie
  clearPersistedSession()
  document.cookie = cookie
}
