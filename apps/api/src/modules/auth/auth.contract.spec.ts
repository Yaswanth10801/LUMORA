/**
 * Auth contract tests — planner.md Slice 3, Step 3.5.
 *
 * Two jobs. The first half checks what `PATCH /auth/me` accepts and refuses. The
 * second half is the promise `auth.contract.ts` makes in its header: those
 * interfaces are *transcribed* from `packages/types/src/user.ts`, and a
 * transcription with nothing watching it drifts. Since the package cannot be
 * imported here yet (Step 3.6), it is read off disk as text instead — ugly, but
 * it fails loudly the day someone adds a field on one side only, which is
 * exactly the day it needs to.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { UpdateProfileDto, updateProfileSchema } from './auth.contract'

import type {
  MeResponse,
  PublicNotificationSettings,
  PublicUser,
  PublicUserSettings,
} from './auth.contract'

const valid = { name: 'Ada Lovelace', bio: 'Building things.', timezone: 'Europe/London' }

describe('updateProfileSchema', () => {
  it('accepts a filled-in profile', () => {
    expect(updateProfileSchema.parse(valid)).toEqual(valid)
  })

  /* ⚠️ The reason the service can pass its parsed body onward without an
     allowlist of its own. Zod strips what it was not asked about, so `role`
     never reaches the object the service reads from. */
  it('strips fields that are not part of the contract', () => {
    const parsed = updateProfileSchema.parse({ ...valid, role: 'ADMIN', id: 'someone-else' })

    expect(parsed).toEqual(valid)
    expect(parsed).not.toHaveProperty('role')
  })

  describe('name', () => {
    it('trims surrounding whitespace', () => {
      expect(updateProfileSchema.parse({ ...valid, name: '  Ada  ' }).name).toBe('Ada')
    })

    it.each([
      ['empty', ''],
      ['nothing but whitespace', '   '],
    ])('refuses a name that is %s', (_case, name) => {
      expect(updateProfileSchema.safeParse({ ...valid, name }).success).toBe(false)
    })

    it('refuses a name longer than 80 characters', () => {
      expect(updateProfileSchema.safeParse({ ...valid, name: 'a'.repeat(81) }).success).toBe(false)
      expect(updateProfileSchema.safeParse({ ...valid, name: 'a'.repeat(80) }).success).toBe(true)
    })

    it('requires a name at all', () => {
      expect(updateProfileSchema.safeParse({ timezone: 'UTC' }).success).toBe(false)
    })
  })

  describe('bio', () => {
    it('is optional', () => {
      expect(updateProfileSchema.safeParse({ name: 'Ada', timezone: 'UTC' }).success).toBe(true)
    })

    it('accepts an empty string, which the service reads as "cleared"', () => {
      expect(updateProfileSchema.parse({ ...valid, bio: '' }).bio).toBe('')
    })

    it('refuses a bio longer than 500 characters', () => {
      expect(updateProfileSchema.safeParse({ ...valid, bio: 'a'.repeat(501) }).success).toBe(false)
      expect(updateProfileSchema.safeParse({ ...valid, bio: 'a'.repeat(500) }).success).toBe(true)
    })
  })

  describe('timezone', () => {
    it.each(['UTC', 'Europe/London', 'America/New_York', 'Asia/Kolkata'])(
      'accepts %s',
      (timezone) => {
        expect(updateProfileSchema.safeParse({ ...valid, timezone }).success).toBe(true)
      },
    )

    /* ⚠️ `Mars/Olympus_Mons` is the harmless case. The one that matters is a
       plausible-looking name like `Europe/Londn`, which stores fine and then
       throws inside every date the user ever sees — including in the reminder
       job, where nobody is watching. */
    it.each(['Mars/Olympus_Mons', 'Europe/Londn', 'GMT+5', ''])('refuses %s', (timezone) => {
      expect(updateProfileSchema.safeParse({ ...valid, timezone }).success).toBe(false)
    })

    it('explains what a time zone should look like', () => {
      const result = updateProfileSchema.safeParse({ ...valid, timezone: 'nonsense' })

      expect(result.success).toBe(false)
      expect(result.error?.issues[0]?.message).toContain('Europe/London')
    })
  })
})

describe('UpdateProfileDto', () => {
  /* The global `ZodValidationPipe` finds the schema through this static property
     and validates nothing at all without it — silently, since an unrecognised
     metatype is simply passed through. */
  it('carries the schema where the validation pipe looks for it', () => {
    expect(UpdateProfileDto.zodSchema).toBe(updateProfileSchema)
  })
})

/* ── Transcription drift ──────────────────────────────────────────────────── */

const TYPES_SOURCE = join(__dirname, '../../../../../packages/types/src/user.ts')

/** Field names of an `export interface` in the shared types, read as text. */
function fieldsOf(interfaceName: string): string[] {
  const source = readFileSync(TYPES_SOURCE, 'utf8')
  const body = new RegExp(String.raw`export interface ${interfaceName} \{([^}]*)\}`, 'u').exec(
    source,
  )?.[1]

  if (body === undefined) {
    throw new Error(
      `\`${interfaceName}\` is no longer in packages/types/src/user.ts — the transcription in auth.contract.ts is stale.`,
    )
  }

  return [...body.matchAll(/^\s*(\w+)\??:/gmu)].map(([, name]) => name!).sort()
}

/* Sample values, not casts: with `strict` on, a missing or misspelled key is a
   compile error, so these objects are the runtime proof of a compile-time shape. */
const publicUser: PublicUser = {
  id: 'u',
  email: 'a@b.c',
  name: null,
  bio: null,
  avatarUrl: null,
  role: 'LEARNER',
  onboardedAt: null,
  timezone: 'UTC',
  createdAt: '2026-01-01T00:00:00.000Z',
}

const notifications: PublicNotificationSettings = {
  emailDigest: true,
  studyReminders: true,
  streakAlerts: true,
  productUpdates: false,
}

const settings: PublicUserSettings = {
  theme: 'system',
  density: 'comfortable',
  reducedMotion: false,
  notifications,
}

const me: MeResponse = { user: publicUser, settings }

describe('the transcribed wire shapes still match @lumora/types', () => {
  /* ⚠️ `bio` is the one deliberate difference, and the whole reason this test
     spells the difference out instead of asserting equality: shared `User` has
     no `bio`, so the browser can write a field it cannot read back. Step 3.6
     adds it there and this expectation becomes a plain equality. */
  it('PublicUser is `User` plus the missing `bio`', () => {
    expect(Object.keys(publicUser).sort()).toEqual([...fieldsOf('User'), 'bio'].sort())
  })

  it('PublicUserSettings matches UserSettings', () => {
    expect(Object.keys(settings).sort()).toEqual(fieldsOf('UserSettings'))
  })

  it('PublicNotificationSettings matches NotificationSettings', () => {
    expect(Object.keys(notifications).sort()).toEqual(fieldsOf('NotificationSettings'))
  })

  it('updateProfileSchema matches UpdateProfileInput', () => {
    expect(Object.keys(updateProfileSchema.shape).sort()).toEqual(fieldsOf('UpdateProfileInput'))
  })

  /* `MeResponse` has no counterpart to compare against — it exists only here,
     which is the second gap Step 3.6 closes. Asserting its shape at least keeps
     the response envelope from changing by accident in the meantime. */
  it('MeResponse is a user and their settings, and nothing else', () => {
    expect(Object.keys(me).sort()).toEqual(['settings', 'user'])
  })
})
