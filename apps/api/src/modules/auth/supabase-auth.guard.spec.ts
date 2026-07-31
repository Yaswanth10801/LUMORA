/**
 * Auth guard tests — planner.md Slice 3, Step 3.5.
 *
 * ⚠️ The `@Public()` cases use a real `Reflector` reading real decorators on a
 * real class, not a stubbed lookup. Stubbing the reflector would test that the
 * guard calls a function; this tests that the decorator the rest of the codebase
 * will actually write does what the guard expects — which is the part that
 * breaks when a metadata key is renamed.
 *
 * Token verification itself is covered by `supabase-token.service.spec.ts`; the
 * verifier is a stub here so each test states one thing.
 */

import { Logger } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Public } from '../../common/decorators/public.decorator'
import { UnauthenticatedException } from '../../common/errors/unauthenticated.exception'

import { SupabaseAuthGuard } from './supabase-auth.guard'
import { InvalidTokenError } from './supabase-token.service'

import type { AuthService, SyncResult } from './auth.service'
import type { SupabaseIdentity } from './supabase-token.service'
import type { AuthenticatedRequest, AuthenticatedUser } from '../../common/authenticated-request'
import type { AuditService } from '../audit/audit.service'
import type { ExecutionContext } from '@nestjs/common'

const USER_ID = '22222222-2222-4222-8222-222222222222'
const TOKEN = 'a.valid.token'

const identity: SupabaseIdentity = {
  id: USER_ID,
  email: 'learner@example.com',
  name: 'Ada',
  avatarUrl: null,
}

const user = { id: USER_ID, role: 'LEARNER', deletedAt: null } as unknown as AuthenticatedUser

/** Two routes on one controller: one opted out of authentication, one not. */
class TestController {
  @Public()
  open(): void {
    // never called — the guard runs before a handler, and only reads its metadata
  }

  guarded(): void {
    // as above
  }
}

/* ⚠️ `unbound-method` guards against calling a detached method with the wrong
   `this`. Nothing here calls them: `context.getHandler()` hands back exactly
   this kind of reference, and the reflector reads metadata off the function
   object itself. */
/* eslint-disable @typescript-eslint/unbound-method */
const route = { open: TestController.prototype.open, guarded: TestController.prototype.guarded }
/* eslint-enable @typescript-eslint/unbound-method */

function makeRequest(authorization?: string): AuthenticatedRequest {
  return {
    method: 'GET',
    originalUrl: '/api/v1/test',
    ip: '203.0.113.4',
    get: (name: string) => (name.toLowerCase() === 'authorization' ? authorization : undefined),
  } as unknown as AuthenticatedRequest
}

function makeContext(
  handler: (...args: never[]) => unknown,
  request: AuthenticatedRequest,
): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext
}

interface Doubles {
  verify: ReturnType<typeof vi.fn>
  sync: ReturnType<typeof vi.fn>
}

function makeGuard(overrides: Partial<Doubles> = {}): { guard: SupabaseAuthGuard } & Doubles {
  const verify = overrides.verify ?? vi.fn().mockResolvedValue(identity)
  const sync =
    overrides.sync ?? vi.fn().mockResolvedValue({ outcome: 'ok', user } satisfies SyncResult)

  const guard = new SupabaseAuthGuard(
    new Reflector(),
    { verify } as unknown as never,
    { syncFromToken: sync } as unknown as AuthService,
    { actorFrom: () => ({ ipAddress: '203.0.113.4', userAgent: null }) } as unknown as AuditService,
  )

  return { guard, verify, sync }
}

/* Every rejection below logs a warning, which is the point of the guard's
   logging and pure noise in a test run where rejection is the expected result. */
beforeEach(() => {
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(vi.fn())
})

