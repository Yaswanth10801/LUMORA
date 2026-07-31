/**
 * What "the logged-in user" means to the rest of the API — planner.md Slice 3,
 * Step 3.5.
 *
 * `SupabaseAuthGuard` is the only thing that writes `request.user`; everything
 * else reads it, almost always through `@CurrentUser()`. The contract lives here
 * rather than in the auth module so that `src/common/` — which the auth module
 * imports from, not the other way round — has no dependency pointing back at a
 * feature module.
 *
 * ⚠️ Deliberately *not* a global `declare module 'express'` augmentation. That
 * would make `request.user` appear on every Express request in the codebase,
 * typed as present, including the many places where no guard has run and it is
 * `undefined`. Narrowing at the two or three places that genuinely need the raw
 * request is the smaller cost.
 */

import type { UserModel } from '../generated/prisma/models'
import type { Request } from 'express'

/**
 * The full local `User` row, as loaded by the guard.
 *
 * ⚠️ This is the database row, not the wire shape — it carries `deletedAt` and
 * `bio`, and it must never be returned from a controller as-is. `AuthService`
 * maps it to the public shape that `@lumora/types` describes.
 */
export type AuthenticatedUser = UserModel

/** An Express request that has passed `SupabaseAuthGuard`. */
export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser
  /**
   * The raw bearer token, kept only because `POST /auth/logout` has to present
   * it back to Supabase to revoke the session — that is the one operation the
   * service-role key cannot perform on a user's behalf.
   *
   * ⚠️ Read it in exactly that one place. It is a live credential: never log it,
   * never put it in an error body, never store it.
   */
  accessToken?: string
}
