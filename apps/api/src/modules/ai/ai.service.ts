import { Injectable } from '@nestjs/common'
import { z } from 'zod'

import { getEnv } from '../../config/env.config'

import { AiCacheService } from './cache/ai-cache.service'
import { ConversationBudgeterService } from './conversation/conversation-budgeter.service'
import { ModelRouterService, type AiTask } from './model-router/model-router.service'
import { AiObservabilityService } from './observability/ai-observability.service'
import { estimateTokens } from './providers/http-json'
import { ProviderCallService } from './providers/provider-call.service'
import { AiQuotaService } from './quotas/ai-quota.service'
import { AiSafetyService } from './safety/ai-safety.service'
import { StructuredOutputService } from './structured-output.service'
import { PromptTemplateService } from './templates/prompt-template.service'
import { ToolRegistryService } from './tools/tool-registry.service'
import { AiUsageService, computeCost, type AdminUsageReport } from './usage/ai-usage.service'
import { VectorStoreService } from './vector/vector-store.service'

import type { AiChatInput, AiChatResponse } from './ai.contract'
import type { ChatCompletionResponse, ChatStreamChunk, TokenUsage } from './providers/llm-provider'
import type { AuthenticatedUser } from '../../common/authenticated-request'

interface CallContext {
  userId: string
  tenantId: string
}

interface CachedChat {
  content: string
  model: string
  provider: string
}

export interface AdminTestTaskResult {
  content: string
  model: string
  provider: string
  tokens: TokenUsage
  costUsd: number
  latencyMs: number
}

@Injectable()
export class AiService {
  constructor(
    private readonly templates: PromptTemplateService,
    private readonly providerCalls: ProviderCallService,
    private readonly cache: AiCacheService,
    private readonly usage: AiUsageService,
    private readonly quotas: AiQuotaService,
    private readonly observability: AiObservabilityService,
    private readonly structuredOutput: StructuredOutputService,
    private readonly vectors: VectorStoreService,
    readonly modelRouter: ModelRouterService,
    readonly conversationBudgeter: ConversationBudgeterService,
    readonly toolRegistry: ToolRegistryService,
    readonly safety: AiSafetyService,
  ) {}

  async chat(user: AuthenticatedUser, input: AiChatInput): Promise<AiChatResponse> {
    const context = contextFor(user)
    await this.quotas.checkRequestQuota(context.userId, context.tenantId)

    this.safety.validateInput(JSON.stringify(input.variables))

    const rendered = this.templates.render(input.templateId, input.templateVersion, input.variables)
    const key = this.cache.key({
      templateId: rendered.templateId,
      templateVersion: rendered.templateVersion,
      variables: rendered.variables,
      model: input.model ?? getEnv().AI_DEFAULT_CHAT_MODEL,
      params: { temperature: input.temperature, maxTokens: input.maxTokens },
    })

    if (input.cache && !input.bypassCache) {
      const cached = await this.cache.get<CachedChat>(key)
      if (cached !== undefined) {
        await this.record({
          context,
          provider: cached.provider,
          model: cached.model,
          templateId: rendered.templateId,
          templateVersion: rendered.templateVersion,
          usage: { inputTokens: 0, outputTokens: 0 },
          cacheStatus: 'HIT',
          latencyMs: 0,
          retryCount: 0,
          prompt: rendered.messages,
          response: cached.content,
        })
        return { ...cached, cacheStatus: 'HIT' }
      }
    }

    const start = Date.now()
    const result = await this.providerCalls.call((provider) =>
      provider.chat({
        messages: rendered.messages,
        ...(input.model === undefined ? {} : { model: input.model }),
        params: paramsFor(input),
      }),
    )

    const response = result.value
    const usage = usageOrEstimate(
      rendered.messages.map((message) => message.content).join('\n'),
      response,
    )
    await this.quotas.checkTokenQuota(context.tenantId, usage.inputTokens + usage.outputTokens)
    const sanitizedContent = this.safety.sanitizeOutput(response.content)

    await this.record({
      context,
      provider: result.provider,
      model: response.model,
      templateId: rendered.templateId,
      templateVersion: rendered.templateVersion,
      usage,
      cacheStatus: input.bypassCache ? 'BYPASS' : 'MISS',
      latencyMs: Date.now() - start,
      retryCount: result.retryCount,
      prompt: rendered.messages,
      response: sanitizedContent,
    })

    const payload = { content: sanitizedContent, model: response.model, provider: result.provider }
    if (input.cache && !input.bypassCache) await this.cache.set(key, payload)
    return { ...payload, cacheStatus: input.bypassCache ? 'BYPASS' : 'MISS' }
  }

