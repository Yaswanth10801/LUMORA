/**
 * Prisma CLI configuration — planner.md Slice 3, Step 3.4.
 *
 * ⚠️ This file configures the **CLI** (`migrate`, `db`, `studio`, `generate`),
 * not the running application. The application connects through the driver
 * adapter in `src/infra/prisma/prisma.service.ts`.
 *
 * Prisma 7 moved connection settings out of `schema.prisma` and stopped loading
 * `.env` on its own, so both of those happen here.
 */

import { resolve } from 'node:path'

import { config as loadDotenv } from 'dotenv'
import { defineConfig } from 'prisma/config'

/* Same two paths, same order, as `src/config/env.config.ts`: the repository
   root first (where `.env` actually lives), then the app directory, so the CLI
   works whichever one you run it from. */
loadDotenv({
  path: [resolve(__dirname, '../../.env'), resolve(__dirname, '.env')],
  quiet: true,
})

/* ⚠️ `DIRECT_URL`, not `DATABASE_URL`, and this is the one thing in the file
   worth getting right. `DATABASE_URL` points at Supabase's transaction pooler
   (pgbouncer, port 6543), which cannot run DDL or hold the advisory lock
   migrations need — `migrate dev` against it fails in confusing ways or, worse,
   half-applies. `DIRECT_URL` is the direct connection on 5432. Prisma 7 dropped
   the separate `directUrl` field; for the CLI, `url` *is* the direct
   connection. The pooled URL is used only by the running application. */
const directUrl = process.env.DIRECT_URL

/**
 * ⚠️ A placeholder rather than nothing, and rather than `env('DIRECT_URL')`.
 *
 * `env()` throws the instant this file is read, which breaks `prisma generate`
 * — the one command that has to work on a fresh clone, in CI, and before anyone
 * has credentials, because the build and the typecheck depend on its output.
 *
 * Omitting `datasource` entirely is worse still: the schema engine requires one
 * even for offline work, and when it is absent `prisma migrate diff` exits **0
 * with empty output**. Redirect that into a file and you have written an empty
 * migration that reports success.
 *
 * So: a syntactically valid URL pointing nowhere. Offline commands (`generate`,
 * `format`, `validate`, `migrate diff`) work. Commands that need a real
 * connection fail with a connection error, next to the warning below.
 */
const OFFLINE_PLACEHOLDER_URL = 'postgresql://placeholder@127.0.0.1:5432/placeholder'

if (directUrl === undefined || directUrl === '') {
  console.warn(
    '[prisma] DIRECT_URL is not set — using a placeholder. Offline commands (generate, format, validate, migrate diff) will work; anything that connects will not.',
  )
}

export default defineConfig({
  schema: 'prisma/schema.prisma',

  datasource: {
    url: directUrl === undefined || directUrl === '' ? OFFLINE_PLACEHOLDER_URL : directUrl,
  },

  migrations: {
    /* Prisma 7 no longer seeds automatically after `migrate dev`/`migrate
       reset`; `pnpm db:seed` runs this. */
    seed: 'tsx prisma/seed.ts',
  },
})
