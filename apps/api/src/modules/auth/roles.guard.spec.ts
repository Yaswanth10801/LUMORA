/**
 * Role guard tests — planner.md Slice 3, Step 3.5.
 *
 * Same approach as the auth guard's tests: a real `Reflector` reading a real
 * `@Roles()` on a real class, so the decorator and the guard are tested as the
 * pair they are.
 */

import { ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { describe, expect, it } from 'vitest'

import { Roles } from '../../common/decorators/roles.decorator'

import { RolesGuard } from './roles.guard'

import type { AuthenticatedRequest, AuthenticatedUser } from '../../common/authenticated-request'
import type { Role } from '../../generated/prisma/enums'
import type { ExecutionContext } from '@nestjs/common'

class TestController {
  @Roles('ADMIN')
  adminOnly(): void {
    // never called — the guard runs before a handler, and only reads its metadata
  }

  @Roles('MENTOR', 'ADMIN')
  staffOnly(): void {
    // as above
  }

  anyone(): void {
    // as above
  }
}

/* ⚠️ `unbound-method` guards against calling a detached method with the wrong
   `this`. Nothing here calls them: `context.getHandler()` hands back exactly
   this kind of reference, and the reflector reads metadata off the function
   object itself. */
/* eslint-disable @typescript-eslint/unbound-method */
const route = {
  adminOnly: TestController.prototype.adminOnly,
  staffOnly: TestController.prototype.staffOnly,
  anyone: TestController.prototype.anyone,
}
/* eslint-enable @typescript-eslint/unbound-method */

function makeContext(
  handler: (...args: never[]) => unknown,
  user: AuthenticatedUser | undefined,
): ExecutionContext {
  const request = { user } as AuthenticatedRequest

  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext
}

const as = (role: Role): AuthenticatedUser => ({ id: 'u', role }) as unknown as AuthenticatedUser

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector())

  it('allows a route with no @Roles() through for any authenticated user', () => {
    expect(guard.canActivate(makeContext(route.anyone, as('LEARNER')))).toBe(true)
  })

  it('allows the named role', () => {
    expect(guard.canActivate(makeContext(route.adminOnly, as('ADMIN')))).toBe(true)
  })

  it('allows any of several named roles', () => {
    for (const role of ['MENTOR', 'ADMIN'] as const) {
      expect(guard.canActivate(makeContext(route.staffOnly, as(role)))).toBe(true)
    }
  })

  it.each(['LEARNER', 'MENTOR'] as const)('refuses a %s on an admin-only route', (role) => {
    expect(() => guard.canActivate(makeContext(route.adminOnly, as(role)))).toThrow(
      ForbiddenException,
    )
  })

  /* ⚠️ Fails closed. Reaching a `@Roles()` route with no user means `@Public()`
     and `@Roles()` were put on the same handler — a contradiction. Reading it as
     "no user, therefore no role to check, therefore allow" would turn that
     mistake into an open admin endpoint. */
  it('refuses when no user is attached at all', () => {
    expect(() => guard.canActivate(makeContext(route.adminOnly, undefined))).toThrow(
      ForbiddenException,
    )
  })
})
