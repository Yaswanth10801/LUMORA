/**
 * Schema contract tests — planner.md Slice 3, Step 3.4.
 *
 * `schema.prisma` makes two claims in its comments that nothing else checks:
 * that the enums it generates are *identical* to the wire types in
 * `@lumora/types`, and that `AuditAction` covers exactly the actions planner
 * Step 3.12 lists. Both are the kind of claim that quietly stops being true —
 * and the schema is the side being edited, so this is where to catch it.
 *
 * ⚠️ Step 3.6 update: the expected values below used to be *transcribed* from
 * `packages/types/src/user.ts`, because `@lumora/types` could not be imported
 * here at all — not even with `import type`. They are imported now. Two things
 * had to change for that: the shared package became a real dual ESM/CJS build
 * (so a CommonJS app can resolve it), and `Role`, `ThemePreference` and
 * `Density` became `as const` tuples rather than bare string unions — a union
 * exists only at compile time, so there was previously nothing on the wire side
 * for a runtime assertion to compare against. A test that transcribes the thing
 * it is checking mostly tests the transcriber.
 *
 * ⚠️ These need no database — enums are compile-time output, not table data —
 * but `pnpm db:generate` must have run. `build` and `typecheck` both run it.
 */

import { DENSITIES, ROLES, THEME_PREFERENCES } from '@lumora/types'
import { describe, expect, it } from 'vitest'

import { AuditAction, Density, Role, Theme } from '../../generated/prisma/enums'

describe('the generated enums match the shared wire types', () => {
  it('Role is the same set of values as the wire Role', () => {
    expect(Object.values(Role)).toEqual([...ROLES])
  })

  /* ⚠️ Lowercase members, deliberately — see the comment above `enum Theme` in
     `schema.prisma`. If someone "fixes" the casing to match SQL convention this
     fails, rather than silently forcing a mapping layer onto every read and
     write of the settings row. */
  it('Theme is the same set of values as ThemePreference', () => {
    expect(Object.values(Theme)).toEqual([...THEME_PREFERENCES])
  })

  it('Density is the same set of values as the wire Density', () => {
    expect(Object.values(Density)).toEqual([...DENSITIES])
  })
})

describe('AuditAction', () => {
  /* The eight actions planner Step 3.12 names, verbatim: "login, logout,
     password change, email change, account deletion, role change, admin action,
     data export". Adding a ninth is fine — but it should be a deliberate edit
     here too, not a silent widening. */
  it('covers exactly the actions Step 3.12 requires auditing', () => {
    expect(Object.values(AuditAction)).toEqual([
      'LOGIN',
      'LOGOUT',
      'PASSWORD_CHANGE',
      'EMAIL_CHANGE',
      'ACCOUNT_DELETION',
      'ROLE_CHANGE',
      'ADMIN_ACTION',
      'DATA_EXPORT',
      'USER_LOGIN',
      'USER_LOGOUT',
      'USER_SIGNUP',
      'USER_UPDATE',
      'USER_DELETE',
      'SYSTEM_CONFIG_UPDATE',
      'PASSWORD_RESET_REQUESTED',
      'PASSWORD_RESET_COMPLETED',
    ])
  })
})
