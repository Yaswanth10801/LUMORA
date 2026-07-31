/**
 * Auth service tests — planner.md Slice 3, Step 3.5.
 *
 * ⚠️ Prisma is a double here, not a database. That is a deliberate limit: these
 * prove what the service *asks* the database to do, which is where the security
 * properties live (which columns a profile update may write, that deletion
 * clears PII rather than the row). They cannot prove the query is valid SQL —
 * that needs a live Postgres, and B-001 has to clear first.
 */

import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthService } from './auth.service'

import type { SupabaseIdentity } from './supabase-token.service'
import type { AuthenticatedUser } from '../../common/authenticated-request'
import type { PrismaService } from '../../infra/prisma/prisma.service'
import type { SupabaseAdminService } from '../../infra/supabase/supabase-admin.service'
import type { AuditActor, AuditService } from '../audit/audit.service'

const USER_ID = '33333333-3333-4333-8333-333333333333'
const ACTOR: AuditActor = { ipAddress: '203.0.113.4', userAgent: 'vitest' }

const identity: SupabaseIdentity = {
  id: USER_ID,
  email: 'learner@example.com',
  name: 'Ada',
  avatarUrl: 'https://cdn/a.png',
}

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: USER_ID,
    email: 'learner@example.com',
    name: 'Ada',
    bio: null,
    avatarUrl: null,
    role: 'LEARNER',
    onboardedAt: null,
    timezone: 'UTC',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    deletedAt: null,
    ...overrides,
  } as AuthenticatedUser
}

const settingsRow = {
  id: 's',
  userId: USER_ID,
  theme: 'system',
  density: 'comfortable',
  reducedMotion: false,
  emailDigest: true,
  studyReminders: true,
  streakAlerts: true,
  productUpdates: false,
  createdAt: new Date(),
  updatedAt: new Date(),
}

function makeService() {
  const prisma = {
    user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    userSettings: { findUnique: vi.fn().mockResolvedValue(settingsRow) },
  }
  const supabase = {
    signOut: vi.fn().mockResolvedValue(undefined),
    deleteAuthUser: vi.fn().mockResolvedValue(undefined),
  }
  const audit = { record: vi.fn().mockResolvedValue(undefined) }

  const service = new AuthService(
    prisma as unknown as PrismaService,
    supabase as unknown as SupabaseAdminService,
    audit as unknown as AuditService,
  )

  return { service, prisma, supabase, audit }
}

/**
 * Several paths below log loudly and carry on, which is the behaviour under
 * test. Left alone, those lines bury a real failure in the runner's output — so
 * the logger is captured rather than printed, and the tests that depend on a log
 * line existing assert on `logged.error` directly.
 */
const logged = { error: vi.fn(), warn: vi.fn(), log: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(Logger.prototype, 'error').mockImplementation(logged.error)
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(logged.warn)
  vi.spyOn(Logger.prototype, 'log').mockImplementation(logged.log)
})

