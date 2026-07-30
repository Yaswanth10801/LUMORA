import { describe, expect, it, vi } from 'vitest'

import { ApiClient } from './client'
import { ApiError } from './error'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

interface ClientOverrides {
  getAccessToken?: () => string | null
  refreshAccessToken?: () => Promise<string | null>
  onSessionExpired?: () => void
}

type FetchMock = ReturnType<typeof vi.fn<typeof fetch>>

/** Typed fetch double — keeps `mock.calls` inspectable under strict TS. */
function mockFetch(impl?: typeof fetch): FetchMock {
  return impl === undefined ? vi.fn<typeof fetch>() : vi.fn<typeof fetch>(impl)
}

function makeClient(fetchImpl: typeof fetch, overrides: ClientOverrides = {}) {
  return new ApiClient({
    baseUrl: 'https://api.lumora.test/',
    getAccessToken: overrides.getAccessToken ?? (() => 'token-1'),
    fetchImpl,
    // Tests must not actually wait out the backoff.
    sleepImpl: () => Promise.resolve(),
    ...(overrides.refreshAccessToken ? { refreshAccessToken: overrides.refreshAccessToken } : {}),
    ...(overrides.onSessionExpired ? { onSessionExpired: overrides.onSessionExpired } : {}),
  })
}

describe('ApiClient — envelope', () => {
  it('unwraps { data } and returns the payload directly', async () => {
    const fetchImpl = mockFetch(() => Promise.resolve(json({ data: { id: 'u1' } })))
    const client = makeClient(fetchImpl)

    await expect(client.get<{ id: string }>('/me')).resolves.toEqual({ id: 'u1' })
  })

  it('keeps meta when the caller asks for the envelope', async () => {
    const fetchImpl = mockFetch(() => Promise.resolve(json({ data: [], meta: { total: 7 } })))
    const client = makeClient(fetchImpl)

    const envelope = await client.requestEnvelope<unknown[]>('/roadmaps')
    expect(envelope.meta).toEqual({ total: 7 })
  })

  it('throws a typed ApiError carrying code, message and field errors', async () => {
    const fetchImpl = mockFetch(() =>
      Promise.resolve(
        json(
          {
            error: {
              code: 'VALIDATION_FAILED',
              message: 'Check the form.',
              fields: { email: 'Required' },
            },
          },
          422,
        ),
      ),
    )
    const client = makeClient(fetchImpl)

    const error = await client.post('/signup', {}).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      code: 'VALIDATION_FAILED',
      message: 'Check the form.',
      status: 422,
      fields: { email: 'Required' },
    })
  })

  it('never leaks a raw status code into the user-facing message', async () => {
    const fetchImpl = mockFetch(() =>
      Promise.resolve(new Response('<html>502</html>', { status: 502 })),
    )
    const client = makeClient(fetchImpl)

    const error = (await client.post('/x', {}).catch((e: unknown) => e)) as ApiError
    expect(error.message).not.toMatch(/502|html/i)
    expect(error.code).toBe('SERVER_ERROR')
  })

  it('returns undefined for a 204 without trying to parse a body', async () => {
    const fetchImpl = mockFetch(() => Promise.resolve(new Response(null, { status: 204 })))
    const client = makeClient(fetchImpl)

    await expect(client.delete('/me')).resolves.toBeUndefined()
  })
})

