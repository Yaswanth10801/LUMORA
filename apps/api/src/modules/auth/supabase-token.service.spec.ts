/**
 * Token verification tests — planner.md Slice 3, Step 3.5.
 *
 * ⚠️ These need no Supabase project and no `SUPABASE_JWT_SECRET` from the owner
 * (blocker B-001). Every token below is minted here, with `jose`, against a
 * throwaway secret — which is the *stronger* test anyway: a real token can only
 * ever demonstrate the happy path, while a locally minted one can be given a
 * wrong signature, a foreign issuer, or the `none` algorithm on purpose.
 *
 * The four assertions that matter are the negative ones. Each corresponds to a
 * published attack against JWT verification, and each would pass silently if the
 * corresponding option in `SupabaseTokenService` were dropped.
 */

import { createServer } from 'node:http'

import { exportJWK, generateKeyPair, SignJWT, UnsecuredJWT } from 'jose'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { loadEnv, resetEnvForTesting } from '../../config/env.config'

import { InvalidTokenError, SupabaseTokenService } from './supabase-token.service'

const SUPABASE_URL = 'https://project.supabase.co'
const ISSUER = `${SUPABASE_URL}/auth/v1`
const JWT_SECRET = 'a-throwaway-secret-that-is-long-enough-for-hs256'
const USER_ID = '11111111-1111-4111-8111-111111111111'

const secret = new TextEncoder().encode(JWT_SECRET)
const otherSecret = new TextEncoder().encode('a-completely-different-secret-value')

/**
 * ⚠️ Every required variable is set explicitly rather than relying on defaults,
 * so a repository-root `.env` — which a developer with real credentials will
 * have — cannot leak into these tests and change what they prove.
 */
function installEnv(overrides: NodeJS.ProcessEnv = {}): void {
  resetEnvForTesting()
  Object.assign(process.env, {
    NODE_ENV: 'test',
    API_PORT: '3001',
    WEB_URL: 'http://localhost:5173',
    API_URL: 'http://localhost:3001',
    DATABASE_URL: 'postgresql://user:pw@host:6543/postgres',
    DIRECT_URL: 'postgresql://user:pw@host:5432/postgres',
    SUPABASE_URL,
    SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    SUPABASE_JWT_SECRET: JWT_SECRET,
    OPENROUTER_API_KEY: 'openrouter-key',
    REDIS_URL: 'rediss://default:pw@host:6379',
    RESEND_API_KEY: 'resend-key',
    ...overrides,
  })
  loadEnv()
}

interface TokenOptions {
  claims?: Record<string, unknown>
  algorithm?: string
  issuer?: string
  audience?: string
  expiresIn?: string
  signWith?: Uint8Array
}

async function mintToken(options: TokenOptions = {}): Promise<string> {
  return new SignJWT({ sub: USER_ID, ...options.claims })
    .setProtectedHeader({ alg: options.algorithm ?? 'HS256' })
    .setIssuedAt()
    .setIssuer(options.issuer ?? ISSUER)
    .setAudience(options.audience ?? 'authenticated')
    .setExpirationTime(options.expiresIn ?? '1h')
    .sign(options.signWith ?? secret)
}

