/**
 * `@CurrentUser()` — planner.md Slice 3, Step 3.5.
 *
 * Gives a controller the typed logged-in user without reaching for `@Req()` and
 * casting. The guard has already run by the time a parameter decorator is
 * evaluated, so on any route that is not `@Public()` the user is always there.
 *
 * ⚠️ On a `@Public()` route the user may legitimately be absent, and this throws
 * rather than handing back `undefined` typed as present. A route that wants to
 * behave differently for signed-in visitors reads `request.user` itself; a route
 * that simply forgot it is public finds out immediately instead of dereferencing
 * `undefined` three lines later.
 */

import { createParamDecorator, InternalServerErrorException } from '@nestjs/common'

import type { AuthenticatedRequest, AuthenticatedUser } from '../authenticated-request'
import type { ExecutionContext } from '@nestjs/common'

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()

    if (request.user === undefined) {
      /* A 500, not a 401: reaching here means the guard did not run, which is a
         wiring mistake in our code — not something the caller did wrong. The
         global filter replaces this message with the generic one before it
         leaves the process, so the detail stays in the logs. */
      throw new InternalServerErrorException(
        '@CurrentUser() was used on a route that SupabaseAuthGuard did not protect — remove @Public() or read request.user directly',
      )
    }

    return request.user
  },
)
