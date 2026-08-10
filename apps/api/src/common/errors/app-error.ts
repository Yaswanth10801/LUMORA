/**
 * Every failure the API raises on purpose — planner.md Slice 3, Step 3.7.
 *
 * ⚠️ `code` is typed `ApiErrorCode`, imported from `@lumora/types`. That single
 * annotation is the entire point of this file. Before it, an error's code was
 * either derived from an HTTP status phrase — which silently produced
 * `UNAUTHORIZED` for a 401, a string no browser code switches on — or hand-typed
 * into an exception body, where a typo was a runtime mystery rather than a
 * compile error. Both mismatches actually happened (Steps 3.5 and 3.6), and both
 * were found by reading the SDK rather than by anything failing. Now the compiler
 * finds them: an unknown code is a type error here, and adding one to the union
 * fails `packages/sdk`'s exhaustive `MESSAGES` map until it has a message.
 *
 * ⚠️ Extends `Error`, not Nest's `HttpException`, per the planner. A service
 * throwing `new NotFoundError('roadmap')` should not have to import a web
 * framework to say a row is missing. `HttpExceptionFilter` recognises both, so
 * Nest's own exceptions keep working unchanged.
 */

import type { ApiErrorCode } from '@lumora/types'

export class AppError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly httpStatus: number,
    /**
     * ⚠️ Safe to show a user verbatim, and that is a constraint on every caller,
     * not a description of what this field happens to hold. It reaches the
     * browser untouched for any 4xx. No row ids, column names, file paths, SQL,
     * or third-party error text — those go in `details`, which the filter keeps
     * server-side for a 5xx and which no form reads.
     */
    readonly userMessage: string,
    readonly details?: unknown,
  ) {
    super(userMessage)
    /* Without this, every subclass reports `name === 'Error'` in logs and in
       Sentry, because `Error` sets `name` from its own prototype rather than the
       constructed one. `new.target` is the actual subclass. */
    this.name = new.target.name
  }
}

/**
 * 401 — no valid session.
 *
 * ⚠️ The planner's subclass list omits a 401, but `UNAUTHENTICATED` is in the
 * union and the SDK's silent session refresh fires on that code and no other
 * (`packages/sdk/src/client.ts`). Leaving it out would have meant every 401 in
 * the product kept coming from the interim `UnauthenticatedException` this step
 * exists to delete.
 *
 * ⚠️ One message for every rejection reason, deliberately. "No such user",
 * "bad signature", "expired", and "deleted account" are four different facts, and
 * telling an unauthenticated caller which one applies is how account enumeration
 * works. The specific reason goes to the log.
 *
 * ⚠️ And that is why this is the one subclass with **no `details` argument**. The
 * filter forwards `details` to the caller on any 4xx — that is its documented job
 * — so a reason passed here would travel straight to whoever is probing, which is
 * the exact leak the single shared message exists to prevent. The thrower logs
 * the reason instead; `SupabaseAuthGuard` does.
 */
export class UnauthenticatedError extends AppError {
  constructor() {
    super('UNAUTHENTICATED', 401, 'Your session has expired. Please sign in again.')
  }
}

/** 403 — a valid session, but not for this. */
export class ForbiddenError extends AppError {
  constructor(message = "You don't have access to this.", details?: unknown) {
    super('FORBIDDEN', 403, message, details)
  }
}

/**
 * 404 — no such thing, or none the caller may see.
 *
 * ⚠️ `resource` names a *kind*, never an id: "roadmap", not "roadmap 41f9c…".
 * A 404 that echoes an id the caller guessed confirms the guess was well-formed,
 * and a 404 that distinguishes "does not exist" from "exists but is not yours"
 * is an existence oracle over other users' data. Both readings are one message.
 */
export class NotFoundError extends AppError {
  constructor(resource: string, details?: unknown) {
    super('NOT_FOUND', 404, `We couldn't find that ${resource}.`, details)
  }
}

/**
 * 400 — the request body is wrong, field by field.
 *
 * ⚠️ `fields` is a typed constructor argument rather than something a thrower
 * assembles into a response body, which is the close-out **D-007** asks for. The
 * key name is load-bearing across three packages — `packages/sdk` reads
 * `error.fields` and nothing else to put a message under the right input — so a
 * map published under any other name fails silently: the request 400s, the log
 * looks right, and every form in the product is blank. It is no longer possible
 * to type the key by hand at a call site.
 */
export class ValidationError extends AppError {
  constructor(
    readonly fields: Record<string, string>,
    /**
     * ⚠️ Byte-identical to `MESSAGES.VALIDATION_FAILED` in
     * `packages/sdk/src/error.ts`, which is what a user sees when no response
     * arrives to carry this one. Vague on purpose: the specifics belong under
     * the inputs they describe, not in a sentence at the top of the form
     * repeating them.
     */
    message = 'Some of the details you entered need fixing.',
    details?: unknown,
  ) {
    super('VALIDATION_FAILED', 400, message, details)
  }
}

/** 409 — the write collides with something that already exists. */
export class ConflictError extends AppError {
  constructor(
    message = 'That change conflicts with something that already exists.',
    details?: unknown,
  ) {
    super('CONFLICT', 409, message, details)
  }
}

/** 429 — too many requests, too quickly. Clears on its own in seconds. */
export class RateLimitError extends AppError {
  constructor(message = "You're going a little fast. Try again in a moment.", details?: unknown) {
    super('RATE_LIMITED', 429, message, details)
  }
}

/**
 * 429 — the caller's AI allowance for the period is spent.
 *
 * ⚠️ Same status as `RateLimitError` and deliberately **not** the same code. A
 * rate limit clears in seconds and the remedy is to wait; an exhausted allowance
 * clears when the period resets and the remedy is to upgrade. Behind one code the
 * browser could only tell them apart by parsing the message.
 */
export class AiBudgetExceededError extends AppError {
  constructor(
    message = "You've used all of your AI allowance for this period.",
    details?: unknown,
  ) {
    super('AI_BUDGET_EXCEEDED', 429, message, details)
  }
}

/** 503 — AI provider or model execution failed across all fallbacks. */
export class AiUnavailableError extends AppError {
  constructor(
    message = 'The tutor is briefly unavailable — try again in a moment.',
    details?: unknown,
  ) {
    super('AI_UNAVAILABLE', 503, message, details)
  }
}

/**
 * 502 — something we depend on failed: Supabase, OpenAI, a webhook target.
 *
 * ⚠️ `service` and `cause` are for the log and go into `details`; neither reaches
 * the browser. This is a 5xx, and the filter replaces a 5xx's message *and* code
 * with generic ones and forwards neither `details` nor `fields` — otherwise
 * "OpenAI: invalid api key" would be rendered to a learner, which leaks both a
 * vendor and an operational fact. The caller sees only `SERVER_ERROR`.
 */
export class ExternalServiceError extends AppError {
  constructor(service: string, cause?: unknown) {
    super('SERVER_ERROR', 502, `The ${service} service is unavailable.`, { service, cause })
  }
}
