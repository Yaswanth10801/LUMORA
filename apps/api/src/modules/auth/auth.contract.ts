/**
 * The wire shapes for `/auth/*` — planner.md Slice 3, Steps 3.5–3.6.
 *
 * ⚠️ This file used to *transcribe* `packages/types/src/user.ts` — four
 * interfaces and a Zod schema copied by hand, with a test in
 * `auth.contract.spec.ts` that read the shared package off disk as text to catch
 * the copies drifting. Step 3.6 made `@lumora/types` importable from this app (a
 * real dual ESM/CJS build; see that package's `tsconfig.build.cjs.json`), so the
 * copies are gone and the schema now lives in the shared package, where the
 * browser runs the same one. Planner Step 3.6: "frontend and backend validate
 * identically".
 *
 * What is left here is the one thing that cannot move: a Nest DTO class.
 */

import { updateProfileSchema } from '@lumora/types'

import type { UpdateProfileInput } from '@lumora/types'

/* Re-exported so `/auth/*` has one import for its wire shapes, and so the
   aliases stay: `PublicUser` says out loud that this is the subset a browser is
   allowed to see, which matters in files that also handle the Prisma row. */
export type {
  MeResponse,
  User as PublicUser,
  UserSettings as PublicUserSettings,
  NotificationSettings as PublicNotificationSettings,
  UpdateProfileInput,
} from '@lumora/types'

/**
 * The DTO the global `ZodValidationPipe` recognises: a class carrying the schema
 * its instances are validated against (`src/common/pipes/zod-validation.pipe.ts`).
 *
 * ⚠️ It has to be a *class*, not a type alias — Nest reads the parameter's
 * metatype from `emitDecoratorMetadata`, and a type alias leaves nothing behind
 * at runtime for the pipe to find. This is the whole reason the schema itself
 * can live in a framework-free shared package while this cannot.
 */
export class UpdateProfileDto {
  static readonly zodSchema = updateProfileSchema

  /* ⚠️ `declare`, so nothing is emitted and no instance is ever constructed —
     the pipe returns Zod's plain parsed object, not an instance of this class.
     They exist so a controller parameter typed as this DTO actually describes
     the fields it will hold, which is what lets the handler pass `body` straight
     to the service with no cast. Written as indexed accesses rather than
     repeated literals so the schema stays the single source of truth.

     ⚠️ `bio` carries the `?` as well as the type. An indexed access copies
     `string | undefined` but *not* the optionality, so without it this class
     insists on a key the schema is happy to omit — which is a real difference
     under `exactOptionalPropertyTypes`, and was a real bug here until
     `auth.contract.spec.ts`'s two-way assignment caught it. That test is what
     keeps this hand-written list honest; the alternative, merging an interface
     into the class, is three ESLint suppressions for the same guarantee. */
  declare readonly name: UpdateProfileInput['name']
  declare readonly bio?: UpdateProfileInput['bio']
  declare readonly timezone: UpdateProfileInput['timezone']
}
