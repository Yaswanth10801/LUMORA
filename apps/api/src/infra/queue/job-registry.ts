/**
 * The typed job registry — planner.md Slice 3, Step 3.8 ("BullMQ queues + a
 * typed job registry") and Step 3.10, which names the five queues.
 *
 * ⚠️ This file is a *contract between two processes*. The API enqueues; a
 * separate worker (`pnpm dev:worker`, Step 3.10) consumes. They share no call
 * stack and no types at runtime — a job payload is JSON that leaves one process
 * and arrives in another, possibly minutes later, possibly after a deploy that
 * changed one side and not the other. Nothing about a mismatch is a compile
 * error unless the payload shapes live in one declaration that both sides
 * import. That is what this is.
 *
 * ⚠️ Which makes payload changes the thing to be careful about. A queue can hold
 * jobs enqueued by the *previous* version of the API while the new worker drains
 * it, so removing or renaming a field breaks jobs that are already in flight.
 * Add optional fields; never repurpose an existing one.
 *
 * ⚠️ And it is why payloads carry **ids, not objects**. A job that carries a
 * whole `User` is a snapshot that was true when it was enqueued and may be false
 * by the time it runs; a job that carries a user id reads the current row. It is
 * also the difference between a queue full of PII and a queue full of UUIDs.
 */

import { z } from 'zod'

/**
 * The five queues Step 3.10 creates. Consumers arrive in later slices — the
 * queues exist now so that the code enqueueing work does not have to wait.
 */
export const QUEUE = {
  /** Slice 6 — fetch and store a video transcript. */
  TRANSCRIPT: 'transcript',
  /** Slice 7 — chunk and embed a document. */
  EMBEDDING: 'embedding',
  /** Slice 10 — roll up learning events. */
  ANALYTICS: 'analytics',
  /** Step 3.8 — transactional mail, off the request path. */
  EMAIL: 'email',
  /** Slice 10 — the AI weekly report. */
  REPORT: 'report',
} as const

export type QueueName = (typeof QUEUE)[keyof typeof QUEUE]

/**
 * ⚠️ Zod schemas, not just TypeScript types, and the reason is the process
 * boundary. A `type` is erased at runtime, so a worker deserialising a payload
 * enqueued by an older deploy would happily proceed with a missing field and
 * fail somewhere further in, on a job that has already been retried twice. The
 * schema turns that into a rejection at the door with the field named.
 */
export const JOB_PAYLOAD = {
  [QUEUE.TRANSCRIPT]: z.object({
    resourceId: z.uuid(),
    youtubeVideoId: z.string().min(1),
  }),
  [QUEUE.EMBEDDING]: z.object({
    documentId: z.uuid(),
    /* Re-embedding after a model change is a different job from embedding a new
       document, and the worker needs to tell them apart to avoid duplicating
       vectors. */
    reason: z.enum(['created', 'updated', 'model-changed']).default('created'),
  }),
  [QUEUE.ANALYTICS]: z.object({
    userId: z.uuid(),
    event: z.string().min(1),
    occurredAt: z.iso.datetime(),
  }),
  [QUEUE.EMAIL]: z.object({
    /* ⚠️ A user id, not an address. The address is read from the row at send
       time, so an email enqueued before an address change is not delivered to
       the old one — and a queue that is backed up is not a queue full of
       addresses. */
    userId: z.uuid(),
    template: z.enum(['welcome', 'verify-email', 'reset-password', 'weekly-report']),
    /* Template-specific values. Deliberately loose: the template owns its own
       shape, and widening this union for every new email would make the registry
       a bottleneck on adding one. */
    variables: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
  }),
  [QUEUE.REPORT]: z.object({
    userId: z.uuid(),
    weekStarting: z.iso.date(),
  }),
} as const

/** The payload a given queue carries, inferred from its schema. */
export type JobPayload<Q extends QueueName> = z.infer<(typeof JOB_PAYLOAD)[Q]>

/**
 * Retry and backoff, applied to every job — planner.md Step 3.10: "idempotent,
 * max 3 attempts, exponential backoff, failures land on a dead-letter queue".
 */
export const JOB_DEFAULTS = {
  /**
   * ⚠️ 3 total, not 3 retries after the first. A job that fails three times in a
   * row for a transient reason is not going to succeed on the fourth; a job that
   * fails for a permanent reason (bad input, deleted row) should stop early and
   * be looked at, not burn an hour of backoff first.
   */
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 5_000 },

  /**
   * ⚠️ Completed jobs are removed; **failed jobs are kept**. Keeping every
   * success fills Redis with the payloads of work already done — which is both a
   * memory bill and a pile of retained data nobody decided to retain. Failures
   * are the ones with information in them, and they are the dead-letter queue
   * the planner asks for: BullMQ's `failed` set *is* that queue, so a separate
   * one would be a second place to look with nothing extra in it.
   */
  removeOnComplete: { count: 100, age: 3_600 },
  removeOnFail: { count: 1_000, age: 604_800 },
} as const

/**
 * Parses an untrusted payload for a queue.
 *
 * @throws z.ZodError — the caller decides whether that is a rejected enqueue
 * (a 400 to whoever asked) or an unprocessable job (moved to failed, not
 * retried, because retrying a malformed payload cannot help).
 */
export function parseJobPayload<Q extends QueueName>(queue: Q, payload: unknown): JobPayload<Q> {
  return JOB_PAYLOAD[queue].parse(payload) as JobPayload<Q>
}
