import { Injectable } from '@nestjs/common'

import { getEnv } from '../../../config/env.config'
import { MockLlmProvider } from '../testing/mock-llm.provider'

import { AnthropicProvider } from './anthropic.provider'
import { GeminiProvider } from './gemini.provider'
import { OpenAiProvider } from './openai.provider'
import { OpenRouterProvider } from './openrouter.provider'

import type { LlmProvider, LlmProviderName } from './llm-provider'

@Injectable()
export class LlmProviderRegistry {
  private readonly providers = new Map<LlmProviderName, LlmProvider>([
    ['mock', new MockLlmProvider()],
    ['openai', new OpenAiProvider()],
    ['anthropic', new AnthropicProvider()],
    ['gemini', new GeminiProvider()],
    ['openrouter', new OpenRouterProvider()],
  ])

  get(name: LlmProviderName = getEnv().AI_PROVIDER): LlmProvider {
    const provider = this.providers.get(name)
    if (provider === undefined) {
      throw new Error(`Unknown LLM provider: ${name}`)
    }
    return provider
  }

  defaultProvider(): LlmProvider {
    return this.get(getEnv().AI_PROVIDER)
  }
}
