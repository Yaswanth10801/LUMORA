/**
 * `@AccessToken()` — planner.md Slice 3, Step 3.5.
 *
 * ⚠️ Exists for exactly one handler: `POST /auth/logout`, which has to present
 * the caller's own token back to Supabase to revoke the session. Nothing else
 * should ever ask for this, and a decorator makes each use greppable in a way
 * that `request.accessToken` scattered through controllers would not be.
 *
 * ⚠️ Never log, store, or return the value.
 */

import { createParamDecorator, InternalServerErrorException } from '@nestjs/common'

import type { AuthenticatedRequest } from '../authenticated-request'
import type { ExecutionContext } from '@nestjs/common'

export const AccessToken = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()

    if (request.accessToken === undefined) {
      /* Same reasoning as `@CurrentUser()`: the guard sets this, so its absence
         is our bug, not the caller's. */
      throw new InternalServerErrorException(
        '@AccessToken() was used on a route that SupabaseAuthGuard did not protect',
      )
    }

    return request.accessToken
  },
)
