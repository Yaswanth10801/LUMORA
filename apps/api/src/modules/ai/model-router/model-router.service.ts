import { Injectable } from '@nestjs/common'

import { AiUnavailableError } from '../../../common/errors/app-error'

export type AiTask =
  | 'tutor.explain'
  | 'tutor.socratic'
  | 'tutor.hint'
  | 'curriculum.personalize'
  | 'curriculum.adapt'
  | 'content.rank'
  | 'content.summarize'
  | 'quiz.generate'
  | 'flashcard.generate'
  | 'analytics.report'
  | 'util.title'
  | 'util.classify'
  | 'util.extract'

export interface ModelPolicy {
  primary: string
  fallbacks: readonly string[]
  maxTokens: number
  temperature: number
  timeoutMs: number
}

const HAIKU_MODEL = 'claude-3-5-haiku-20241022'
const SONNET_MODEL = 'claude-3-7-sonnet-20250219'
const OPUS_MODEL = 'claude-3-opus-20240229'

const DEFAULT_POLICIES: Record<AiTask, ModelPolicy> = {
  'util.title': {
    primary: HAIKU_MODEL,
    fallbacks: ['gpt-4o-mini', 'mock-chat'],
    maxTokens: 100,
    temperature: 0.3,
    timeoutMs: 5000,
  },
  'util.classify': {
    primary: HAIKU_MODEL,
    fallbacks: ['gpt-4o-mini', 'mock-chat'],
    maxTokens: 200,
    temperature: 0.1,
    timeoutMs: 5000,
  },
  'util.extract': {
    primary: HAIKU_MODEL,
    fallbacks: ['gpt-4o-mini', 'mock-chat'],
    maxTokens: 500,
    temperature: 0.1,
    timeoutMs: 8000,
  },
  'content.rank': {
    primary: HAIKU_MODEL,
    fallbacks: ['gpt-4o-mini', 'mock-chat'],
    maxTokens: 400,
    temperature: 0.2,
    timeoutMs: 8000,
  },
  'content.summarize': {
    primary: HAIKU_MODEL,
    fallbacks: ['gpt-4o-mini', 'mock-chat'],
    maxTokens: 800,
    temperature: 0.3,
    timeoutMs: 10000,
  },
  'quiz.generate': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 1500,
    temperature: 0.4,
    timeoutMs: 15000,
  },
  'flashcard.generate': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 1200,
    temperature: 0.4,
    timeoutMs: 15000,
  },
  'tutor.explain': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 1500,
    temperature: 0.7,
    timeoutMs: 15000,
  },
  'tutor.socratic': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 1000,
    temperature: 0.7,
    timeoutMs: 12000,
  },
  'tutor.hint': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 600,
    temperature: 0.5,
    timeoutMs: 10000,
  },
  'curriculum.personalize': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 2500,
    temperature: 0.3,
    timeoutMs: 20000,
  },
  'curriculum.adapt': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 2000,
    temperature: 0.3,
    timeoutMs: 20000,
  },
  'analytics.report': {
    primary: SONNET_MODEL,
    fallbacks: [HAIKU_MODEL, 'gpt-4o', 'mock-chat'],
    maxTokens: 2000,
    temperature: 0.3,
    timeoutMs: 20000,
  },
}

@Injectable()
export class ModelRouterService {
  getPolicy(task: AiTask, escalate = false): ModelPolicy {
    const basePolicy = DEFAULT_POLICIES[task] as ModelPolicy | undefined
    if (basePolicy === undefined) {
      throw new AiUnavailableError(`No model policy configured for task '${task}'.`)
    }

    if (escalate) {
      return {
        ...basePolicy,
        primary: OPUS_MODEL,
        fallbacks: [basePolicy.primary, ...basePolicy.fallbacks],
      }
    }

    return basePolicy
  }

  resolveChain(task: AiTask, escalate = false): string[] {
    const policy = this.getPolicy(task, escalate)
    return [policy.primary, ...policy.fallbacks]
  }
}
