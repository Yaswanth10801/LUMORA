/**
 * Typed configuration — planner.md Slice 3, Step 3.3.
 *
 * Every environment variable the API reads is declared here and validated once,
 * at boot, before the Nest application is created. If something required is
 * missing or malformed the process exits with a message naming it.
 *
 * ⚠️ Nothing outside this file may read `process.env`. That rule is what makes
 * the guarantee real: if a variable can be read without passing through this
 * schema, it can be missing without anyone noticing until production.
 *
 * ⚠️ No `VITE_`-prefixed variable belongs here. Anything with that prefix is
 * bundled into the browser and readable by anyone; the API reads the server-side
 * twin instead.
 */

import { resolve } from 'node:path'

import { config as loadDotenv } from 'dotenv'
import { z } from 'zod'

/* ── The schema ──────────────────────────────────────────────────────────────
   Required means "the API cannot do its job without it". Optional means a later
   slice introduces the feature that needs it — `.env.example` sets this
   precedent itself by annotating the Stripe keys "Slice 16 — leave blank until
   then". Every optional variable below names the slice that makes it required,
   so this list shrinks on a schedule rather than by taste. */

const required = (label: string): z.ZodString => z.string().min(1, `${label} is required but empty`)

/* ⚠️ `z.url()` on its own accepts `localhost:5173`, because `new URL()` reads
   that as the scheme `localhost:` — and a `WEB_URL` like that would sail through
   validation and then be handed to `enableCors` as a nonsense allowed origin,
   breaking the frontend with no error anywhere. Pinning the protocol is what
   makes this mean "a web URL"; it also rejects `javascript:` and `ftp:`. */
const HTTP_PROTOCOL = /^https?$/

export const envSchema = z
  .object({
    /* ── Core ── */
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().max(65535).optional(),
    API_PORT: z.coerce.number().int().positive().max(65535).default(3001),
    WEB_URL: z.url({
      protocol: HTTP_PROTOCOL,
      error: 'WEB_URL must be a full http(s) URL, e.g. http://localhost:5173',
    }),
    API_URL: z.url({
      protocol: HTTP_PROTOCOL,
      error: 'API_URL must be a full http(s) URL, e.g. http://localhost:3001',
    }),

    /* ── Database ──
       Two connections on purpose: `DATABASE_URL` is pooled through pgbouncer
       (port 6543) for the app, `DIRECT_URL` is the direct connection (5432)
       because migrations cannot run over a transaction pooler. */
    DATABASE_URL: required('DATABASE_URL').startsWith(
      'postgres',
      'DATABASE_URL must be a postgres:// connection string',
    ),
    DIRECT_URL: required('DIRECT_URL').startsWith(
      'postgres',
      'DIRECT_URL must be a postgres:// connection string',
    ),

    /* ── Supabase ── */
    /* http as well as https: a local Supabase stack serves on
       `http://127.0.0.1:54321`. */
    SUPABASE_URL: z.url({
      protocol: HTTP_PROTOCOL,
      error: 'SUPABASE_URL must be a full http(s) URL, e.g. https://<ref>.supabase.co',
    }),
    SUPABASE_ANON_KEY: required('SUPABASE_ANON_KEY'),
    /* ⚠️ Server-only. This key bypasses row-level security entirely. */
    SUPABASE_SERVICE_ROLE_KEY: required('SUPABASE_SERVICE_ROLE_KEY'),
    /* ⚠️ Server-only. Used to verify JWT signatures in Step 3.5. */
    SUPABASE_JWT_SECRET: required('SUPABASE_JWT_SECRET'),

    /* ── AI ──
       Required now, not from Slice 5: acceptance test #3 for this slice is
       "delete OPENROUTER_API_KEY and restart → the API refuses to start and
       names the missing variable". */
    OPENROUTER_API_KEY: required('OPENROUTER_API_KEY'),
    AI_MONTHLY_BUDGET_USD: z.coerce.number().positive().default(100),
    AI_PROVIDER: z.enum(['mock', 'openai', 'anthropic', 'gemini', 'openrouter']).default('gemini'),
    AI_FALLBACK_PROVIDER: z
      .enum(['mock', 'openai', 'anthropic', 'gemini', 'openrouter'])
      .optional(),
    AI_DEFAULT_CHAT_MODEL: z.string().min(1).default('gemini-flash-latest'),
    AI_DEFAULT_EMBEDDING_MODEL: z.string().min(1).default('gemini-embedding-001'),
    AI_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
    AI_DEBUG_LOG_BODIES: z.coerce.boolean().default(false),
    AI_MONTHLY_TOKEN_QUOTA: z.coerce.number().int().positive().default(250_000),
    OPENAI_API_KEY: z.string().optional(),
    ANTHROPIC_API_KEY: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),

    /* ── Redis ── */
    REDIS_URL: required('REDIS_URL').startsWith(
      'redis',
      'REDIS_URL must start with redis:// or rediss://',
    ),

    /* ── Email ── */
    RESEND_API_KEY: required('RESEND_API_KEY'),
    EMAIL_FROM: z.email('EMAIL_FROM must be an email address').default('noreply@lumora.app'),

    /* ── Optional until the slice that introduces them ── */
    YOUTUBE_API_KEY: z.string().optional(), // Slice 6 — content ingest
    GITHUB_TOKEN: z.string().optional(), // Slice 6 — content ingest
    SENTRY_DSN: z.string().optional(), // Step 3.7 — 5xx reporting
    POSTHOG_KEY: z.string().optional(), // Slice 13 — analytics
    STRIPE_SECRET_KEY: z.string().optional(), // Slice 16 — payments
    STRIPE_WEBHOOK_SECRET: z.string().optional(), // Slice 16 — payments
  })
  /* Pasting the anon key into the service-role slot is a plausible slip and a
     nasty one to debug: the admin client would silently be bound by row-level
     security and every query would return nothing, with no error anywhere. */
  .refine((value) => value.SUPABASE_SERVICE_ROLE_KEY !== value.SUPABASE_ANON_KEY, {
    message:
      'SUPABASE_SERVICE_ROLE_KEY is identical to SUPABASE_ANON_KEY — the service-role key is a different key (Supabase → Settings → API)',
    path: ['SUPABASE_SERVICE_ROLE_KEY'],
  })

