/**
 * One log line per request — planner.md Slice 3, Step 3.2 item 6.
 *
 * ⚠️ Minimal by design. Step 3.11 replaces Nest's logger with Pino and emits
 * structured JSON (`requestId`, `userId`, `method`, `path`, `status`,
 * `durationMs`) instead of the human-readable line below. `userId` is absent
 * until Step 3.5 attaches the authenticated user to the request — it is left out
 * rather than logged as a placeholder, so nothing here has to be un-learned.
 *
 * ⚠️ Never widen this to log request bodies. They carry passwords, tokens, and
 * PII, and this interceptor sees every request.
 */

import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common'
import { type Observable, tap } from 'rxjs'

import { currentRequestId } from '../middleware/request-id.middleware'

import type { Request, Response } from 'express'

const NANOSECONDS_PER_MILLISECOND = 1e6

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP')

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    /* Queue jobs (Step 3.10) pass through interceptors too and have no request
       to describe. */
    if (context.getType() !== 'http') return next.handle()

    const http = context.switchToHttp()
    const request = http.getRequest<Request>()
    const response = http.getResponse<Response>()
    const startedAt = process.hrtime.bigint()

    const write = (status: number): void => {
      const elapsedNs = Number(process.hrtime.bigint() - startedAt)
      const durationMs = (elapsedNs / NANOSECONDS_PER_MILLISECOND).toFixed(1)

      this.logger.log(
        `${currentRequestId(request)} ${request.method} ${request.originalUrl} ${String(status)} ${durationMs}ms`,
      )
    }

    return next.handle().pipe(
      tap({
        next: () => {
          write(response.statusCode)
        },
        /* On the error path the response has not been written yet — the global
           filter does that after this runs — so the status comes from the
           exception rather than from `response.statusCode`, which would still
           read 200. */
        error: (error: unknown) => {
          write(
            error instanceof HttpException ? error.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR,
          )
        },
      }),
    )
  }
}
