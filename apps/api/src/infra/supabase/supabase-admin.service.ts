/**
 * The Supabase admin adapter — planner.md Slice 3, Step 3.8 (`src/infra/`),
 * first used by Step 3.5.
 *
 * ⚠️ Server-only, and the reason is not stylistic: `SUPABASE_SERVICE_ROLE_KEY`
 * bypasses row-level security completely. Anything holding it can read and write
 * every row belonging to every user. It must never reach a browser bundle, a log
 * line, or an error message.
 *
 * ⚠️ Plain `fetch`, not `@supabase/supabase-js`. Step 3.5 needs exactly two
 * calls, both of which are one HTTP request; the client library would add a
 * dependency, a second auth-state machine, and a realtime websocket stack to
 * this process in exchange for nothing. Step 3.8 revisits this when storage
 * signed URLs arrive — that is where the library starts earning its place.
 */

import { Injectable, Logger } from '@nestjs/common'

import { getEnv } from '../../config/env.config'

/** Supabase is not in the request path for these; it should not hold one open. */
const REQUEST_TIMEOUT_MS = 10_000

/** Raised when Supabase answers with something other than success. */
export class SupabaseAdminError extends Error {
  constructor(
    readonly operation: string,
    readonly status: number,
    detail: string,
  ) {
    super(`Supabase ${operation} failed with ${String(status)}: ${detail}`)
    this.name = 'SupabaseAdminError'
  }
}

@Injectable()
export class SupabaseAdminService {
  private readonly logger = new Logger(SupabaseAdminService.name)
  private readonly authBaseUrl: string
  private readonly serviceRoleKey: string
  private readonly anonKey: string

  constructor() {
    const env = getEnv()

    this.authBaseUrl = `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1`
    this.serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY
    this.anonKey = env.SUPABASE_ANON_KEY
  }

  /**
   * Revokes the caller's refresh tokens — `POST /auth/v1/logout`.
   *
   * ⚠️ `scope=global`, so *every* session for this user ends, not just the tab
   * that asked. That is the behaviour a "log out" button has to have when the
   * reason for pressing it is "I think someone else has my account".
   *
   * ⚠️ Takes the user's own access token, not the service-role key. This is the
   * one admin-ish operation Supabase deliberately scopes to the token holder,
   * and passing the service-role key here would revoke nothing.
   *
   * The already-issued access token stays valid until it expires (up to an hour
   * — Step 3.1 sets that). Revoking the refresh token is what makes the session
   * end; it cannot be renewed.
   */
  async signOut(accessToken: string): Promise<void> {
    await this.call('sign-out', `${this.authBaseUrl}/logout?scope=global`, {
      method: 'POST',
      headers: {
        apikey: this.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    })
  }

  /**
   * Removes the auth identity — `DELETE /auth/v1/admin/users/:id`.
   *
   * Used by account deletion. Our own `User` row is *soft*-deleted and keeps its
   * id; this is what makes "cannot log back in" true rather than aspirational,
   * because the credentials themselves stop existing.
   *
   * Idempotent by design: a user Supabase has already forgotten is a success,
   * not an error, so a retried deletion does not fail.
   */
  async deleteAuthUser(userId: string): Promise<void> {
    const response = await this.call(
      'delete-auth-user',
      `${this.authBaseUrl}/admin/users/${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: this.serviceRoleKey,
          Authorization: `Bearer ${this.serviceRoleKey}`,
        },
      },
      [404],
    )

    if (response.status === 404) {
      this.logger.warn(`Supabase had no auth user ${userId} to delete — treating as already gone`)
    }
  }

  private async call(
    operation: string,
    url: string,
    init: RequestInit,
    alsoAcceptable: readonly number[] = [],
  ): Promise<Response> {
    let response: Response

    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    } catch (cause) {
      throw new SupabaseAdminError(
        operation,
        0,
        cause instanceof Error ? cause.message : String(cause),
      )
    }

    if (response.ok || alsoAcceptable.includes(response.status)) return response

    /* ⚠️ Read the body for the log and nothing else. Supabase's error text can
       quote the request, and the request carried a token. */
    const detail = await response.text().catch(() => '<unreadable body>')
    throw new SupabaseAdminError(operation, response.status, detail.slice(0, 200))
  }
}
