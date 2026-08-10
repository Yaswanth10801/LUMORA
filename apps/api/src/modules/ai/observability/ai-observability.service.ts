import { Injectable, Logger } from '@nestjs/common'

import { getEnv } from '../../../config/env.config'

import type { LlmProviderName, TokenUsage } from '../providers/llm-provider'

export interface AiCallLog {
  provider: LlmProviderName
  model: string
  templateId?: string
  latencyMs: number
  usage?: TokenUsage
  cacheStatus: 'HIT' | 'MISS' | 'BYPASS'
  retryCount: number
  prompt?: unknown
  response?: unknown
}

@Injectable()
export class AiObservabilityService {
  private readonly logger = new Logger(AiObservabilityService.name)

  call(event: AiCallLog): void {
    const debugBodies = getEnv().AI_DEBUG_LOG_BODIES
    this.logger.log(
      JSON.stringify({
        event: 'ai.call',
        provider: event.provider,
        model: event.model,
        templateId: event.templateId,
        latencyMs: event.latencyMs,
        usage: event.usage,
        cacheStatus: event.cacheStatus,
        retryCount: event.retryCount,
        prompt: debugBodies ? event.prompt : '[redacted]',
        response: debugBodies ? event.response : '[redacted]',
      }),
    )
  }
}