describe('ApiClient — auth', () => {
  it('attaches the bearer token', async () => {
    const fetchImpl = mockFetch(() => Promise.resolve(json({ data: null })))
    const client = makeClient(fetchImpl)

    await client.get('/me')

    const [, init] = fetchImpl.mock.calls[0] ?? []
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer token-1')
  })

  it('omits the token for anonymous requests', async () => {
    const fetchImpl = mockFetch(() => Promise.resolve(json({ data: null })))
    const client = makeClient(fetchImpl)

    await client.get('/pricing', { anonymous: true })

    const [, init] = fetchImpl.mock.calls[0] ?? []
    expect((init?.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('refreshes once on 401 and retries the original request', async () => {
    const fetchImpl = mockFetch()
    fetchImpl
      .mockResolvedValueOnce(json({ error: { code: 'UNAUTHENTICATED', message: 'nope' } }, 401))
      .mockResolvedValueOnce(json({ data: { ok: true } }))
    const refreshAccessToken = vi.fn(() => Promise.resolve<string | null>('token-2'))
    const client = makeClient(fetchImpl, { refreshAccessToken })

    await expect(client.get<{ ok: boolean }>('/me')).resolves.toEqual({ ok: true })
    expect(refreshAccessToken).toHaveBeenCalledTimes(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('signs the user out only after the refresh itself fails', async () => {
    const fetchImpl = mockFetch(() =>
      Promise.resolve(json({ error: { code: 'UNAUTHENTICATED', message: 'nope' } }, 401)),
    )
    const onSessionExpired = vi.fn()
    const client = makeClient(fetchImpl, {
      refreshAccessToken: () => Promise.resolve(null),
      onSessionExpired,
    })

    await expect(client.get('/me')).rejects.toBeInstanceOf(ApiError)
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
  })

  it('does not retry a second time when the refreshed token is also rejected', async () => {
    const fetchImpl = mockFetch(() =>
      Promise.resolve(json({ error: { code: 'UNAUTHENTICATED', message: 'nope' } }, 401)),
    )
    const refreshAccessToken = vi.fn(() => Promise.resolve<string | null>('token-2'))
    const client = makeClient(fetchImpl, { refreshAccessToken })

    await expect(client.get('/me')).rejects.toBeInstanceOf(ApiError)
    expect(refreshAccessToken).toHaveBeenCalledTimes(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('collapses concurrent 401s into a single refresh', async () => {
    // A Response body can only be read once, so each call needs a fresh one.
    let calls = 0
    const fetchImpl = mockFetch(() => {
      calls += 1
      return Promise.resolve(
        calls <= 2
          ? json({ error: { code: 'UNAUTHENTICATED', message: 'nope' } }, 401)
          : json({ data: { ok: true } }),
      )
    })
    const refreshAccessToken = vi.fn(() => Promise.resolve<string | null>('token-2'))
    const client = makeClient(fetchImpl, { refreshAccessToken })

    await Promise.all([client.get('/a'), client.get('/b')])
    expect(refreshAccessToken).toHaveBeenCalledTimes(1)
  })
})

describe('ApiClient — retries', () => {
  it('retries a GET on 5xx up to three attempts', async () => {
    const fetchImpl = mockFetch()
    fetchImpl
      .mockResolvedValueOnce(json({ error: { code: 'SERVER_ERROR', message: 'boom' } }, 500))
      .mockResolvedValueOnce(json({ error: { code: 'SERVER_ERROR', message: 'boom' } }, 500))
      .mockResolvedValueOnce(json({ data: 'third time' }))
    const client = makeClient(fetchImpl)

    await expect(client.get<string>('/flaky')).resolves.toBe('third time')
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('gives up after three attempts', async () => {
    const fetchImpl = mockFetch(() =>
      Promise.resolve(json({ error: { code: 'SERVER_ERROR', message: 'boom' } }, 500)),
    )
    const client = makeClient(fetchImpl)

    await expect(client.get('/down')).rejects.toBeInstanceOf(ApiError)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('never retries a mutation — a POST must not fire twice', async () => {
    const fetchImpl = mockFetch(() =>
      Promise.resolve(json({ error: { code: 'SERVER_ERROR', message: 'boom' } }, 500)),
    )
    const client = makeClient(fetchImpl)

    await expect(client.post('/goals', { title: 'x' })).rejects.toBeInstanceOf(ApiError)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('maps a network failure to a friendly NETWORK error', async () => {
    const fetchImpl = mockFetch(() => Promise.reject(new TypeError('Failed to fetch')))
    const client = makeClient(fetchImpl)

    const error = (await client.get('/offline').catch((e: unknown) => e)) as ApiError
    expect(error.code).toBe('NETWORK')
    expect(error.message).toMatch(/connection/i)
    expect(error.isRetryable).toBe(true)
  })

  it('does not retry a 404', async () => {
    const fetchImpl = mockFetch(() =>
      Promise.resolve(json({ error: { code: 'NOT_FOUND', message: 'gone' } }, 404)),
    )
    const client = makeClient(fetchImpl)

    await expect(client.get('/nope')).rejects.toBeInstanceOf(ApiError)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})

describe('ApiClient — urls', () => {
  it('joins the base url and path without doubling slashes', async () => {
    const fetchImpl = mockFetch(() => Promise.resolve(json({ data: null })))
    const client = makeClient(fetchImpl)

    await client.get('/me')
    expect(fetchImpl.mock.calls[0]?.[0]).toBe('https://api.lumora.test/me')
  })

  it('serialises the query string and drops undefined values', async () => {
    const fetchImpl = mockFetch(() => Promise.resolve(json({ data: null })))
    const client = makeClient(fetchImpl)

    await client.get('/roadmaps', { query: { page: 2, search: undefined, active: true } })
    expect(fetchImpl.mock.calls[0]?.[0]).toBe('https://api.lumora.test/roadmaps?page=2&active=true')
  })
})
