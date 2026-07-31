/**
 * The wire shapes for `/auth/*` — planner.md Slice 3, Step 3.5.
 *
 * ⚠️ TRANSCRIBED, NOT IMPORTED. The interfaces below are copies of
 * `packages/types/src/user.ts`. `@lumora/types` cannot be imported from
 * `apps/api` at all today — it resolves to raw TypeScript inside a
 * `"type": "module"` package and this app is CommonJS with
 * `moduleResolution: Node16`, which rejects it twice over (TS1541 on the import,
 * TS2835 on the package's own extensionless relatives). The same workaround, and
 * the same marker, as `src/infra/prisma/schema-contract.spec.ts`.
 *
 * Step 3.6 fixes that package and then deletes everything below the `PublicUser`
 * comment, replacing it with an import. `auth.contract.spec.ts` is what makes
 * that safe: it fails the moment a transcription drifts from the schema.
 *
 * ⚠️ Two gaps in `@lumora/types` that Step 3.6 has to close, found by writing
 * this file:
 *   - `User` has no `bio`, but `UpdateProfileInput` has one — so the browser can
 *     write a field it can never read back. `PublicUser` below adds it.
 *   - there is no type for what `GET /auth/me` returns. `MeResponse` is defined
 *     here and belongs in the shared package.
 */

import { z } from 'zod'

import type { Density, Role, Theme } from '../../generated/prisma/enums'

/* ── The wire shapes ──────────────────────────────────────────────────────── */

/**
 * PublicUser — `packages/types/src/user.ts` `User`, plus `bio`.
 *
 * ⚠️ Everything the API knows about a user that is *not* on this interface is
 * private by default: `deletedAt` above all. Controllers return this, never the
 * Prisma row.
 */
export interface PublicUser {
  id: string
  email: string
  name: string | null
  bio: string | null
  avatarUrl: string | null
  role: Role
  /** ISO 8601 UTC. `null` until the onboarding wizard is finished. */
  onboardedAt: string | null
  timezone: string
  createdAt: string
}

/** `packages/types/src/user.ts` — `NotificationSettings`. */
export interface PublicNotificationSettings {
  emailDigest: boolean
  studyReminders: boolean
  streakAlerts: boolean
  productUpdates: boolean
}

/** `packages/types/src/user.ts` — `UserSettings`. */
export interface PublicUserSettings {
  /* `Theme` and `Density` are the *generated* enums, which is the point: they
     are lowercase precisely so the database value and the wire value are the
     same string and no mapping layer exists to get wrong (see `schema.prisma`).
     `schema-contract.spec.ts` is what holds them to the shared types. */
  theme: Theme
  density: Density
  reducedMotion: boolean
  notifications: PublicNotificationSettings
}

/** The body of `GET /auth/me` and `PATCH /auth/me`. */
export interface MeResponse {
  user: PublicUser
  settings: PublicUserSettings
}

/* ── Input validation ─────────────────────────────────────────────────────── */

const MAX_NAME_CHARS = 80
const MAX_BIO_CHARS = 500

/**
 * ⚠️ Validated against the runtime's own IANA database rather than a regex or a
 * hand-kept list. A `timezone` that Node cannot resolve would be stored happily
 * and then throw inside every date format the user ever sees — including in the
 * background job that sends their study reminder, where nobody is watching.
 */
const timezone = z.string().refine(
  (value) => {
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: value })
      return true
    } catch {
      return false
    }
  },
  { error: 'timezone must be an IANA time zone name, e.g. Europe/London' },
)

export const updateProfileSchema = z.object({
  name: z
    .string({ error: 'name must be text' })
    .trim()
    .min(1, 'name cannot be empty')
    .max(MAX_NAME_CHARS, `name cannot be longer than ${String(MAX_NAME_CHARS)} characters`),
  /* An empty bio and no bio are the same thing to a reader, so they are the same
     thing in the database — otherwise "clear my bio" needs its own endpoint. */
  bio: z
    .string({ error: 'bio must be text' })
    .trim()
    .max(MAX_BIO_CHARS, `bio cannot be longer than ${String(MAX_BIO_CHARS)} characters`)
    .optional(),
  timezone,
})

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

/**
 * The DTO the global `ZodValidationPipe` recognises: a class carrying the schema
 * its instances are validated against (`src/common/pipes/zod-validation.pipe.ts`).
 *
 * ⚠️ It has to be a *class*, not a type alias — Nest reads the parameter's
 * metatype from `emitDecoratorMetadata`, and a type alias leaves nothing behind
 * at runtime for the pipe to find.
 */
export class UpdateProfileDto {
  static readonly zodSchema = updateProfileSchema

  /* ⚠️ `declare`, so nothing is emitted and no instance is ever constructed —
     the pipe returns Zod's plain parsed object, not an instance of this class.
     They exist so a controller parameter typed as this DTO actually describes
     the fields it will hold, which is what lets the handler pass `body` straight
     to the service with no cast. Written as indexed accesses rather than
     repeated literals so the schema stays the single source of truth. */
  declare readonly name: UpdateProfileInput['name']
  declare readonly bio: UpdateProfileInput['bio']
  declare readonly timezone: UpdateProfileInput['timezone']
}
