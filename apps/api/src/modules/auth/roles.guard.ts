/**
 * Role checks — planner.md Slice 3, Step 3.5.
 *
 * Registered globally after `SupabaseAuthGuard`, and order is what makes it
 * simple: by the time this runs, either the user is authenticated or the request
 * has already been refused, so this only ever answers "is this user allowed",
 * never "who is this".
 *
 * A route with no `@Roles()` is open to every authenticated user. Unlike
 * authentication, authorisation cannot be opt-out by default — "every route
 * needs a role unless it says otherwise" would mean naming a role on all of
 * them, and a decorator written that many times is a decorator written wrong
 * somewhere.
 */

import { ForbiddenException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'

import { ROLES_KEY } from '../../common/decorators/roles.decorator'

import type { AuthenticatedRequest } from '../../common/authenticated-request'
import type { Role } from '../../generated/prisma/enums'
import type { CanActivate, ExecutionContext } from '@nestjs/common'

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    /* ⚠️ `| undefined` in the type argument, not because it reads nicely but
       because Nest's signature is wrong: `getAllAndOverride<T>` is declared to
       return `T` and returns `undefined` at runtime whenever no metadata is
       found — which is the normal case for a route with no `@Roles()`. Without
       it the `undefined` check below is a type error for being "impossible". */
    const required = this.reflector.getAllAndOverride<readonly Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    if (required === undefined || required.length === 0) return true
    if (context.getType() !== 'http') return true

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>()

    /* ⚠️ Not `return true`. Reaching here with no user means `@Roles()` was put
       on a `@Public()` route — a contradiction, and one that must fail closed.
       Treating it as "no user, no role, allow" would turn a wiring mistake into
       an open admin endpoint. */
    if (user === undefined || !required.includes(user.role)) {
      throw new ForbiddenException("You don't have access to this.")
    }

    return true
  }
}