describe('AuthService.syncFromToken', () => {
  it('returns an existing live user without writing anything', async () => {
    const { service, prisma, audit } = makeService()
    prisma.user.findUnique.mockResolvedValue(makeUser())

    await expect(service.syncFromToken(identity, ACTOR)).resolves.toEqual({
      outcome: 'ok',
      user: expect.objectContaining({ id: USER_ID }),
    })
    expect(prisma.user.create).not.toHaveBeenCalled()
    expect(prisma.user.update).not.toHaveBeenCalled()
    expect(audit.record).not.toHaveBeenCalled()
  })

  /* Slice 3 acceptance #13 / Slice 2 acceptance #13 — "cannot log back in". */
  it('reports a soft-deleted user as deleted rather than returning them', async () => {
    const { service, prisma } = makeService()
    prisma.user.findUnique.mockResolvedValue(makeUser({ deletedAt: new Date() }))

    await expect(service.syncFromToken(identity, ACTOR)).resolves.toEqual({ outcome: 'deleted' })
  })

  describe('the first authenticated request', () => {
    it('creates the row with the Supabase id and a settings row', async () => {
      const { service, prisma, audit } = makeService()
      prisma.user.findUnique.mockResolvedValue(null)
      prisma.user.create.mockResolvedValue(makeUser())

      await service.syncFromToken(identity, ACTOR)

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          /* ⚠️ The Supabase id, not a generated one. Supabase's own row-level
             security policies compare against this value. */
          id: USER_ID,
          email: 'learner@example.com',
          name: 'Ada',
          avatarUrl: 'https://cdn/a.png',
          settings: { create: {} },
        },
      })
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'LOGIN', userId: USER_ID }),
      )
    })

    it('refuses an identity with no email instead of inventing one', async () => {
      const { service, prisma } = makeService()
      prisma.user.findUnique.mockResolvedValue(null)

      await expect(
        service.syncFromToken({ ...identity, email: null }, ACTOR),
      ).rejects.toBeInstanceOf(ForbiddenException)
      expect(prisma.user.create).not.toHaveBeenCalled()
    })

    /* Two tabs finishing the login redirect at once. The loser of the insert
       race must return the winner's row, not an error the user would see. */
    it('recovers from losing an insert race', async () => {
      const { service, prisma } = makeService()
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(makeUser())
      prisma.user.create.mockRejectedValue(
        new Error('Unique constraint failed on the fields: (`id`)'),
      )

      await expect(service.syncFromToken(identity, ACTOR)).resolves.toEqual({
        outcome: 'ok',
        user: expect.objectContaining({ id: USER_ID }),
      })
    })
  })

  describe('email reconciliation', () => {
    it('copies a changed email down from the token and audits it', async () => {
      const { service, prisma, audit } = makeService()
      prisma.user.findUnique.mockResolvedValue(makeUser({ email: 'old@example.com' }))
      prisma.user.update.mockResolvedValue(makeUser())

      await service.syncFromToken(identity, ACTOR)

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { email: 'learner@example.com' },
      })
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'EMAIL_CHANGE' }))
    })

    /* ⚠️ `name` and `avatarUrl` are in the token too, and are deliberately not
        copied: the user can edit both here, and re-copying would undo that edit
        on their very next request. */
    it('leaves a locally edited name and avatar alone', async () => {
      const { service, prisma } = makeService()
      prisma.user.findUnique.mockResolvedValue(makeUser({ name: 'Renamed Here', avatarUrl: null }))

      const result = await service.syncFromToken(identity, ACTOR)

      expect(prisma.user.update).not.toHaveBeenCalled()
      expect(result).toMatchObject({ user: { name: 'Renamed Here', avatarUrl: null } })
    })

    it('keeps the stored email when the new one collides with another account', async () => {
      const { service, prisma } = makeService()
      prisma.user.findUnique.mockResolvedValue(makeUser({ email: 'old@example.com' }))
      prisma.user.update.mockRejectedValue(new Error('Unique constraint failed'))

      await expect(service.syncFromToken(identity, ACTOR)).resolves.toMatchObject({
        outcome: 'ok',
        user: { email: 'old@example.com' },
      })
    })
  })
})

describe('AuthService.getMe', () => {
  it('returns the wire shape and nothing else', async () => {
    const { service } = makeService()

    const me = await service.getMe(makeUser())

    /* ⚠️ An exact-key assertion, not `toMatchObject`. A column added to `User`
       in a later slice must not appear here by accident — this test is the thing
       that makes "private by default" true. */
    expect(Object.keys(me.user).sort()).toEqual([
      'avatarUrl',
      'bio',
      'createdAt',
      'email',
      'id',
      'name',
      'onboardedAt',
      'role',
      'timezone',
    ])
    expect(me.user).not.toHaveProperty('deletedAt')
    expect(me.user.createdAt).toBe('2026-01-01T00:00:00.000Z')
    expect(me.settings).toEqual({
      theme: 'system',
      density: 'comfortable',
      reducedMotion: false,
      notifications: {
        emailDigest: true,
        studyReminders: true,
        streakAlerts: true,
        productUpdates: false,
      },
    })
  })

  it('says so rather than inventing defaults when the settings row is gone', async () => {
    const { service, prisma } = makeService()
    prisma.userSettings.findUnique.mockResolvedValue(null)

    await expect(service.getMe(makeUser())).rejects.toBeInstanceOf(NotFoundException)
  })
})

