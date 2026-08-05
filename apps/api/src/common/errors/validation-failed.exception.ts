/**
 * A 400 a form can act on — planner.md Slice 3, Step 3.6.
 *
 * ⚠️ Two details here are load-bearing, and both are the same kind of mismatch
 * `UnauthenticatedException` exists to prevent — a string that has to agree
 * across three packages, where disagreement is silent.
 *
 * 1. **The code is `VALIDATION_FAILED`.** `STATUS_CODES[400]` is `'Bad Request'`,
 *    so a plain `BadRequestException` would be published as `BAD_REQUEST`, which
 *    is not in the `ApiErrorCode` union in `packages/types/src/api.ts` and which
 *    no browser code switches on.
 * 2. **The field map is `fields`, not `details`.** `packages/sdk/src/client.ts`
 *    reads `payload.error.fields` and nothing else to populate `ApiError.fields`
 *    — the thing that puts a message under the right input. A map shipped under
 *    any other key is not a lesser bug than no map at all: the request still
 *    fails, the form still shows nothing, and the response *looks* correct in a
 *    log. See **D-007** in `docs/DEVIATIONS.md` — the planner's Step 3.6 text
 *    says `details`, and the SDK it has to interoperate with says `fields`.
 *
 * ⚠️ Step 3.7 folds this into the `AppError` hierarchy, which gives every error
 * an explicit code and removes the guesswork from the filter entirely. This is
 * the narrowest thing that makes Step 3.6 correct in the meantime.
 */

import { BadRequestException } from '@nestjs/common'

/** The `ApiErrorCode` the browser switches on for "your input needs fixing". */
export const VALIDATION_FAILED_CODE = 'VALIDATION_FAILED'

/**
 * ⚠️ Byte-identical to `MESSAGES.VALIDATION_FAILED` in `packages/sdk/src/error.ts`,
 * which is what a user sees when the response never arrives to carry this one.
 * The summary line is deliberately vague — the specifics belong under the inputs
 * they describe, not in a sentence at the top of the form repeating them.
 */
const DEFAULT_MESSAGE = 'Some of the details you entered need fixing.'

export class ValidationFailedException extends BadRequestException {
  constructor(
    readonly fields: Record<string, string>,
    message: string = DEFAULT_MESSAGE,
  ) {
    super({ code: VALIDATION_FAILED_CODE, message, fields })
  }
}
