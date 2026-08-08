import { LlmProviderError, type LlmProviderName } from './llm-provider'

interface JsonResponse<T> {
  status: number
  body: T
}

export async function postJson<T>(
  provider: LlmProviderName,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<JsonResponse<T>> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      ...(signal === undefined ? {} : { signal }),
    })
  } catch (cause) {
    throw new LlmProviderError(provider, true, `${provider} request failed`, cause)
  }

  const raw = await response.text()
  const parsed = raw.length === 0 ? undefined : (JSON.parse(raw) as T)

  if (!response.ok) {
    throw new LlmProviderError(
      provider,
      response.status === 408 ||
        response.status === 409 ||
        response.status === 429 ||
        response.status >= 500,
      `${provider} returned ${String(response.status)}`,
      parsed,
    )
  }

  return { status: response.status, body: parsed as T }
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.trim().length / 4))
}