  async testTask(
    user: AuthenticatedUser,
    task: AiTask,
    variables: Record<string, unknown>,
    escalate = false,
  ): Promise<AdminTestTaskResult> {
    const context = contextFor(user)
    await this.quotas.checkRequestQuota(context.userId, context.tenantId)

    this.safety.validateInput(JSON.stringify(variables))
    const policy = this.modelRouter.getPolicy(task, escalate)
    const rendered = this.templates.render(task, undefined, variables)

    const start = Date.now()
    const result = await this.providerCalls.call((provider) =>
      provider.chat({
        messages: rendered.messages,
        model: policy.primary,
        params: { maxTokens: policy.maxTokens, temperature: policy.temperature },
      }),
    )

    const latencyMs = Date.now() - start
    const response = result.value
    const usage = usageOrEstimate(rendered.messages.map((m) => m.content).join('\n'), response)
    await this.quotas.checkTokenQuota(context.tenantId, usage.inputTokens + usage.outputTokens)

    const sanitizedContent = this.safety.sanitizeOutput(response.content)
    const costUsd = computeCost(response.model, usage)

    await this.record({
      context,
      provider: result.provider,
      model: response.model,
      templateId: task,
      templateVersion: rendered.templateVersion,
      usage,
      cacheStatus: 'BYPASS',
      latencyMs,
      retryCount: result.retryCount,
      prompt: rendered.messages,
      response: sanitizedContent,
    })

    return {
      content: sanitizedContent,
      model: response.model,
      provider: result.provider,
      tokens: usage,
      costUsd,
      latencyMs,
    }
  }

  async *stream(
    user: AuthenticatedUser,
    input: AiChatInput,
    signal?: AbortSignal,
  ): AsyncIterable<ChatStreamChunk> {
    const context = contextFor(user)
    await this.quotas.checkRequestQuota(context.userId, context.tenantId)

    this.safety.validateInput(JSON.stringify(input.variables))
    const rendered = this.templates.render(input.templateId, input.templateVersion, input.variables)
    const start = Date.now()
    let content = ''
    let usage: TokenUsage | undefined
    const result = await this.providerCalls.call((provider) =>
      Promise.resolve(
        provider.stream(
          {
            messages: rendered.messages,
            ...(input.model === undefined ? {} : { model: input.model }),
            params: paramsFor(input),
          },
          signal,
        ),
      ),
    )

    try {
      for await (const chunk of result.value) {
        content += chunk.delta
        if (chunk.usage !== undefined) usage = chunk.usage
        yield chunk
      }
    } finally {
      const finalUsage = usage ?? {
        inputTokens: estimateTokens(rendered.messages.map((message) => message.content).join('\n')),
        outputTokens: estimateTokens(content),
      }
      await this.quotas.checkTokenQuota(
        context.tenantId,
        finalUsage.inputTokens + finalUsage.outputTokens,
      )
      await this.record({
        context,
        provider: result.provider,
        model: input.model ?? getEnv().AI_DEFAULT_CHAT_MODEL,
        templateId: rendered.templateId,
        templateVersion: rendered.templateVersion,
        usage: finalUsage,
        cacheStatus: 'BYPASS',
        latencyMs: Date.now() - start,
        retryCount: result.retryCount,
        prompt: rendered.messages,
        response: this.safety.sanitizeOutput(content),
      })
    }
  }

  async structured<T extends z.ZodType>(
    user: AuthenticatedUser,
    input: AiChatInput,
    schema: T,
  ): Promise<z.infer<T>> {
    const context = contextFor(user)
    await this.quotas.checkRequestQuota(context.userId, context.tenantId)
    const rendered = this.templates.render(input.templateId, input.templateVersion, input.variables)
    const response = await this.structuredCall(context, input, rendered.messages, schema)
    try {
      return this.structuredOutput.parse(schema, response.content) as z.infer<T>
    } catch {
      const repaired = await this.structuredCall(
        context,
        input,
        [
          ...rendered.messages,
          {
            role: 'user',
            content:
              'Repair the previous response so it is valid JSON matching the requested schema.',
          },
        ],
        schema,
      )
      return this.structuredOutput.parse(schema, repaired.content) as z.infer<T>
    }
  }

