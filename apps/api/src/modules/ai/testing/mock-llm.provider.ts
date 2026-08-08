import { estimateTokens } from '../providers/http-json'

import type {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ChatStreamChunk,
  EmbeddingRequest,
  EmbeddingResponse,
  LlmProvider,
} from '../providers/llm-provider'

export class MockLlmProvider implements LlmProvider {
  readonly name = 'mock' as const

  chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    const last = request.messages.at(-1)?.content ?? ''
    const content =
      request.structuredOutput === undefined
        ? `mock:${last}`
        : JSON.stringify({ ok: true, answer: `mock:${last}` })

    return Promise.resolve({
      content,
      model: request.model ?? 'mock-chat',
      usage: {
        inputTokens: request.messages.reduce(
          (sum, message) => sum + estimateTokens(message.content),
          0,
        ),
        outputTokens: estimateTokens(content),
      },
      finishReason: 'stop',
    })
  }

  async *stream(request: ChatCompletionRequest): AsyncIterable<ChatStreamChunk> {
    const response = await this.chat(request)
    for (const delta of response.content.split(/(\s+)/).filter(Boolean)) {
      yield { delta }
    }
    yield {
      delta: '',
      ...(response.usage === undefined ? {} : { usage: response.usage }),
      ...(response.finishReason === undefined ? {} : { finishReason: response.finishReason }),
    }
  }

  embeddings(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    return Promise.resolve({
      model: request.model ?? 'mock-embedding',
      vectors: request.input.map((value) => vectorFor(value)),
      usage: {
        inputTokens: request.input.reduce((sum, text) => sum + estimateTokens(text), 0),
        outputTokens: 0,
      },
    })
  }
}

function vectorFor(value: string): number[] {
  const vector = [0, 0, 0, 0, 0]
  for (let index = 0; index < value.length; index += 1) {
    const slot = index % vector.length
    vector[slot] = (vector[slot] ?? 0) + value.charCodeAt(index) / 255
  }
  const length = Math.hypot(...vector) || 1
  return vector.map((item) => Number((item / length).toFixed(6)))
}
