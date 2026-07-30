import { ApiError, codeForStatus, messageForCode } from './error'

import type { ApiMeta, ApiResponse } from '@lumora/types'

/** Default request budget. AI streaming routes get `AI_TIMEOUT_MS` instead. */
export const DEFAULT_TIMEOUT_MS = 30_000
export const AI_TIMEOUT_MS = 300_000
const MAX_GET_ATTEMPTS = 3
const BACKOFF_BASE_MS = 300

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export interface ApiClientConfig {
  baseUrl: string
  /**
   * Returns the current access token, or `null` when signed out.
   * ⚠️ The token lives in memory only — never in `localStorage`
   * (`planner.md` Step 2.4, token storage rule).
   */
  getAccessToken: () => Promise<string | null> | string | null
  /** Refreshes the session once after a 401. Resolves to the new token. */
  refreshAccessToken?: () => Promise<string | null>
  /** Called when a refresh fails, i.e. the session is genuinely over. */
  onSessionExpired?: () => void
  fetchImpl?: typeof fetch
  /** Injectable for tests; real sleeps make the suite slow. */
  sleepImpl?: (ms: number) => Promise<void>
}

export interface RequestOptions {
  method?: HttpMethod
  body?: unknown
  query?: Record<string, string | number | boolean | undefined>
  signal?: AbortSignal
  timeoutMs?: number
  /** Skip the auth header — used by public endpoints only. */
  anonymous?: boolean
}

interface Envelope<T> {
  data: T
  meta?: ApiMeta
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * The single place the frontend talks to the Lumora API (`planner.md` Step 2.5).
 *
 * Responsibilities, in order of what bites when they are missing:
 *  - attach the auth token
 *  - unwrap `{ data }`, throw a typed `ApiError` on `{ error }`
 *  - refresh-and-retry exactly once on 401, then sign out
 *  - retry `GET` on network/5xx with exponential backoff (max 3 attempts)
 *  - time out at 30s, or 300s for streaming
 */
export class ApiClient {
  private readonly baseUrl: string
  private readonly config: ApiClientConfig
  private readonly fetchImpl: typeof fetch
  private readonly sleepImpl: (ms: number) => Promise<void>
  /** Shared so twenty parallel 401s cause one refresh, not twenty. */
  private refreshInFlight: Promise<string | null> | null = null

  constructor(config: ApiClientConfig) {
    this.config = config
    this.baseUrl = config.baseUrl.replace(/\/+$/, '')
    this.fetchImpl = config.fetchImpl ?? globalThis.fetch.bind(globalThis)
    this.sleepImpl = config.sleepImpl ?? sleep
  }

  get<T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' })
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body })
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PATCH', body })
  }

  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' })
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const envelope = await this.requestEnvelope<T>(path, options)
    return envelope.data
  }

  /** Same as `request`, but keeps `meta` — used by paginated queries. */
  async requestEnvelope<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
    const method = options.method ?? 'GET'
    const url = this.buildUrl(path, options.query)
    const retryable = method === 'GET'
    const maxAttempts = retryable ? MAX_GET_ATTEMPTS : 1

    let refreshed = false
    let attempt = 0

    for (;;) {
      attempt += 1
      try {
        return await this.attempt<T>(url, method, options)
      } catch (error) {
        if (!(error instanceof ApiError)) throw error

        // A 401 buys exactly one refresh-and-retry, whatever the method.
        if (error.code === 'UNAUTHENTICATED' && !refreshed && !options.anonymous) {
          refreshed = true
          const token = await this.refresh()
          if (token !== null) continue
          this.config.onSessionExpired?.()
          throw error
        }

        if (retryable && error.isRetryable && attempt < maxAttempts) {
          await this.sleepImpl(BACKOFF_BASE_MS * 2 ** (attempt - 1))
          continue
        }

        throw error
      }
    }
  }

  private async attempt<T>(
    url: string,
    method: HttpMethod,
    options: RequestOptions,
  ): Promise<Envelope<T>> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'

    if (options.anonymous !== true) {
      const token = await this.config.getAccessToken()
      if (token != null && token !== '') headers.Authorization = `Bearer ${token}`
    }

    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    const controller = new AbortController()
    const timer = setTimeout(() => {
      controller.abort()
    }, timeoutMs)
    const onOuterAbort = () => {
      controller.abort()
    }
    options.signal?.addEventListener('abort', onOuterAbort)

    let response: Response
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        signal: controller.signal,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      })
    } catch (cause) {
      // A caller-initiated abort is not a network fault — surface it as-is.
      if (options.signal?.aborted === true) throw cause
      const timedOut = controller.signal.aborted
      const code = timedOut ? 'TIMEOUT' : 'NETWORK'
      throw new ApiError(code, messageForCode(code), 0)
    } finally {
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', onOuterAbort)
    }

    return this.unwrap<T>(response)
  }

  private async unwrap<T>(response: Response): Promise<Envelope<T>> {
    if (response.status === 204) return { data: undefined as T }

    let payload: ApiResponse<T> | null = null
    try {
      payload = (await response.json()) as ApiResponse<T>
    } catch {
      payload = null
    }

    if (payload !== null && 'error' in payload) {
      const { code, message, fields } = payload.error
      throw new ApiError(code, message, response.status, fields)
    }

    if (!response.ok) {
      const code = codeForStatus(response.status)
      throw new ApiError(code, messageForCode(code), response.status)
    }

    if (payload === null || !('data' in payload)) {
      throw new ApiError('SERVER_ERROR', messageForCode('SERVER_ERROR'), response.status)
    }

    return payload.meta === undefined
      ? { data: payload.data }
      : { data: payload.data, meta: payload.meta }
  }

  private async refresh(): Promise<string | null> {
    const refreshFn = this.config.refreshAccessToken
    if (refreshFn === undefined) return null

    this.refreshInFlight ??= refreshFn().finally(() => {
      this.refreshInFlight = null
    })

    try {
      return await this.refreshInFlight
    } catch {
      return null
    }
  }

  private buildUrl(path: string, query?: RequestOptions['query']): string {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`
    if (query === undefined) return url

    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value))
    }
    const search = params.toString()
    return search === '' ? url : `${url}?${search}`
  }
}
