import { getEnv } from '../../../config/env.config'

import { estimateTokens, postJson } from './http-json'

import type {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ChatStreamChunk,
  EmbeddingRequest,
  EmbeddingResponse,
  LlmProvider,
} from './llm-provider'

interface AnthropicResponse {
  model: string
  content: { type: string; text?: string }[]
  stop_reason?: string
  usage?: { input_tokens?: number; output_tokens?: number }
}

export class AnthropicProvider implements LlmProvider {
  readonly name = 'anthropic' as const

  async chat(
    request: ChatCompletionRequest,
    signal?: AbortSignal,
  ): Promise<ChatCompletionResponse> {
    const env = getEnv()
    const system = request.messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n')
    const messages = request.messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({ role: message.role, content: message.content }))

    const body = await postJson<AnthropicResponse>(
      this.name,
      'https://api.anthropic.com/v1/messages',
      {
        'x-api-key': env.ANTHROPIC_API_KEY ?? '',
        'anthropic-version': '2023-06-01',
      },
      {
        model: request.model ?? 'claude-3-5-haiku-latest',
        max_tokens: request.params?.maxTokens ?? 1024,
        temperature: request.params?.temperature,
        ...(system.length === 0 ? {} : { system }),
        messages,
      },
      signal,
    )

    const content = body.body.content
      .map((part) => (part.type === 'text' ? (part.text ?? '') : ''))
      .join('')

    return {
      content,
      model: body.body.model,
      usage: {
        inputTokens:
          body.body.usage?.input_tokens ?? estimateTokens(JSON.stringify(request.messages)),
        outputTokens: body.body.usage?.output_tokens ?? estimateTokens(content),
      },
      ...(body.body.stop_reason === undefined ? {} : { finishReason: body.body.stop_reason }),
    }
  }

  async *stream(
    request: ChatCompletionRequest,
    signal?: AbortSignal,
  ): AsyncIterable<ChatStreamChunk> {
    const response = await this.chat(request, signal)
    yield {
      delta: response.content,
      ...(response.usage === undefined ? {} : { usage: response.usage }),
      ...(response.finishReason === undefined ? {} : { finishReason: response.finishReason }),
    }
  }

  embeddings(_request: EmbeddingRequest, _signal?: AbortSignal): Promise<EmbeddingResponse> {
    return Promise.reject(
      new Error(
        'Anthropic adapter does not provide embeddings; configure an embedding-capable fallback.',
      ),
    )
  }
}
