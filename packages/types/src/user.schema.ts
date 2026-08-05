/**
 * Input validation for `/auth/*` — planner.md Slice 3, Step 3.6.
 *
 * ⚠️ These schemas live here, rather than in the API, because planner Step 3.6
 * asks for one thing above all: **the frontend and backend validate
 * identically**. Two schemas that agree today are two schemas that disagree
 * after the next edit, and the disagreement is invisible — the form accepts what
 * the API rejects, or worse, the form rejects what the API would have accepted
 * and the user simply cannot proceed.
 *
 * ⚠️ Consequence worth stating plainly: this package now has runtime code and a
 * runtime dependency, and its header used to promise neither. It was never
 * strictly true — `isApiFailure()`, `ONBOARDING_STEP_COUNT` and
 * `SUGGESTED_GOALS` are all runtime values — but a Zod schema makes it
 * unambiguous. See `docs/DEVIATIONS.md` **D-006**.
 */

import { z } from 'zod'

const MAX_NAME_CHARS = 80
const MAX_BIO_CHARS = 500

/**
 * ⚠️ Validated against the runtime's own IANA database rather than a regex or a
 * hand-kept list. A `timezone` that the runtime cannot resolve would be stored
 * happily and then throw inside every date the user ever sees — including in the
 * background job that sends their study reminder, where nobody is watching.
 *
 * `Intl` is the one API this needs, and it is present in every browser this app
 * supports and in Node ≥ 14, so the check behaves the same on both sides.
 */
export const timezoneSchema = z.string().refine(
  (value) => {
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: value })
      return true
    } catch {
      return false
    }
  },
  { error: 'must be an IANA time zone name, e.g. Europe/London' },
)

export const updateProfileSchema = z.object({
  name: z
    .string({ error: 'must be text' })
    .trim()
    .min(1, 'cannot be empty')
    .max(MAX_NAME_CHARS, `cannot be longer than ${String(MAX_NAME_CHARS)} characters`),
  /* An empty bio and no bio are the same thing to a reader, so they are the same
     thing in the database — otherwise "clear my bio" needs its own endpoint. */
  bio: z
    .string({ error: 'must be text' })
    .trim()
    .max(MAX_BIO_CHARS, `cannot be longer than ${String(MAX_BIO_CHARS)} characters`)
    .optional(),
  timezone: timezoneSchema,
})

/**
 * ⚠️ Inferred, not declared. This used to be a hand-written interface sitting
 * next to a hand-written schema, which is two descriptions of one thing — and
 * `apps/api` had a test that read this file as *text* to check the two had not
 * drifted apart. Deriving the type removes the drift instead of detecting it.
 */
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
