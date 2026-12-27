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

interface OpenRouterChatResponse {
  model: string
  choices: { message?: { content?: string }; finish_reason?: string }[]
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

interface OpenRouterEmbeddingResponse {
  model: string
  data: { embedding: number[] }[]
  usage?: { prompt_tokens?: number; total_tokens?: number }
}

export class OpenRouterProvider implements LlmProvider {
  readonly name = 'openrouter' as const

  async chat(
    request: ChatCompletionRequest,
    signal?: AbortSignal,
  ): Promise<ChatCompletionResponse> {
    const env = getEnv()
    const apiKey = env.OPENROUTER_API_KEY
    const requestedModel =
      env.AI_DEFAULT_CHAT_MODEL && env.AI_DEFAULT_CHAT_MODEL !== 'gemini-flash-latest'
        ? env.AI_DEFAULT_CHAT_MODEL
        : (request.model ?? 'meta-llama/llama-3.3-70b-instruct')

    // Automatically map short model names to OpenRouter namespace
    const model = requestedModel.includes('/')
      ? requestedModel
      : requestedModel.startsWith('claude')
        ? `anthropic/${requestedModel}`
        : requestedModel.startsWith('gpt')
          ? `openai/${requestedModel}`
          : requestedModel.startsWith('gemini')
            ? `google/${requestedModel}`
            : requestedModel

    const body = await postJson<OpenRouterChatResponse>(
      this.name,
      'https://openrouter.ai/api/v1/chat/completions',
      {
        authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://lumora.app',
        'X-Title': 'Lumora Learning OS',
      },
      {
        model,
        messages: request.messages,
        temperature: request.params?.temperature,
        max_tokens: request.params?.maxTokens ?? 4096,
      },
      signal,
    )

    const content = body.body.choices[0]?.message?.content ?? ''
    const inputTokens =
      body.body.usage?.prompt_tokens ?? estimateTokens(JSON.stringify(request.messages))
    const outputTokens = body.body.usage?.completion_tokens ?? estimateTokens(content)
    const finishReason = body.body.choices[0]?.finish_reason

    return {
      content,
      model: body.body.model,
      usage: { inputTokens, outputTokens },
      ...(finishReason !== undefined ? { finishReason } : {}),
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

  async embeddings(request: EmbeddingRequest, signal?: AbortSignal): Promise<EmbeddingResponse> {
    const env = getEnv()
    const apiKey = env.OPENROUTER_API_KEY
    const body = await postJson<OpenRouterEmbeddingResponse>(
      this.name,
      'https://openrouter.ai/api/v1/embeddings',
      {
        authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://lumora.app',
        'X-Title': 'Lumora Learning OS',
      },
      {
        model: request.model ?? 'openai/text-embedding-3-small',
        input: request.input,
      },
      signal,
    )

    return {
      vectors: body.body.data.map((item) => item.embedding),
      model: body.body.model,
      usage: {
        inputTokens:
          body.body.usage?.prompt_tokens ??
          request.input.reduce((sum, text) => sum + estimateTokens(text), 0),
        outputTokens: 0,
      },
    }
  }
}
