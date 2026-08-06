/**
 * Email sending — planner.md Slice 3, Step 3.8 (`src/infra/email/`).
 *
 * The port, separated from the Resend adapter for the same reason as
 * `RedisClient`: so that everything upstream — the worker, the auth flow, the
 * weekly report — can be tested without an API key, a network call, or a real
 * message going to a real address.
 *
 * ⚠️ There is deliberately no no-op default binding. Under D-009's reasoning, a
 * silent fallback would make "email is not configured" and "email is configured
 * and dropping every message" the same observable state, and the second is the
 * one that loses a password reset.
 */

export const EMAIL_SENDER = Symbol('EMAIL_SENDER')

export interface OutgoingEmail {
  /** A single recipient. Bulk sending is a different problem with different rules. */
  to: string
  subject: string
  html: string
  /**
   * ⚠️ Required, not optional. A message with no text alternative scores worse
   * with spam filters and is unreadable in a plain-text client — and once
   * sending is behind a queue, nobody sees that happen.
   */
  text: string
}

export interface EmailSender {
  /**
   * @throws ExternalServiceError — the caller decides. On the request path that
   * means swallow and carry on; in a worker it means let the job retry.
   */
  send(email: OutgoingEmail): Promise<void>
}
