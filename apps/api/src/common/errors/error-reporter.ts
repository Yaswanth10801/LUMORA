/**
 * Where a 5xx goes besides the log — planner.md Slice 3, Step 3.7.
 *
 * The planner names Sentry. This is the port; the Sentry client is not installed
 * yet, and that is deliberate (owner decision, 2026-08-05). `SENTRY_DSN` is an
 * optional env var and B-001 means there is no DSN to point a real client at, so
 * a client added now could not be exercised — while a port can be, today: a test
 * asserts that a 5xx was reported and that a 4xx was not, which is the behaviour
 * that actually has to be right. Slice 15 implements this interface for real.
 *
 * ⚠️ There is no no-op implementation to import. `HttpExceptionFilter` takes a
 * reporter or nothing, so "not reporting" is the absence of a collaborator rather
 * than an object whose method is empty — one fewer thing to keep in step, and
 * nothing that looks like it reports but doesn't.
 */

/** Everything a reporter needs to make a report findable from a bug report. */
export interface ErrorReportContext {
  /** The same id the response carries in `x-request-id` and the log line quotes. */
  requestId: string
  method: string
  url: string
  status: number
  /** The public code, so a report can be grouped the way the browser sees it. */
  code: string
}

export interface ErrorReporter {
  /**
   * ⚠️ Must not throw, and must not return a promise the caller is expected to
   * await. This runs inside the exception filter — the one code path whose whole
   * job is to turn a failure into a response. A reporter that throws would
   * replace a handled 500 with an unhandled one, and a reporter that blocked
   * would make every error response wait on a third party.
   */
  report(error: unknown, context: ErrorReportContext): void
}