describe('AuthService.updateProfile', () => {
  it('writes exactly the three fields the contract allows', async () => {
    const { service, prisma } = makeService()
    prisma.user.update.mockResolvedValue(makeUser({ name: 'Ada L' }))

    await service.updateProfile(makeUser(), {
      name: 'Ada L',
      bio: 'Building things.',
      timezone: 'Europe/London',
    })

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: { name: 'Ada L', bio: 'Building things.', timezone: 'Europe/London' },
    })
  })

  /* ⚠️ Privilege escalation, as a test. The service names its columns instead of
     spreading the request body; without that, a `role` in the payload would be
     written straight to the database. */
  it('ignores fields the caller was not invited to set', async () => {
    const { service, prisma } = makeService()
    prisma.user.update.mockResolvedValue(makeUser())

    await service.updateProfile(makeUser(), {
      name: 'Ada',
      timezone: 'UTC',
      role: 'ADMIN',
      deletedAt: null,
      email: 'attacker@example.com',
    } as never)

    const [[call]] = prisma.user.update.mock.calls as [[{ data: Record<string, unknown> }]]
    expect(Object.keys(call.data).sort()).toEqual(['bio', 'name', 'timezone'])
  })

  it('stores a cleared bio as null, not as an empty string', async () => {
    const { service, prisma } = makeService()
    prisma.user.update.mockResolvedValue(makeUser())

    await service.updateProfile(makeUser(), { name: 'Ada', bio: '', timezone: 'UTC' })

    const [[call]] = prisma.user.update.mock.calls as [[{ data: { bio: unknown } }]]
    expect(call.data.bio).toBeNull()
  })
})

describe('AuthService.logout', () => {
  it('audits the logout and revokes every session at Supabase', async () => {
    const { service, supabase, audit } = makeService()

    await service.logout(makeUser(), 'the.access.token', ACTOR)

    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGOUT' }))
    expect(supabase.signOut).toHaveBeenCalledWith('the.access.token')
  })

  /* The browser has already dropped its token by the time it reads the response.
     A thrown error would show "logout failed" to someone who is, visibly,
     logged out. */
  it('still succeeds when Supabase refuses', async () => {
    const { service, supabase } = makeService()
    supabase.signOut.mockRejectedValue(new Error('Supabase is down'))

    await expect(service.logout(makeUser(), 'token', ACTOR)).resolves.toBeUndefined()
    expect(logged.error).toHaveBeenCalled()
  })
})

describe('AuthService.deleteAccount', () => {
  /* Slice 3 acceptance test #14: "Row still exists but `deletedAt` is set and
     PII is cleared". */
  it('soft-deletes the row and clears every personal field on it', async () => {
    const { service, prisma, supabase, audit } = makeService()
    prisma.user.update.mockResolvedValue(makeUser({ deletedAt: new Date() }))

    await service.deleteAccount(makeUser(), ACTOR)

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ACCOUNT_DELETION', userId: USER_ID }),
    )

    const [[call]] = prisma.user.update.mock.calls as [[{ data: Record<string, unknown> }]]
    expect(call.data.deletedAt).toBeInstanceOf(Date)
    expect(call.data.name).toBeNull()
    expect(call.data.bio).toBeNull()
    expect(call.data.avatarUrl).toBeNull()
    /* Unique and unroutable — RFC 2606 reserves `.invalid`. */
    expect(call.data.email).toBe(`deleted+${USER_ID}@deleted.lumora.invalid`)
    expect(call.data.email).not.toContain('learner@example.com')

    expect(supabase.deleteAuthUser).toHaveBeenCalledWith(USER_ID)
  })

  /* ⚠️ The local purge happens first on purpose, so a Supabase outage cannot
     leave an account that still looks alive to us. The credentials linger, which
     is logged — but the guard refuses every request they could make. */
  it('completes the local deletion even when Supabase cannot be reached', async () => {
    const { service, prisma, supabase } = makeService()
    prisma.user.update.mockResolvedValue(makeUser({ deletedAt: new Date() }))
    supabase.deleteAuthUser.mockRejectedValue(new Error('Supabase is down'))

    await expect(service.deleteAccount(makeUser(), ACTOR)).resolves.toBeUndefined()
    expect(prisma.user.update).toHaveBeenCalled()
    /* The log line is the entire follow-up mechanism until Step 3.10's retry
       queue exists, so its absence is a real defect, not cosmetic. */
    expect(logged.error).toHaveBeenCalledWith(
      expect.stringContaining('delete it manually'),
      expect.anything(),
    )
  })
})