describe('SupabaseAuthGuard', () => {
  describe('@Public()', () => {
    it('lets a public route through without looking at the Authorization header', async () => {
      const { guard, verify } = makeGuard()
      const context = makeContext(route.open, makeRequest())

      await expect(guard.canActivate(context)).resolves.toBe(true)
      expect(verify).not.toHaveBeenCalled()
    })

    /* ⚠️ The whole design rests on this: a route that says nothing is protected.
       If this test ever passes for the wrong reason, every endpoint in every
       later slice is open. */
    it('refuses a route on the same controller that did not opt out', async () => {
      const { guard } = makeGuard()
      const context = makeContext(route.guarded, makeRequest())

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedException)
    })
  })

  describe('the Authorization header', () => {
    it.each([
      ['missing entirely', undefined],
      ['not a bearer scheme', 'Basic dXNlcjpwdw=='],
      ['lowercase `bearer`', `bearer ${TOKEN}`],
      ['a bearer prefix with nothing after it', 'Bearer '],
    ])('rejects a request whose header is %s', async (_case, header) => {
      const { guard, verify } = makeGuard()
      const context = makeContext(route.guarded, makeRequest(header))

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedException)
      expect(verify).not.toHaveBeenCalled()
    })

    it('passes the token on, without the scheme', async () => {
      const { guard, verify } = makeGuard()
      const context = makeContext(route.guarded, makeRequest(`Bearer ${TOKEN}`))

      await guard.canActivate(context)

      expect(verify).toHaveBeenCalledWith(TOKEN)
    })
  })

  describe('a verified token', () => {
    it('attaches the user and the raw token to the request', async () => {
      const { guard } = makeGuard()
      const request = makeRequest(`Bearer ${TOKEN}`)

      await expect(guard.canActivate(makeContext(route.guarded, request))).resolves.toBe(true)
      expect(request.user).toBe(user)
      expect(request.accessToken).toBe(TOKEN)
    })

    it('turns a verification failure into a 401, not a 500', async () => {
      const { guard } = makeGuard({
        verify: vi.fn().mockRejectedValue(new InvalidTokenError('the token has expired')),
      })
      const context = makeContext(route.guarded, makeRequest(`Bearer ${TOKEN}`))

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedException)
    })

    /* ⚠️ Anything that is not an `InvalidTokenError` is a fault in *our* code —
       a dead database, a bug in the sync. Swallowing it as a 401 would tell
       every user to sign in again during an outage, and hide the outage. */
    it('lets an unexpected failure escape as itself', async () => {
      const boom = new Error('the database is on fire')
      const { guard } = makeGuard({ verify: vi.fn().mockRejectedValue(boom) })
      const context = makeContext(route.guarded, makeRequest(`Bearer ${TOKEN}`))

      await expect(guard.canActivate(context)).rejects.toBe(boom)
    })
  })

  /* Slice 3 acceptance test #13, and Slice 2 acceptance test #13: after deleting
     the account, "cannot log back in". The token is still perfectly valid — the
     signature is genuine and it has not expired — so nothing but this branch
     stops it working. */
  it('refuses a genuine token belonging to a deleted account', async () => {
    const { guard } = makeGuard({
      sync: vi.fn().mockResolvedValue({ outcome: 'deleted' } satisfies SyncResult),
    })
    const request = makeRequest(`Bearer ${TOKEN}`)

    await expect(guard.canActivate(makeContext(route.guarded, request))).rejects.toBeInstanceOf(
      UnauthenticatedException,
    )
    expect(request.user).toBeUndefined()
  })

  /* ⚠️ The message is identical for every rejection above. Distinguishing
     "no such account" from "wrong signature" is how account enumeration works. */
  it('says the same thing however the request failed', async () => {
    const messages: string[] = []

    for (const { guard, context } of [
      {
        ...makeGuard(),
        context: makeContext(route.guarded, makeRequest()),
      },
      {
        ...makeGuard({ sync: vi.fn().mockResolvedValue({ outcome: 'deleted' }) }),
        context: makeContext(route.guarded, makeRequest(`Bearer ${TOKEN}`)),
      },
      {
        ...makeGuard({ verify: vi.fn().mockRejectedValue(new InvalidTokenError('expired')) }),
        context: makeContext(route.guarded, makeRequest(`Bearer ${TOKEN}`)),
      },
    ]) {
      await guard.canActivate(context).catch((error: unknown) => {
        messages.push(error instanceof Error ? error.message : String(error))
      })
    }

    expect(messages).toHaveLength(3)
    expect(new Set(messages).size).toBe(1)
  })
})
