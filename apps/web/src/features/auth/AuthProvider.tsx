import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { clearPersistedSession, syncStorageOwner } from '../../lib/authStorage'
import { isAuthConfigured } from '../../lib/env'
import { authRedirectTo, supabase } from '../../lib/supabase'

import { authErrorMessage } from './authErrors'

import type { Session, User as SupabaseUser } from '@supabase/auth-js'
import type { ReactNode } from 'react'

export interface AuthUser {
  id: string
  email: string
  name: string
  avatarUrl: string | null
  emailVerified: boolean
}

export interface AuthResult {
  ok: boolean
  /** Plain-language, safe to render. Never a provider code. */
  message?: string
}

interface AuthContextValue {
  user: AuthUser | null
  /** True until the first session check settles — gate redirects on this. */
  isLoading: boolean
  isConfigured: boolean
  signUp: (email: string, password: string, name: string) => Promise<AuthResult>
  signIn: (email: string, password: string) => Promise<AuthResult>
  signInWithGoogle: (next: string) => Promise<AuthResult>
  requestPasswordReset: (email: string) => Promise<AuthResult>
  updatePassword: (password: string) => Promise<AuthResult>
  resendVerification: (email: string) => Promise<AuthResult>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function toAuthUser(supabaseUser: SupabaseUser): AuthUser {
  const metadata = supabaseUser.user_metadata as { name?: unknown; avatar_url?: unknown }
  const name = typeof metadata.name === 'string' && metadata.name !== '' ? metadata.name : null
  const avatarUrl = typeof metadata.avatar_url === 'string' ? metadata.avatar_url : null
  const email = supabaseUser.email ?? ''

  return {
    id: supabaseUser.id,
    email,
    name: name ?? (email === '' ? 'Learner' : (email.split('@')[0] ?? 'Learner')),
    avatarUrl,
    emailVerified: supabaseUser.email_confirmed_at != null,
  }
}

/**
 * Session state for the whole app (`planner.md` Step 2.4).
 *
 * The session object itself is deliberately *not* exposed — only a narrowed
 * `AuthUser`. Components that need a token go through `@lumora/sdk`.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  // Without Supabase there is nothing to wait for, so we start settled.
  const [isLoading, setIsLoading] = useState(isAuthConfigured)

  useEffect(() => {
    if (supabase === null) return

    const client = supabase
    let active = true

    const apply = (session: Session | null) => {
      if (!active) return
      const nextUser = session === null ? null : toAuthUser(session.user)
      syncStorageOwner(nextUser === null ? null : nextUser.id)
      setUser(nextUser)
      setIsLoading(false)
    }

    // Recover an existing session before the first paint of a protected route.
    void client.auth.getSession().then(({ data }) => {
      apply(data.session)
    })

    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      apply(session)
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    if (supabase === null) return { ok: false, message: authErrorMessage(null) }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name }, emailRedirectTo: authRedirectTo('/auth/callback') },
    })
    return error === null ? { ok: true } : { ok: false, message: authErrorMessage(error) }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (supabase === null) return { ok: false, message: authErrorMessage(null) }

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error === null ? { ok: true } : { ok: false, message: authErrorMessage(error) }
  }, [])

  const signInWithGoogle = useCallback(async (next: string) => {
    if (supabase === null) return { ok: false, message: authErrorMessage(null) }

    // `next` survives the round trip through Google in the redirect URL.
    const redirectTo = `${authRedirectTo('/auth/callback')}?next=${encodeURIComponent(next)}`
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    })
    return error === null ? { ok: true } : { ok: false, message: authErrorMessage(error) }
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    if (supabase === null) return { ok: false, message: authErrorMessage(null) }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: authRedirectTo('/reset-password'),
    })
    return error === null ? { ok: true } : { ok: false, message: authErrorMessage(error) }
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    if (supabase === null) return { ok: false, message: authErrorMessage(null) }

    const { error } = await supabase.auth.updateUser({ password })
    return error === null ? { ok: true } : { ok: false, message: authErrorMessage(error) }
  }, [])

  const resendVerification = useCallback(async (email: string) => {
    if (supabase === null) return { ok: false, message: authErrorMessage(null) }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: authRedirectTo('/auth/callback') },
    })
    return error === null ? { ok: true } : { ok: false, message: authErrorMessage(error) }
  }, [])

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut()
    clearPersistedSession()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isConfigured: isAuthConfigured,
      signUp,
      signIn,
      signInWithGoogle,
      requestPasswordReset,
      updatePassword,
      resendVerification,
      signOut,
    }),
    [
      user,
      isLoading,
      signUp,
      signIn,
      signInWithGoogle,
      requestPasswordReset,
      updatePassword,
      resendVerification,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context == null) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
