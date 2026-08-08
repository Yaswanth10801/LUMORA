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

interface OpenAiChatResponse {
  model: string
  choices: { message?: { content?: string }; finish_reason?: string }[]
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

interface OpenAiEmbeddingResponse {
  model: string
  data: { embedding: number[] }[]
  usage?: { prompt_tokens?: number; total_tokens?: number }
}

export class OpenAiProvider implements LlmProvider {
  readonly name = 'openai' as const

  async chat(
    request: ChatCompletionRequest,
    signal?: AbortSignal,
  ): Promise<ChatCompletionResponse> {
    const env = getEnv()
    const body = await postJson<OpenAiChatResponse>(
      this.name,
      'https://api.openai.com/v1/chat/completions',
      { authorization: `Bearer ${env.OPENAI_API_KEY ?? env.OPENROUTER_API_KEY}` },
      {
        model: request.model ?? env.AI_DEFAULT_CHAT_MODEL,
        messages: request.messages,
        temperature: request.params?.temperature,
        max_tokens: request.params?.maxTokens,
        ...(request.structuredOutput === undefined
          ? {}
          : {
              response_format: {
                type: 'json_schema',
                json_schema: {
                  name: request.structuredOutput.name,
                  schema: request.structuredOutput.schema,
                },
              },
            }),
      },
      signal,
    )

    const content = body.body.choices[0]?.message?.content ?? ''
    return {
      content,
      model: body.body.model,
      usage: {
        inputTokens:
          body.body.usage?.prompt_tokens ?? estimateTokens(JSON.stringify(request.messages)),
        outputTokens: body.body.usage?.completion_tokens ?? estimateTokens(content),
      },
      ...(body.body.choices[0]?.finish_reason === undefined
        ? {}
        : { finishReason: body.body.choices[0].finish_reason }),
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
    const body = await postJson<OpenAiEmbeddingResponse>(
      this.name,
      'https://api.openai.com/v1/embeddings',
      { authorization: `Bearer ${env.OPENAI_API_KEY ?? env.OPENROUTER_API_KEY}` },
      { model: request.model ?? env.AI_DEFAULT_EMBEDDING_MODEL, input: request.input },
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
