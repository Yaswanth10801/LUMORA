/**
 * Database access — planner.md Slice 3, Step 3.4 and Step 3.8 (`src/infra/`).
 *
 * The whole application talks to Postgres through this one class, so the
 * connection lifecycle, the logging, and the pooling decision are all in a
 * single place rather than repeated at every call site.
 */

import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'

import { getEnv } from '../../config/env.config'
import { PrismaClient } from '../../generated/prisma/client'

/** Above this, a query is worth a developer's attention. Planner Step 3.4. */
const SLOW_QUERY_MS = 200

/** Long queries are usually long because of their parameters; those are values
 *  from real rows, so they are never logged. This is the shape after trimming. */
const MAX_LOGGED_QUERY_CHARS = 300

/**
 * ⚠️ Declared as a type, and threaded through `PrismaClient<…>` below, purely so
 * `$on('query', …)` type-checks. Prisma 7 derives the set of subscribable events
 * from the `log` option; a plain `extends PrismaClient` resolves that set to
 * `never`, and every `$on` call becomes a compile error that reads as though the
 * method does not exist.
 */
interface ClientOptions {
  adapter: PrismaPg
  log: [
    { emit: 'event'; level: 'query' },
    { emit: 'stdout'; level: 'warn' },
    { emit: 'stdout'; level: 'error' },
  ]
}

@Injectable()
export class PrismaService
  extends PrismaClient<ClientOptions>
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name)

  constructor() {
    const env = getEnv()

    super({
      /* ⚠️ `DATABASE_URL`, the *pooled* connection (pgbouncer, port 6543). The
         direct connection is for migrations only — see `prisma.config.ts`.
         Serverless and multi-instance deployments open far more connections
         than Postgres allows; the pooler is what keeps that from happening. */
      adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),

      /* `query` is emitted as an event so the slow-query filter below can see
         it. Everything at `warn` and `error` goes straight out — those are
         always worth seeing. `info` is dropped: it is one line per connect. */
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ],
    })

    /* ⚠️ Development only, and not just for noise: `event.query` contains the
       SQL, and in production a query log is a slow leak of table and column
       names into wherever logs are shipped. Planner Step 3.11 — "never log
       full request bodies containing PII". */
    if (env.NODE_ENV === 'development') {
      this.$on('query', (event) => {
        if (event.duration < SLOW_QUERY_MS) return

        /* ⚠️ Rounded. Prisma 7 reports the duration as a float — a real value
           looks like `1733.0395` — and four decimal places of microsecond noise
           in a log line is nothing anyone can act on. */
        this.logger.warn(
          `Slow query — ${String(Math.round(event.duration))}ms · ${truncate(event.query, MAX_LOGGED_QUERY_CHARS)}`,
        )
      })
    }
  }

  /**
   * Connect eagerly rather than on the first query. A bad `DATABASE_URL` then
   * fails the boot, where it is obvious, instead of the first request that
   * happens to touch the database.
   */
  async onModuleInit(): Promise<void> {
    await this.$connect()
    this.logger.log('Connected to the database')
  }

  /**
   * Called by Nest's shutdown hooks (enabled in `main.ts`), so an in-flight
   * transaction finishes rather than being cut off mid-write on deploy.
   */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
  }
}

function truncate(value: string, limit: number): string {
  return value.length <= limit ? value : `${value.slice(0, limit)}… (${String(value.length)} chars)`
}
