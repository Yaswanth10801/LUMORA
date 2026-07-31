/**
 * Request correlation — planner.md Slice 3, Step 3.11.
 *
 * Every request carries an `X-Request-Id` that appears in logs, in error
 * responses, and (from Step 3.7) in Sentry, so a user's bug report maps to exact
 * log lines.
 *
 * This is a plain Express middleware rather than a Nest `@Injectable()` one for
 * two reasons: it needs no dependency injection, and registering it with
 * `app.use()` in `main.ts` guarantees it runs before every other layer —
 * including the global filter, which needs the id to already exist when it
 * formats a response.
 */

import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'

export const REQUEST_ID_HEADER = 'x-request-id'

/* A caller may supply its own id so one trace can span the browser and the API,
   but it is honoured only when it looks like an id. An arbitrary unbounded
   string would be copied into every log line for that request — log injection
   and log bloat in one. */
const SAFE_REQUEST_ID = /^[\w.:-]{1,128}$/u

export function requestId(request: Request, response: Response, next: NextFunction): void {
  const supplied = request.headers[REQUEST_ID_HEADER]
  const id =
    typeof supplied === 'string' && SAFE_REQUEST_ID.test(supplied) ? supplied : randomUUID()

  /* Written back onto the request so downstream layers read one canonical
     value, and onto the response so the browser can quote it in a bug report. */
  request.headers[REQUEST_ID_HEADER] = id
  response.setHeader(REQUEST_ID_HEADER, id)

  next()
}

/** The id `requestId` attached, for any layer that holds an Express request. */
export function currentRequestId(request: Request): string {
  const id = request.headers[REQUEST_ID_HEADER]
  return typeof id === 'string' ? id : 'unknown'
}
