/**
 * Schema contract tests — planner.md Slice 3, Step 3.4.
 *
 * `schema.prisma` makes two claims in its comments that nothing else checks:
 * that the enums it generates are *identical* to the wire types in
 * `@lumora/types`, and that `AuditAction` covers exactly the actions planner
 * Step 3.12 lists. Both are the kind of claim that quietly stops being true —
 * and the schema is the side being edited, so this is where to catch it.
 *
 * ⚠️ The expected values below are transcribed from `packages/types/src/user.ts`
 * rather than imported from it, and that is a workaround, not a preference.
 * `@lumora/types` cannot be imported here at all — not even with `import type`.
 * It resolves to raw TypeScript inside a `"type": "module"` package, and this
 * app is CommonJS with `moduleResolution: Node16`, which rejects it twice over
 * (TS1541 on the import, TS2835 on the package's own extensionless relatives).
 * Step 3.6 has to fix that package before anything here can import from it; the
 * transcription is marked so it is found and deleted when that happens.
 *
 * ⚠️ These need no database — enums are compile-time output, not table data —
 * but `pnpm db:generate` must have run. `build` and `typecheck` both run it.
 */

import { describe, expect, it } from 'vitest'

import { AuditAction, Density, Role, Theme } from '../../generated/prisma/enums'

describe('the generated enums match the shared wire types', () => {
  /* `packages/types/src/user.ts`: `type Role = 'LEARNER' | 'MENTOR' | 'ADMIN'` */
  it('Role is the same set of values as the wire Role', () => {
    expect(Object.values(Role)).toEqual(['LEARNER', 'MENTOR', 'ADMIN'])
  })

  /* `packages/types/src/user.ts`:
     `type ThemePreference = 'light' | 'dark' | 'system'`
     ⚠️ Lowercase members, deliberately — see the comment above `enum Theme` in
     `schema.prisma`. If someone "fixes" the casing to match SQL convention this
     fails, rather than silently forcing a mapping layer onto every read and
     write of the settings row. */
  it('Theme is the same set of values as ThemePreference', () => {
    expect(Object.values(Theme)).toEqual(['light', 'dark', 'system'])
  })

  /* `packages/types/src/user.ts`: `type Density = 'comfortable' | 'compact'` */
  it('Density is the same set of values as the wire Density', () => {
    expect(Object.values(Density)).toEqual(['comfortable', 'compact'])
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
    ])
  })
})
