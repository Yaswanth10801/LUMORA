/**
 * Slice 3 acceptance test #8, over real HTTP — planner.md line 1869:
 * *"Send a bad value to any endpoint (e.g. `name = 12345`) → 400 naming the
 * exact field."*
 *
 * `PATCH /api/v1/auth/me` is the only endpoint in the API that accepts a body,
 * so it is the one the acceptance test is run against.
 *
 * ⚠️ This is an HTTP test, not a unit test, and the distinction is the whole
 * point. The pipe returning the right exception and the filter formatting the
 * right envelope are each already proven in isolation — but acceptance #8 is a
 * claim about a *response*, and between those two units sit Nest's argument
 * resolution, the DTO's runtime metatype (which only `emitDecoratorMetadata`
 * produces, and which esbuild silently does not emit — see `vitest.config.ts`),
 * the global prefix, and the body parser. Every one of those has failed
 * silently in this codebase at least once. So the app is really mounted, a real
 * request is really sent, and the assertion is on the bytes that come back.
 *
 * ⚠️ What is *not* real: `AuthService`, `AuditService`, and the auth guards.
 * B-001 means there is no database and no Supabase to reach, and none of them
 * are what this test is about — a validation failure is rejected before a
 * handler runs, which is exactly what the stub below proves by never being
 * called.
 */

import { Module } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { REQUEST_ID_HEADER } from '../../common/middleware/request-id.middleware'
import { applyPlatformGlobals } from '../../platform-globals'
import { AuditService } from '../audit/audit.service'

import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'

import type { MeResponse } from './auth.contract'
import type { AuthenticatedRequest, AuthenticatedUser } from '../../common/authenticated-request'
import type { INestApplication } from '@nestjs/common'
import type { NextFunction, Response } from 'express'

const ME: MeResponse = {
  user: {
    id: 'c0ffee00-0000-4000-8000-000000000001',
    email: 'ada@lumora.test',
    name: 'Ada',
    bio: null,
    avatarUrl: null,
    role: 'LEARNER',
    onboardedAt: null,
    timezone: 'Europe/London',
    createdAt: '2026-08-01T00:00:00.000Z',
  },
  settings: {
    theme: 'system',
    density: 'comfortable',
    reducedMotion: false,
    notifications: {
      emailDigest: true,
      studyReminders: true,
      streakAlerts: true,
      productUpdates: false,
    },
  },
}

/** Called only if a request gets past validation — which is the assertion. */
const updateProfile = vi.fn(() => Promise.resolve(ME))

@Module({
  controllers: [AuthController],
  providers: [
    { provide: AuthService, useValue: { updateProfile } },
    { provide: AuditService, useValue: { actorFrom: () => ({}) } },
  ],
})
class TestAuthModule {}

let app: INestApplication
let baseUrl: string

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [TestAuthModule] }).compile()

  app = moduleRef.createNestApplication()

  /* ⚠️ The guards are not registered here (they are `APP_GUARD` providers in the
     real `AuthModule`, and they need Supabase), so `request.user` — which
     `@CurrentUser()` insists on — has to come from somewhere. This stands in for
     the guard and nothing else: no token is parsed and no route is protected. */
  app.use((request: AuthenticatedRequest, _response: Response, next: NextFunction) => {
    request.user = { id: ME.user.id } as AuthenticatedUser
    next()
  })

  /* The real wiring — the pipe and the filter under test, plus the prefix the
     URL below depends on. */
  applyPlatformGlobals(app)

  await app.listen(0)
  baseUrl = await app.getUrl()
})

afterAll(async () => {
  await app.close()
})

interface ErrorBody {
  error: {
    code: string
    message: string
    fields?: Record<string, string>
    requestId: string
  }
}

async function patchMe(body: unknown): Promise<{ status: number; body: ErrorBody; id: string }> {
  const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  return {
    status: response.status,
    body: (await response.json()) as ErrorBody,
    id: response.headers.get(REQUEST_ID_HEADER) ?? '',
  }
}

const VALID = { name: 'Ada', timezone: 'Europe/London' }

describe('acceptance #8 — a bad value returns 400 naming the exact field', () => {
  it('rejects `name = 12345` with a 400 that names `name`', async () => {
    const { status, body } = await patchMe({ ...VALID, name: 12345 })

    expect(status).toBe(400)
    expect(body.error.code).toBe('VALIDATION_FAILED')
    expect(body.error.fields).toEqual({ name: 'must be text' })
  })

  /* The handler is what talks to the database. A body that fails validation must
     never reach it — otherwise "invalid" and "rejected" are two different
     things and the 400 is cosmetic. */
  it('never reaches the handler', async () => {
    updateProfile.mockClear()

    await patchMe({ ...VALID, name: 12345 })

    expect(updateProfile).not.toHaveBeenCalled()
  })

  it('names every bad field at once, so a form can show them together', async () => {
    const { body } = await patchMe({
      name: '',
      timezone: 'Mars/Olympus_Mons',
      bio: 'x'.repeat(501),
    })

    expect(body.error.fields).toEqual({
      name: 'cannot be empty',
      bio: 'cannot be longer than 500 characters',
      timezone: 'must be an IANA time zone name, e.g. Europe/London',
    })
  })

  /* ⚠️ The response a user quotes in a bug report. The filter reads this from
     the request-id middleware, which `applyPlatformGlobals` registers first —
     if that order ever changes, this is what notices. */
  it('carries the request id, in the body and the header', async () => {
    const { body, id } = await patchMe({ name: 12345 })

    expect(id).not.toBe('')
    expect(body.error.requestId).toBe(id)
  })

  it('shows a summary message that is safe to display verbatim', async () => {
    const { body } = await patchMe({ name: 12345 })

    expect(body.error.message).toBe('Some of the details you entered need fixing.')
    expect(JSON.stringify(body)).not.toContain('ZodError')
  })

  it('lets a valid body through to the handler', async () => {
    updateProfile.mockClear()

    const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID, bio: '  Building things.  ' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ data: ME })
    /* ⚠️ Trimmed. The handler receives Zod's parsed output, not the raw body. */
    expect(updateProfile).toHaveBeenCalledWith(expect.anything(), {
      name: 'Ada',
      bio: 'Building things.',
      timezone: 'Europe/London',
    })
  })
})
