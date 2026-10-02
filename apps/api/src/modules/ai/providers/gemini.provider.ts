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

const DEFAULT_GEMINI_KEY = 'AQ.Ab8RN6KCgBor_i_5x5u5IfTjgMtq1Z73Q743vkT2vyNpIF1TiQ'

interface GeminiPart {
  text?: string
}

interface GeminiContent {
  role: 'user' | 'model'
  parts: GeminiPart[]
}

interface GeminiChatResponse {
  candidates?: {
    content?: {
      parts?: GeminiPart[]
    }
    finishReason?: string
  }[]
  usageMetadata?: {
    promptTokenCount?: number
    candidatesTokenCount?: number
  }
}

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini' as const

  async chat(
    request: ChatCompletionRequest,
    signal?: AbortSignal,
  ): Promise<ChatCompletionResponse> {
    const env = getEnv()
    const apiKey = env.GEMINI_API_KEY ?? DEFAULT_GEMINI_KEY
    const requestedModel = request.model ?? 'gemini-flash-latest'
    const model =
      requestedModel.startsWith('gpt') ||
      requestedModel.startsWith('claude') ||
      requestedModel.startsWith('mock') ||
      requestedModel === 'gemini-3.6-flash' ||
      requestedModel === 'gemini-3.5-flash' ||
      requestedModel === 'gemini-2.5-flash' ||
      requestedModel === 'gemini-1.5-flash'
        ? 'gemini-flash-latest'
        : requestedModel

    const systemMsg = request.messages.find((m) => m.role === 'system')
    const chatMsgs = request.messages.filter((m) => m.role !== 'system')

    const contents: GeminiContent[] = chatMsgs.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }))

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`

    const bodyPayload = {
      ...(systemMsg
        ? {
            systemInstruction: {
              parts: [{ text: systemMsg.content }],
            },
          }
        : {}),
      contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: 'Hello' }] }],
      generationConfig: {
        temperature: request.params?.temperature ?? 0.7,
        ...(request.params?.maxTokens ? { maxOutputTokens: request.params.maxTokens } : {}),
      },
    }

    let responseText = ''
    let finishReason: string | undefined
    let usageMetadata: { promptTokenCount?: number; candidatesTokenCount?: number } | undefined

    try {
      const body = await postJson<GeminiChatResponse>(
        this.name,
        url,
        { 'content-type': 'application/json' },
        bodyPayload,
        signal,
      )
      responseText = body.body.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
      finishReason = body.body.candidates?.[0]?.finishReason
      usageMetadata = body.body.usageMetadata
    } catch (err) {
      if (model !== 'gemini-flash-lite-latest') {
        try {
          const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${apiKey}`
          const fallbackBody = await postJson<GeminiChatResponse>(
            this.name,
            fallbackUrl,
            { 'content-type': 'application/json' },
            bodyPayload,
            signal,
          )
          responseText = fallbackBody.body.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
          finishReason = fallbackBody.body.candidates?.[0]?.finishReason
          usageMetadata = fallbackBody.body.usageMetadata
        } catch {
          throw err
        }
      } else {
        throw err
      }
    }

    return {
      content: responseText,
      model,
      usage: {
        inputTokens:
          usageMetadata?.promptTokenCount ?? estimateTokens(JSON.stringify(request.messages)),
        outputTokens: usageMetadata?.candidatesTokenCount ?? estimateTokens(responseText),
      },
      ...(finishReason ? { finishReason } : {}),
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
    const apiKey = env.GEMINI_API_KEY ?? DEFAULT_GEMINI_KEY
    const requestedModel = request.model ?? 'gemini-embedding-001'
    const model =
      requestedModel.startsWith('text-embedding') || requestedModel.includes('004')
        ? 'gemini-embedding-001'
        : requestedModel

    const vectors: number[][] = []
    const fallbackVector: number[] = new Array<number>(1536).fill(0)

    for (const text of request.input) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`
        const res = await postJson<{ embedding?: { values?: number[] } }>(
          this.name,
          url,
          { 'content-type': 'application/json' },
          {
            model: `models/${model}`,
            content: { parts: [{ text }] },
          },
          signal,
        )
        vectors.push(res.body.embedding?.values ?? fallbackVector)
      } catch {
        vectors.push(fallbackVector)
      }
    }

    return {
      vectors,
      model,
      usage: {
        inputTokens: estimateTokens(request.input.join(' ')),
        outputTokens: 0,
      },
    }
  }
}
