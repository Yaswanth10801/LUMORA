/**
 * A 401 the browser can actually act on — planner.md Slice 3, Step 3.5.
 *
 * ⚠️ This exists because of a two-character mismatch with real consequences.
 * The SDK reads `error.code` straight out of the response body and retries a 401
 * exactly once — refreshing the session first — but only when that code is the
 * string `UNAUTHENTICATED` (`packages/sdk/src/client.ts`, and the `ApiErrorCode`
 * union in `packages/types/src/api.ts`). The global filter derives its code from
 * the HTTP status phrase, and `STATUS_CODES[401]` is `'Unauthorized'`, so a
 * plain `UnauthorizedException` sends `UNAUTHORIZED`. The SDK would not
 * recognise it, the silent refresh would never run, and every user would be
 * thrown back to the sign-in page the moment their hour-long token expired.
 *
 * ⚠️ Step 3.7 replaces this with the `AppError` hierarchy, which gives every
 * error an explicit code and removes the guesswork from the filter entirely.
 * This is the narrowest thing that makes Step 3.5 correct in the meantime.
 */

import { UnauthorizedException } from '@nestjs/common'

/** The `ApiErrorCode` the browser switches on for "sign in again". */
export const UNAUTHENTICATED_CODE = 'UNAUTHENTICATED'

/**
 * ⚠️ One message for every rejection reason, deliberately. "No such user",
 * "wrong signature", "expired", and "deleted account" are four different facts,
 * and telling an unauthenticated caller which one applies is how account
 * enumeration works. The specific reason goes to the log, where it belongs.
 */
const DEFAULT_MESSAGE = 'Your session has expired. Please sign in again.'

export class UnauthenticatedException extends UnauthorizedException {
  constructor(message: string = DEFAULT_MESSAGE) {
    super({ code: UNAUTHENTICATED_CODE, message })
  }
}
