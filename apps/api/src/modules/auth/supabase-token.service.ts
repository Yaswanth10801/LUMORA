/**
 * JWT verification — planner.md Slice 3, Step 3.5.
 *
 * One job: turn the string in an `Authorization` header into a set of claims we
 * are willing to believe, or throw. It knows nothing about the database, so it
 * is trivially testable and there is exactly one place to change when Supabase
 * moves a project to asymmetric signing keys.
 *
 * ⚠️ Four checks matter here and all four are explicit below, because each has
 * been a real CVE in some other project:
 *   1. the algorithm is strictly allowlisted to `ES256` (Supabase's asymmetric
 *      JWKS signing keys) or `HS256` (legacy symmetric secret), and each
 *      algorithm is verified *exclusively* with its own key material — `alg: none`
 *      and asymmetric→HS256 confusion are both rejected;
 *   2. the issuer is pinned, so a token minted by a different Supabase project
 *      (including someone else's free-tier project) is not accepted here;
 *   3. the audience is pinned to `authenticated`, which rejects the anon key —
 *      itself a valid JWT signed with the same secret, with `aud: anon`;
 *   4. expiry is enforced. `jose` does this by default; the assertion is that we
 *      never pass an option that turns it off.
 */

import { Injectable } from '@nestjs/common'
import { createRemoteJWKSet, decodeProtectedHeader, errors as joseErrors, jwtVerify } from 'jose'
import { z } from 'zod'

import { getEnv } from '../../config/env.config'

/** Legacy symmetric signing algorithm used with `SUPABASE_JWT_SECRET`. */
const HS256_ALGORITHM = 'HS256'

/** Asymmetric signing algorithm used by Supabase JWKS signing keys. */
const ES256_ALGORITHM = 'ES256'

/** Supabase issues logged-in users this audience; the anon key gets `anon`. */
const AUDIENCE = 'authenticated'

/**
 * A few seconds of slack for clock drift between this host and Supabase's.
 * ⚠️ Small on purpose — this is also the window in which a just-expired token
 * still works, so it buys nothing to make it generous.
 */
const CLOCK_TOLERANCE_SECONDS = 5

/* Supabase puts whatever the identity provider returned into `user_metadata`,
   so the useful fields are present under several names depending on whether the
   user signed up with email or Google. Everything here is optional: the only
   claim we genuinely require is `sub`. */
const claimsSchema = z.object({
  sub: z.uuid('the token subject is not a user id'),
  email: z.email().optional(),
  user_metadata: z
    .object({
      full_name: z.string().optional(),
      name: z.string().optional(),
      avatar_url: z.string().optional(),
      picture: z.string().optional(),
    })
    .loose()
    .optional(),
})

/** The token, reduced to the fields the rest of the API has any use for. */
export interface SupabaseIdentity {
  /** The Supabase auth user id. Our `User.id` is the same value. */
  id: string
  email: string | null
  name: string | null
  avatarUrl: string | null
}

/** Thrown for every rejection, with a reason meant for the log, not the caller. */
export class InvalidTokenError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'InvalidTokenError'
  }
}

@Injectable()
export class SupabaseTokenService {
  private readonly secret: Uint8Array
  private readonly issuer: string
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>

  constructor() {
    const env = getEnv()

    this.secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET)

    /* `SUPABASE_URL` is validated as a URL but may carry a trailing slash, which
       would make this `…//auth/v1` and fail every token with a mismatched
       issuer — an hour of debugging for one character. */
    this.issuer = `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1`
    this.jwks = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`))
  }

  /** @throws InvalidTokenError for any token we will not act on. */
  async verify(token: string): Promise<SupabaseIdentity> {
    let alg: string | undefined
    try {
      ;({ alg } = decodeProtectedHeader(token))
    } catch (cause) {
      throw new InvalidTokenError(
        `the token failed verification: ${cause instanceof Error ? cause.message : String(cause)}`,
      )
    }

    if (alg !== ES256_ALGORITHM && alg !== HS256_ALGORITHM) {
      throw new InvalidTokenError(
        `the token failed verification: "alg" (Algorithm) Header Parameter value not allowed`,
      )
    }

    let payload: unknown
    try {
      if (alg === ES256_ALGORITHM) {
        ;({ payload } = await jwtVerify(token, this.jwks, {
          algorithms: [ES256_ALGORITHM],
          issuer: this.issuer,
          audience: AUDIENCE,
          clockTolerance: CLOCK_TOLERANCE_SECONDS,
        }))
      } else {
        ;({ payload } = await jwtVerify(token, this.secret, {
          algorithms: [HS256_ALGORITHM],
          issuer: this.issuer,
          audience: AUDIENCE,
          clockTolerance: CLOCK_TOLERANCE_SECONDS,
        }))
      }
    } catch (cause) {
      /* Separated only so the log distinguishes "your hour is up, refresh" from
         "this signature is wrong, someone is poking at us". The caller is told
         the same thing either way. */
      throw new InvalidTokenError(
        cause instanceof joseErrors.JWTExpired
          ? 'the token has expired'
          : `the token failed verification: ${cause instanceof Error ? cause.message : String(cause)}`,
      )
    }

    const claims = claimsSchema.safeParse(payload)
    if (!claims.success) {
      throw new InvalidTokenError(
        `the token verified but its claims are unusable: ${claims.error.issues.map((issue) => issue.message).join('; ')}`,
      )
    }

    const { sub, email, user_metadata: metadata } = claims.data

    return {
      id: sub,
      email: email ?? null,
      /* `full_name` is what Supabase's own email signup writes; `name` is what
         most OAuth providers return. Neither is guaranteed. */
      name: firstNonEmpty(metadata?.full_name, metadata?.name),
      avatarUrl: firstNonEmpty(metadata?.avatar_url, metadata?.picture),
    }
  }
}

/** Treats `''` as absent — an empty display name is not a display name. */
function firstNonEmpty(...values: readonly (string | undefined)[]): string | null {
  for (const value of values) {
    const trimmed = value?.trim()
    if (trimmed !== undefined && trimmed !== '') return trimmed
  }
  return null
}
