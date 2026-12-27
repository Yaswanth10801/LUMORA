/**
 * The framework-level wiring every request passes through — planner.md Slice 3,
 * Steps 3.2 and 3.6.
 *
 * ⚠️ This is deliberately a *function* rather than five lines inside
 * `bootstrap()`. Two of the things it configures — the validation pipe and the
 * error envelope — are what Slice 3's acceptance tests are written against, and
 * `bootstrap()` cannot be called from a test: it validates the whole environment
 * first and exits the process when a secret is missing (Step 3.3, and B-001
 * means those secrets do not exist yet). A test that re-declared this wiring
 * would prove that a *copy* of the wiring works, which is the failure mode where
 * the copies drift and every test still passes.
 *
 * Everything here is free of environment configuration, which is what makes it
 * shareable. Helmet, CORS and compression stay in `main.ts` because they need
 * `WEB_URL` and `NODE_ENV`.
 */

import { HttpExceptionFilter } from './common/filters/http-exception.filter'
import { LoggingInterceptor } from './common/interceptors/logging.interceptor'
import { requestId } from './common/middleware/request-id.middleware'
import { ZodValidationPipe } from './common/pipes/zod-validation.pipe'

import type { INestApplication } from '@nestjs/common'

// Support BigInt serialization in JSON responses (e.g. viewCount, likeCount on Resource)
;(BigInt.prototype as unknown as { toJSON: (this: bigint) => number | string }).toJSON = function (
  this: bigint,
): number | string {
  const n = Number(this)
  return Number.isSafeInteger(n) ? n : this.toString()
}

/**
 * Step 3.11 specifies these at the root, unversioned, so a load balancer's
 * health check survives API versioning.
 */
const UNVERSIONED_ROUTES = ['health', 'health/ready', 'health/deep']

export function applyPlatformGlobals(app: INestApplication): void {
  /* Request correlation. ⚠️ First, and before any other `app.use()`: every log
     line and every error response quotes this id, so it has to exist before a
     layer can produce either. */
  app.use(requestId)

  /* Validation — a body that fails its schema becomes a 400 naming the fields,
     never an uncaught `ZodError` (Step 3.6). */
  app.useGlobalPipes(new ZodValidationPipe())

  /* The Part 4.2 error envelope, built from an allowlist so nothing internal
     can escape to the browser. */
  app.useGlobalFilters(new HttpExceptionFilter())

  /* One log line per request. */
  app.useGlobalInterceptors(new LoggingInterceptor())

  /* Version prefix. */
  app.setGlobalPrefix('api/v1', { exclude: UNVERSIONED_ROUTES })
}
