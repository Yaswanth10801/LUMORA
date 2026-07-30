/**
 * @lumora/sdk — the single place the frontend talks to the backend.
 *
 * Usage:
 *   const api = new ApiClient({ baseUrl, getAccessToken, refreshAccessToken })
 *   const user = await api.get<User>('/me')
 */

export { ApiClient, DEFAULT_TIMEOUT_MS, AI_TIMEOUT_MS } from './client'
export type { ApiClientConfig, RequestOptions, HttpMethod } from './client'
export { ApiError, codeForStatus, messageForCode } from './error'
export { queryKeys, STALE_TIME_MS } from './queryKeys'
