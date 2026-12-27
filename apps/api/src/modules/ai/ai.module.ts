import { Module } from '@nestjs/common'

import { AiController } from './ai.controller'
import { AiService } from './ai.service'
import { AiCacheService } from './cache/ai-cache.service'
import { ConversationBudgeterService } from './conversation/conversation-budgeter.service'
import { ModelRouterService } from './model-router/model-router.service'
import { AiObservabilityService } from './observability/ai-observability.service'
import { ProviderCallService } from './providers/provider-call.service'
import { LlmProviderRegistry } from './providers/provider-registry.service'
import { AiQuotaService } from './quotas/ai-quota.service'
import { AiSafetyService } from './safety/ai-safety.service'
import { StructuredOutputService } from './structured-output.service'
import { PromptTemplateService } from './templates/prompt-template.service'
import { ToolRegistryService } from './tools/tool-registry.service'
import { AiUsageService } from './usage/ai-usage.service'
import { VectorStoreService } from './vector/vector-store.service'

@Module({
  controllers: [AiController],
  providers: [
    AiService,
    AiCacheService,
    AiObservabilityService,
    AiQuotaService,
    AiUsageService,
    LlmProviderRegistry,
    ProviderCallService,
    PromptTemplateService,
    StructuredOutputService,
    VectorStoreService,
    ModelRouterService,
    ConversationBudgeterService,
    ToolRegistryService,
    AiSafetyService,
  ],
  exports: [
    AiService,
    PromptTemplateService,
    VectorStoreService,
    ModelRouterService,
    ConversationBudgeterService,
    ToolRegistryService,
    AiSafetyService,
    AiUsageService,
    StructuredOutputService,
  ],
})
export class AiModule {}
