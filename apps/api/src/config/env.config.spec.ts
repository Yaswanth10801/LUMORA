/**
 * Environment validation tests — planner.md Slice 3, Step 3.3.
 *
 * The contract under test is the one the planner cares about: the API refuses to
 * start when something is missing, and the message says *which* variable. These
 * exercise `parseEnv` rather than `loadEnv`, so they never read the real `.env`
 * and pass identically on a machine that has no credentials at all.
 */

import { describe, expect, it } from 'vitest'

import { EnvValidationError, parseEnv } from './env.config'

/** A complete, valid environment. Each test breaks exactly one thing. */
function validEnv(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    API_PORT: '3001',
    WEB_URL: 'http://localhost:5173',
    API_URL: 'http://localhost:3001',
    DATABASE_URL: 'postgresql://user:pw@host:6543/postgres',
    DIRECT_URL: 'postgresql://user:pw@host:5432/postgres',
    SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    SUPABASE_JWT_SECRET: 'jwt-secret',
    OPENROUTER_API_KEY: 'openrouter-key',
    REDIS_URL: 'rediss://default:pw@host:6379',
    RESEND_API_KEY: 'resend-key',
  }
}

describe('parseEnv', () => {
  it('accepts a complete environment', () => {
    expect(() => parseEnv(validEnv())).not.toThrow()
  })

  it('applies defaults for variables that have one', () => {
    const { API_PORT, ...withoutPort } = validEnv()
    void API_PORT

    const env = parseEnv(withoutPort)

    expect(env.API_PORT).toBe(3001)
    expect(env.AI_MONTHLY_BUDGET_USD).toBe(100)
    expect(env.EMAIL_FROM).toBe('noreply@lumora.app')
  })

  it('coerces numeric variables out of their string form', () => {
    const env = parseEnv({ ...validEnv(), API_PORT: '4000' })

    expect(env.API_PORT).toBe(4000)
    expect(typeof env.API_PORT).toBe('number')
  })

  /* Acceptance test #3 for this slice, as a unit test. */
  it('refuses a missing OPENROUTER_API_KEY and names it', () => {
    const { OPENROUTER_API_KEY, ...withoutKey } = validEnv()
    void OPENROUTER_API_KEY

    expect(() => parseEnv(withoutKey)).toThrow(EnvValidationError)
    expect(() => parseEnv(withoutKey)).toThrow(/OPENROUTER_API_KEY is missing/)
  })

  it('names every problem at once rather than one per restart', () => {
    const { DATABASE_URL, REDIS_URL, SUPABASE_JWT_SECRET, ...broken } = validEnv()
    void DATABASE_URL
    void REDIS_URL
    void SUPABASE_JWT_SECRET

    const message = getFailureMessage(broken)

    expect(message).toContain('DATABASE_URL is missing')
    expect(message).toContain('REDIS_URL is missing')
    expect(message).toContain('SUPABASE_JWT_SECRET is missing')
    expect(message).toContain('3 environment problems')
  })

  it('rejects a variable that is present but empty', () => {
    expect(() => parseEnv({ ...validEnv(), SUPABASE_JWT_SECRET: '' })).toThrow(
      /SUPABASE_JWT_SECRET is required but empty/,
    )
  })

  /* ⚠️ `localhost:5173` is the interesting case, not obvious junk: bare
     `z.url()` accepts it as the scheme `localhost:`, and CORS would then
     allowlist an origin no browser will ever send. */
  it.each(['localhost:5173', 'not a url', 'ftp://example.com', 'javascript:alert(1)'])(
    'rejects WEB_URL=%j and says what it wanted',
    (value) => {
      expect(() => parseEnv({ ...validEnv(), WEB_URL: value })).toThrow(
        /WEB_URL must be a full http\(s\) URL/,
      )
    },
  )

  it('rejects a database URL that is not a postgres connection string', () => {
    expect(() => parseEnv({ ...validEnv(), DATABASE_URL: 'mysql://host/db' })).toThrow(
      /DATABASE_URL must be a postgres:\/\/ connection string/,
    )
  })

  it('rejects a port that is not a port', () => {
    expect(() => parseEnv({ ...validEnv(), API_PORT: '99999' })).toThrow(/API_PORT/)
    expect(() => parseEnv({ ...validEnv(), API_PORT: 'ohno' })).toThrow(/API_PORT/)
  })

  it('catches the anon key pasted into the service-role slot', () => {
    const source = validEnv()
    source.SUPABASE_SERVICE_ROLE_KEY = source.SUPABASE_ANON_KEY

    expect(() => parseEnv(source)).toThrow(/identical to SUPABASE_ANON_KEY/)
  })

  /* ⚠️ The reason this test exists: a `VITE_`-prefixed variable is compiled into
     the JavaScript bundle every visitor downloads. A service-role key there is a
     total compromise of the database, and nothing else in the toolchain warns. */
  it('refuses to start when a secret has been given a VITE_ twin', () => {
    const message = getFailureMessage({
      ...validEnv(),
      VITE_SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    })

    expect(message).toContain('VITE_SUPABASE_SERVICE_ROLE_KEY is set')
    expect(message).toContain('bundled into the browser')
  })

  it('leaves later slices’ variables optional', () => {
    const env = parseEnv(validEnv())

    expect(env.STRIPE_SECRET_KEY).toBeUndefined()
    expect(env.SENTRY_DSN).toBeUndefined()
    expect(env.YOUTUBE_API_KEY).toBeUndefined()
  })

  it('tells the reader where to get the values', () => {
    expect(getFailureMessage({})).toContain('.env.example')
  })
})

/** The message from a failed parse, or a failure if it unexpectedly succeeded. */
function getFailureMessage(source: NodeJS.ProcessEnv): string {
  try {
    parseEnv(source)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error('expected parseEnv to throw, but it succeeded')
}
