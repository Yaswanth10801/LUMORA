export type LlmProviderName = 'mock' | 'openai' | 'anthropic'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface TokenUsage {
  inputTokens: number
  outputTokens: number
}

export interface LlmParams {
  temperature?: number
  maxTokens?: number
}

export interface StructuredOutputOptions {
  name: string
  schema: Record<string, unknown>
}

export interface ChatCompletionRequest {
  messages: readonly ChatMessage[]
  model?: string
  params?: LlmParams
  structuredOutput?: StructuredOutputOptions
}

export interface ChatCompletionResponse {
  content: string
  model: string
  usage?: TokenUsage
  finishReason?: string
}

export interface ChatStreamChunk {
  delta: string
  usage?: TokenUsage
  finishReason?: string
}

export interface EmbeddingRequest {
  input: readonly string[]
  model?: string
}

export interface EmbeddingResponse {
  vectors: number[][]
  model: string
  usage?: TokenUsage
}

export interface LlmProvider {
  readonly name: LlmProviderName
  chat(request: ChatCompletionRequest, signal?: AbortSignal): Promise<ChatCompletionResponse>
  stream(request: ChatCompletionRequest, signal?: AbortSignal): AsyncIterable<ChatStreamChunk>
  embeddings(request: EmbeddingRequest, signal?: AbortSignal): Promise<EmbeddingResponse>
}

export class LlmProviderError extends Error {
  constructor(
    readonly provider: LlmProviderName,
    readonly retryable: boolean,
    message: string,
    readonly originalCause?: unknown,
  ) {
    super(message)
    this.name = 'LlmProviderError'
  }
}
