import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { loadEnv, resetEnvForTesting } from '../../config/env.config'
import { CacheService } from '../../infra/redis/cache.service'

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

import type { PrismaService } from '../../infra/prisma/prisma.service'
import type { RedisClient } from '../../infra/redis/redis.client'

const user = {
  id: 'c0ffee00-0000-4000-8000-000000000001',
  email: 'learner@example.com',
  name: null,
  displayName: null,
  bio: null,
  avatarUrl: null,
  role: 'LEARNER',
  onboardedAt: null,
  timezone: 'UTC',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
} as const

describe('AiService', () => {
  beforeEach(() => {
    resetEnvForTesting()
    Object.assign(process.env, {
      NODE_ENV: 'test',
      API_PORT: '3001',
      WEB_URL: 'http://localhost:5173',
      API_URL: 'http://localhost:3001',
      DATABASE_URL: 'postgresql://user:pw@host:6543/postgres',
      DIRECT_URL: 'postgresql://user:pw@host:5432/postgres',
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_ANON_KEY: 'anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
      SUPABASE_JWT_SECRET: 'jwt-secret',
      OPENROUTER_API_KEY: 'openrouter-key',
      REDIS_URL: 'rediss://default:pw@host:6379',
      RESEND_API_KEY: 'resend-key',
      AI_PROVIDER: 'mock',
    })
    loadEnv()
  })

  it('runs a template through the configured mock provider and records usage', async () => {
    const { service, prisma } = makeService()

    const response = await service.chat(user, {
      templateId: 'study.answer',
      templateVersion: 1,
      variables: { question: 'What is a closure?', level: 'beginner' },
      cache: false,
      bypassCache: false,
    })

    expect(response.provider).toBe('mock')
    expect(response.content).toContain('closure')
    expect(prisma.aiUsageRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          provider: 'mock',
          tenantId: user.id,
          templateId: 'study.answer',
          cacheStatus: 'MISS',
        }),
      }),
    )
  })

  it('serves deterministic calls from cache and still writes a usage trail', async () => {
    const { service, prisma } = makeService()
    const input = {
      templateId: 'study.answer',
      templateVersion: 1,
      variables: { question: 'Cache me', level: 'beginner' },
      cache: true,
      bypassCache: false,
    }

    await service.chat(user, input)
    const cached = await service.chat(user, input)

    expect(cached.cacheStatus).toBe('HIT')
    expect(prisma.aiUsageRecord.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ cacheStatus: 'HIT', totalTokens: 0 }),
      }),
    )
  })

  it('validates structured output against a schema', async () => {
    const { service } = makeService()

    await expect(
      service.structured(
        user,
        {
          templateId: 'study.answer',
          templateVersion: 1,
          variables: { question: 'Return JSON', level: 'beginner' },
          cache: false,
          bypassCache: false,
        },
        z.object({ ok: z.literal(true), answer: z.string() }),
      ),
    ).resolves.toEqual(expect.objectContaining({ ok: true }))
  })

  it('executes admin testTask endpoint with task routing', async () => {
    const { service } = makeService()

    const result = await service.testTask(
      user,
      'util.title',
      { message: 'How do promises work?' },
      false,
    )

    expect(result.provider).toBe('mock')
    expect(result.model).toBeDefined()
    expect(result.costUsd).toBeGreaterThanOrEqual(0)
  })
})

function makeService(): { service: AiService; prisma: MockPrisma } {
  const redis = {
    get: vi.fn<RedisClient['get']>().mockResolvedValue(null),
    set: vi.fn<RedisClient['set']>().mockResolvedValue(undefined),
    del: vi.fn<RedisClient['del']>().mockResolvedValue(0),
    scan: vi.fn<RedisClient['scan']>().mockResolvedValue([]),
    increment: vi.fn<RedisClient['increment']>().mockResolvedValue(1),
    ttl: vi.fn<RedisClient['ttl']>().mockResolvedValue(60),
    ping: vi.fn<RedisClient['ping']>().mockResolvedValue(true),
  }
  const store = new Map<string, string>()
  redis.get.mockImplementation((key: string) => Promise.resolve(store.get(key) ?? null))
  redis.set.mockImplementation((key: string, value: string) => {
    store.set(key, value)
    return Promise.resolve()
  })

  const prisma = {
    aiUsageRecord: {
      create: vi.fn().mockResolvedValue({}),
      aggregate: vi
        .fn()
        .mockResolvedValue({ _sum: { totalTokens: 0, costUsd: { toNumber: () => 0 } } }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    aiVector: {
      upsert: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([]),
    },
  } satisfies MockPrisma

  const usage = new AiUsageService(prisma as unknown as PrismaService)
  const service = new AiService(
    new PromptTemplateService(),
    new ProviderCallService(new LlmProviderRegistry()),
    new AiCacheService(new CacheService(redis)),
    usage,
    new AiQuotaService(redis, usage),
    new AiObservabilityService(),
    new StructuredOutputService(),
    new VectorStoreService(prisma as unknown as PrismaService),
    new ModelRouterService(),
    new ConversationBudgeterService(),
    new ToolRegistryService(),
    new AiSafetyService(),
  )

  return { service, prisma }
}

interface MockPrisma {
  aiUsageRecord: {
    create: ReturnType<typeof vi.fn>
    aggregate: ReturnType<typeof vi.fn>
    findMany: ReturnType<typeof vi.fn>
  }
  aiVector: {
    upsert: ReturnType<typeof vi.fn>
    findMany: ReturnType<typeof vi.fn>
  }
}