describe('SupabaseTokenService', () => {
  let service: SupabaseTokenService

  beforeAll(() => {
    installEnv()
    service = new SupabaseTokenService()
  })

  afterAll(() => {
    resetEnvForTesting()
  })

  describe('a token we should accept', () => {
    it('returns the identity a Supabase email signup produces', async () => {
      const token = await mintToken({
        claims: {
          email: 'learner@example.com',
          user_metadata: { full_name: 'Ada Lovelace', avatar_url: 'https://cdn/a.png' },
        },
      })

      await expect(service.verify(token)).resolves.toEqual({
        id: USER_ID,
        email: 'learner@example.com',
        name: 'Ada Lovelace',
        avatarUrl: 'https://cdn/a.png',
      })
    })

    /* Google returns `name` and `picture`; Supabase's own signup returns
       `full_name` and `avatar_url`. Both have to land in the same two fields or
       half our users get a blank profile. */
    it('reads the field names an OAuth provider uses instead', async () => {
      const token = await mintToken({
        claims: {
          email: 'learner@example.com',
          user_metadata: { name: 'Grace Hopper', picture: 'https://cdn/g.png' },
        },
      })

      await expect(service.verify(token)).resolves.toMatchObject({
        name: 'Grace Hopper',
        avatarUrl: 'https://cdn/g.png',
      })
    })

    it('treats a missing or blank display name as absent, not as an empty string', async () => {
      const token = await mintToken({
        claims: { email: 'learner@example.com', user_metadata: { full_name: '   ' } },
      })

      await expect(service.verify(token)).resolves.toMatchObject({ name: null, avatarUrl: null })
    })

    it('accepts a token with no email — the caller decides what to do about it', async () => {
      await expect(service.verify(await mintToken())).resolves.toMatchObject({ email: null })
    })
  })

  describe('a token we must refuse', () => {
    /* ⚠️ The signature check itself. If `jwtVerify` were ever replaced with a
       decode, this is the test that would notice. */
    it('rejects a token signed with a different secret', async () => {
      const token = await mintToken({ signWith: otherSecret })

      await expect(service.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
    })

    it('rejects an expired token and says so', async () => {
      const token = await mintToken({ expiresIn: '-10m' })

      await expect(service.verify(token)).rejects.toThrow('the token has expired')
    })

    /* ⚠️ Without `issuer`, a token minted by *any* Supabase project whose secret
       happened to match — or by anyone who ever saw ours — would be accepted. */
    it('rejects a token issued by a different project', async () => {
      const token = await mintToken({ issuer: 'https://someone-else.supabase.co/auth/v1' })

      await expect(service.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
    })

    /* ⚠️ The anon key is itself a valid JWT signed with the same secret, with
       `aud: 'anon'`. It is published to every browser. Without the audience
       check it would authenticate as whatever `sub` it carried. */
    it('rejects a token whose audience is not `authenticated`', async () => {
      const token = await mintToken({ audience: 'anon' })

      await expect(service.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
    })

    /* ⚠️ Algorithm confusion. The token names its own algorithm, so without
       pinning, an attacker chooses the one that is easiest to forge. */
    it('rejects HS512 even though the signature is genuine', async () => {
      const token = await mintToken({ algorithm: 'HS512' })

      await expect(service.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
    })

    it('rejects an unsigned token', async () => {
      const token = new UnsecuredJWT({ sub: USER_ID })
        .setIssuedAt()
        .setIssuer(ISSUER)
        .setAudience('authenticated')
        .setExpirationTime('1h')
        .encode()

      await expect(service.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
    })

    it('rejects a well-signed token whose subject is not a user id', async () => {
      const token = await mintToken({ claims: { sub: 'not-a-uuid' } })

      await expect(service.verify(token)).rejects.toThrow(/claims are unusable/u)
    })

    it('rejects a string that is not a token at all', async () => {
      await expect(service.verify('nonsense')).rejects.toBeInstanceOf(InvalidTokenError)
    })
  })
})

/* A trailing slash on `SUPABASE_URL` is what a copy-paste from the Supabase
   dashboard actually gives you, and it would otherwise build the issuer
   `https://project.supabase.co//auth/v1` and fail every token in production
   while every test here passed. */
describe('SupabaseTokenService with a trailing slash on SUPABASE_URL', () => {
  afterAll(() => {
    resetEnvForTesting()
  })

  it('verifies the same tokens', async () => {
    installEnv({ SUPABASE_URL: `${SUPABASE_URL}/` })
    const service = new SupabaseTokenService()

    await expect(service.verify(await mintToken())).resolves.toMatchObject({ id: USER_ID })
  })
})

describe('SupabaseTokenService with asymmetric ES256 JWKS tokens', () => {
  afterAll(() => {
    resetEnvForTesting()
  })

  it('verifies a valid ES256 token signed by the project JWKS key', async () => {
    const { publicKey, privateKey } = await generateKeyPair('ES256')
    const { privateKey: otherPrivateKey } = await generateKeyPair('ES256')
    const publicJwk = await exportJWK(publicKey)
    const kid = 'test-es256-kid'
    const jwksBody = JSON.stringify({
      keys: [{ ...publicJwk, kid, alg: 'ES256', use: 'sig' }],
    })

    const server = createServer((req, res) => {
      if (req.url === '/auth/v1/.well-known/jwks.json') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(jwksBody)
        return
      }
      res.writeHead(404)
      res.end()
    })

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve)
    })

    try {
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      const localUrl = `http://127.0.0.1:${String(port)}`
      const localIssuer = `${localUrl}/auth/v1`

      installEnv({ SUPABASE_URL: localUrl })
      const service = new SupabaseTokenService()

      const validToken = await new SignJWT({
        sub: USER_ID,
        email: 'google-user@example.com',
        user_metadata: { name: 'Google User', picture: 'https://cdn/pic.png' },
      })
        .setProtectedHeader({ alg: 'ES256', kid })
        .setIssuedAt()
        .setIssuer(localIssuer)
        .setAudience('authenticated')
        .setExpirationTime('1h')
        .sign(privateKey)

      await expect(service.verify(validToken)).resolves.toEqual({
        id: USER_ID,
        email: 'google-user@example.com',
        name: 'Google User',
        avatarUrl: 'https://cdn/pic.png',
      })

      const forgedToken = await new SignJWT({ sub: USER_ID })
        .setProtectedHeader({ alg: 'ES256', kid })
        .setIssuedAt()
        .setIssuer(localIssuer)
        .setAudience('authenticated')
        .setExpirationTime('1h')
        .sign(otherPrivateKey)

      await expect(service.verify(forgedToken)).rejects.toBeInstanceOf(InvalidTokenError)

      const { privateKey: rsaKey } = await generateKeyPair('RS256')
      const disallowedAlgToken = await new SignJWT({ sub: USER_ID })
        .setProtectedHeader({ alg: 'RS256', kid })
        .setIssuedAt()
        .setIssuer(localIssuer)
        .setAudience('authenticated')
        .setExpirationTime('1h')
        .sign(rsaKey)

      await expect(service.verify(disallowedAlgToken)).rejects.toBeInstanceOf(InvalidTokenError)
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err)
          else resolve()
        })
      })
    }
  })
})