export type Env = z.infer<typeof envSchema>

/* ── Loading ─────────────────────────────────────────────────────────────── */

/** `VITE_` values are shipped to the browser, so a secret must never wear one. */
const SECRETS_THAT_MUST_NOT_BE_PUBLIC = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_JWT_SECRET',
  'DATABASE_URL',
  'DIRECT_URL',
  'REDIS_URL',
  'RESEND_API_KEY',
  'OPENROUTER_API_KEY',
  'OPENAI_API_KEY',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
] as const

export class EnvValidationError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(
      [
        `Refusing to start: ${String(problems.length)} environment problem${problems.length === 1 ? '' : 's'}.`,
        ...problems.map((problem) => `  • ${problem}`),
        '',
        'Copy `.env.example` to `.env` at the repository root and fill in the values.',
        'Where each key comes from: planner.md Part 3.3.',
      ].join('\n'),
    )
    this.name = 'EnvValidationError'
  }
}

/**
 * Validates a set of variables. Pure — it reads nothing and caches nothing, so
 * tests can exercise the failure paths without touching the real environment.
 *
 * @throws EnvValidationError naming every problem at once. Reporting them one
 * per restart would make a fresh setup a guessing game.
 */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const problems: string[] = []

  for (const key of SECRETS_THAT_MUST_NOT_BE_PUBLIC) {
    if (source[`VITE_${key}`] !== undefined) {
      problems.push(
        `VITE_${key} is set — anything VITE_-prefixed is bundled into the browser. Remove it and use ${key}.`,
      )
    }
  }

  const result = envSchema.safeParse(source)

  if (!result.success) {
    for (const issue of result.error.issues) {
      const name = issue.path.join('.')
      problems.push(
        issue.code === 'invalid_type' && source[name] === undefined
          ? `${name} is missing`
          : `${name === '' ? 'config' : name}: ${issue.message}`,
      )
    }
    throw new EnvValidationError(problems)
  }

  if (problems.length > 0) throw new EnvValidationError(problems)

  return result.data
}

let cached: Env | undefined

/**
 * Reads the repository-root `.env`, validates it, and caches the result.
 * Called once from `main.ts` before the Nest application is created.
 */
export function loadEnv(): Env {
  if (cached !== undefined) return cached

  /* The API runs from `apps/api`, so the repository-root `.env` is two levels
     up; the plain `.env` covers being run from the root instead. dotenv takes
     the first definition it finds and never overwrites a variable that is
     already set, so a real deployment's injected environment always wins. */
  loadDotenv({
    path: [resolve(process.cwd(), '../../.env'), resolve(process.cwd(), '.env')],
    quiet: true,
  })

  cached = parseEnv(process.env)
  return cached
}

/** The validated config. Throws if `loadEnv()` has not run — a programming error. */
export function getEnv(): Env {
  if (cached === undefined) {
    throw new Error('getEnv() called before loadEnv(); loadEnv() belongs at the top of main.ts')
  }
  return cached
}

/** Test-only: forget the cached config so a spec can load a different set. */
export function resetEnvForTesting(): void {
  cached = undefined
}