  async embedAndStore(input: {
    user: AuthenticatedUser
    namespace: string
    externalId: string
    text: string
    metadata?: unknown
  }): Promise<void> {
    const context = contextFor(input.user)
    const result = await this.providerCalls.call((provider) =>
      provider.embeddings({ input: [input.text], model: getEnv().AI_DEFAULT_EMBEDDING_MODEL }),
    )
    const embedding = result.value.vectors[0] ?? []
    await this.vectors.upsert({
      tenantId: context.tenantId,
      namespace: input.namespace,
      externalId: input.externalId,
      userId: context.userId,
      model: result.value.model,
      embedding,
      metadata: input.metadata,
    })
    await this.record({
      context,
      provider: result.provider,
      model: result.value.model,
      usage: result.value.usage ?? { inputTokens: estimateTokens(input.text), outputTokens: 0 },
      cacheStatus: 'BYPASS',
      latencyMs: 0,
      retryCount: result.retryCount,
      prompt: '[embedding]',
      response: '[vector]',
    })
  }

  usageByPeriod(
    tenantId: string,
    start: Date,
    end: Date,
  ): Promise<{ tokens: number; costUsd: number }> {
    return this.usage.usageByPeriod(tenantId, start, end)
  }

  getAdminUsageReport(start?: Date, end?: Date): Promise<AdminUsageReport> {
    return this.usage.getAdminUsageReport(start, end)
  }

  private async record(input: {
    context: CallContext
    provider: string
    model: string
    templateId?: string
    templateVersion?: number
    usage: TokenUsage
    cacheStatus: 'HIT' | 'MISS' | 'BYPASS'
    latencyMs: number
    retryCount: number
    prompt: unknown
    response: unknown
  }): Promise<void> {
    await this.usage.record({
      userId: input.context.userId,
      tenantId: input.context.tenantId,
      provider: input.provider as 'mock' | 'openai' | 'anthropic',
      model: input.model,
      ...(input.templateId === undefined ? {} : { templateId: input.templateId }),
      ...(input.templateVersion === undefined ? {} : { templateVersion: input.templateVersion }),
      usage: input.usage,
      cacheStatus: input.cacheStatus,
      latencyMs: input.latencyMs,
      retryCount: input.retryCount,
    })
    this.observability.call({
      provider: input.provider as 'mock' | 'openai' | 'anthropic',
      model: input.model,
      ...(input.templateId === undefined ? {} : { templateId: input.templateId }),
      latencyMs: input.latencyMs,
      usage: input.usage,
      cacheStatus: input.cacheStatus,
      retryCount: input.retryCount,
      prompt: input.prompt,
      response: input.response,
    })
  }

  private async structuredCall(
    context: CallContext,
    input: AiChatInput,
    messages: { role: 'system' | 'user'; content: string }[],
    schema: z.ZodType,
  ): Promise<ChatCompletionResponse> {
    const start = Date.now()
    const result = await this.providerCalls.call((provider) =>
      provider.chat({
        messages,
        ...(input.model === undefined ? {} : { model: input.model }),
        params: paramsFor(input),
        structuredOutput: { name: 'structured_response', schema: schemaToJsonShape(schema) },
      }),
    )
    const usage = usageOrEstimate(
      messages.map((message) => message.content).join('\n'),
      result.value,
    )
    await this.quotas.checkTokenQuota(context.tenantId, usage.inputTokens + usage.outputTokens)
    await this.record({
      context,
      provider: result.provider,
      model: result.value.model,
      templateId: input.templateId,
      templateVersion: input.templateVersion,
      usage,
      cacheStatus: 'BYPASS',
      latencyMs: Date.now() - start,
      retryCount: result.retryCount,
      prompt: messages,
      response: result.value.content,
    })
    return result.value
  }
}

function contextFor(user: AuthenticatedUser): CallContext {
  return { userId: user.id, tenantId: user.id }
}

function usageOrEstimate(prompt: string, response: ChatCompletionResponse): TokenUsage {
  if (response.usage !== undefined) return response.usage
  return {
    inputTokens: estimateTokens(prompt),
    outputTokens: estimateTokens(response.content),
  }
}

function paramsFor(input: AiChatInput): { temperature?: number; maxTokens?: number } {
  const result: { temperature?: number; maxTokens?: number } = {}
  if (input.temperature !== undefined) result.temperature = input.temperature
  if (input.maxTokens !== undefined) result.maxTokens = input.maxTokens
  return result
}

function schemaToJsonShape(schema: z.ZodType): Record<string, unknown> {
  if (schema instanceof z.ZodObject) {
    const properties: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(schema.shape)) {
      properties[key] = schemaToJsonShape(value as z.ZodType)
    }
    return { type: 'object', properties }
  }
  if (schema instanceof z.ZodString) return { type: 'string' }
  if (schema instanceof z.ZodNumber) return { type: 'number' }
  if (schema instanceof z.ZodBoolean) return { type: 'boolean' }
  if (schema instanceof z.ZodArray)
    return { type: 'array', items: schemaToJsonShape((schema as z.ZodArray<z.ZodType>).element) }
  return { type: 'string' }
}
