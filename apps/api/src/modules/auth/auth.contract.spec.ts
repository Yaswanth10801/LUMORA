/**
 * Auth contract tests — planner.md Slice 3, Steps 3.5–3.6.
 *
 * ⚠️ Most of what used to be in this file is gone, and its absence is the
 * result. It held the `updateProfileSchema` tests (now
 * `packages/types/src/user.schema.spec.ts`, next to the schema, which the
 * browser runs too) and a block of drift detection that read
 * `packages/types/src/user.ts` off disk with a regex, because the shared package
 * could not be imported here and the wire shapes had to be transcribed. They are
 * imported now, so there is nothing left to drift.
 *
 * What remains is the seam that imports cannot cover: the DTO class.
 */

import { updateProfileSchema } from '@lumora/types'
import { describe, expect, it } from 'vitest'

import { UpdateProfileDto } from './auth.contract'

import type { UpdateProfileInput } from './auth.contract'

describe('UpdateProfileDto', () => {
  /* The global `ZodValidationPipe` finds the schema through this static property
     and validates nothing at all without it — silently, since an unrecognised
     metatype is simply passed through. */
  it('carries the shared schema where the validation pipe looks for it', () => {
    expect(UpdateProfileDto.zodSchema).toBe(updateProfileSchema)
  })

  /* ⚠️ Belt and braces on the import itself. If `@lumora/types` ever resolves to
     something hollow — a stale `dist/`, a botched `exports` map — the pipe would
     let every body through unvalidated, and a `toBe` against an equally hollow
     import would still pass. This is the assertion that would not. */
  it('resolves a schema with the three fields it is supposed to have', () => {
    expect(Object.keys(UpdateProfileDto.zodSchema.shape).sort()).toEqual([
      'bio',
      'name',
      'timezone',
    ])
  })

  /**
   * ⚠️ A compile-time test with a runtime body: the assertion is the assignment,
   * not the `expect`. The DTO's fields are `declare`d, so they emit nothing and
   * cannot be enumerated at runtime — but a controller parameter typed as this
   * DTO is what the handler passes to the service, so a field missing from the
   * class is a field the service silently never sees. Checking both directions
   * catches a `declare` line added without a schema key, and a schema key added
   * without a `declare` line.
   */
  it('declares exactly the fields the schema parses', () => {
    const parsed: UpdateProfileInput = { name: 'Ada', bio: 'Building things.', timezone: 'UTC' }

    const asDto: UpdateProfileDto = parsed
    const backAgain: UpdateProfileInput = asDto

    expect(backAgain).toEqual(parsed)
  })
})
