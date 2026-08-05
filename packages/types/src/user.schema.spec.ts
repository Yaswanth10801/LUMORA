/**
 * Schema tests — planner.md Slice 3, Step 3.6.
 *
 * These lived in `apps/api/src/modules/auth/auth.contract.spec.ts` while the
 * schema lived in the API. They moved with it, which is the point: the browser
 * and the API now run *these* rules, so this is the one place they are checked.
 */

import { describe, expect, it } from 'vitest'

import { updateProfileSchema } from './user.schema.js'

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

    /* ⚠️ Acceptance test #8's exact input, checked at the schema level so the
       end-to-end test in `apps/api/test/validation.e2e-spec.ts` is proving the
       HTTP plumbing rather than re-proving the rule. */
    it('refuses a name that is a number, and says which field', () => {
      const result = updateProfileSchema.safeParse({ ...valid, name: 12345 })

      expect(result.success).toBe(false)
      expect(result.error?.issues[0]?.path).toEqual(['name'])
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
