/**
 * One structured JSON log line per request — planner.md Slice 3, Step 3.11.
 *
 * Fields: `level`, `ts` (epoch ms), `requestId`, `userId` (omitted when absent),
 * `method`, `path`, `status`, `durationMs`.
 *
 * ⚠️ Never widen this to log request bodies, query strings, or response payloads.
 * They carry passwords, tokens, and PII, and this interceptor sees every request.
 * `path` is used instead of `originalUrl` precisely because `originalUrl` carries
 * the query string, which may contain tokens or PII.
 *
 * ⚠️ Written directly to `process.stdout` as newline-delimited JSON, not through
 * Nest's `Logger`, because Nest prepends a timestamp+context prefix that turns
 * the value into a non-parseable string for any JSON log pipeline.
 */

import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common'
import { type Observable, tap } from 'rxjs'

import { currentRequestId } from '../middleware/request-id.middleware'

import type { AuthenticatedRequest } from '../authenticated-request'
import type { Request, Response } from 'express'

const NANOSECONDS_PER_MILLISECOND = 1e6

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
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
      const durationMs = parseFloat((elapsedNs / NANOSECONDS_PER_MILLISECOND).toFixed(1))

      const userId = (request as AuthenticatedRequest).user?.id

      /* Build the record without undefined fields: a JSON serialiser that
         includes `"userId":undefined` (as `null`) would log nulls on every
         unauthenticated request, making absence and absence-with-logged-null
         indistinguishable in a query. */
      const record: Record<string, unknown> = {
        level: 'info',
        ts: Date.now(),
        requestId: currentRequestId(request),
        method: request.method,
        path: request.path,
        status,
        durationMs,
      }

      if (userId !== undefined) record.userId = userId

      process.stdout.write(JSON.stringify(record) + '\n')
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
