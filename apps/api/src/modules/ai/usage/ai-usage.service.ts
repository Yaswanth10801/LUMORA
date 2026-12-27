import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import type { LlmProviderName, TokenUsage } from '../providers/llm-provider'

const MODEL_COST_PER_1K: Record<string, { input: number; output: number }> = {
  'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
  'gpt-4o': { input: 0.0025, output: 0.01 },
  'text-embedding-3-small': { input: 0.00002, output: 0 },
  'claude-3-5-haiku-20241022': { input: 0.0008, output: 0.004 },
  'claude-3-7-sonnet-20250219': { input: 0.003, output: 0.015 },
  'claude-3-opus-20240229': { input: 0.015, output: 0.075 },
  'mock-chat': { input: 0, output: 0 },
  'mock-embedding': { input: 0, output: 0 },
}

export interface UsageWrite {
  userId?: string
  tenantId: string
  provider: LlmProviderName
  model: string
  templateId?: string
  templateVersion?: number
  usage: TokenUsage
  cacheStatus: 'HIT' | 'MISS' | 'BYPASS'
  latencyMs: number
  retryCount: number
}

export interface AdminUsageReport {
  totalTokens: number
  totalCostUsd: number
  byModel: Record<string, { tokens: number; costUsd: number }>
  byTask: Record<string, { tokens: number; costUsd: number }>
  topUsers: { userId: string; tokens: number; costUsd: number }[]
}

@Injectable()
export class AiUsageService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: UsageWrite): Promise<void> {
    const cost = computeCost(input.model, input.usage)
    const isUuid = (val?: string): boolean =>
      typeof val === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val)

    const data: {
      userId?: string
      tenantId: string
      provider: LlmProviderName
      model: string
      templateId: string
      inputTokens: number
      outputTokens: number
      totalTokens: number
      costUsd: number
      cacheStatus: 'HIT' | 'MISS' | 'BYPASS'
      latencyMs: number
      retryCount: number
    } = {
      tenantId: input.tenantId,
      provider: input.provider,
      model: input.model,
      templateId: input.templateId ?? 'default',
      inputTokens: input.usage.inputTokens,
      outputTokens: input.usage.outputTokens,
      totalTokens: input.usage.inputTokens + input.usage.outputTokens,
      costUsd: cost,
      cacheStatus: input.cacheStatus,
      latencyMs: input.latencyMs,
      retryCount: input.retryCount,
    }

    try {
      if (input.userId && isUuid(input.userId)) {
        const userDelegate = (this.prisma as Partial<PrismaService>).user
        if (userDelegate) {
          const userExists = await userDelegate.findUnique({ where: { id: input.userId } })
          if (userExists) {
            data.userId = input.userId
          }
        } else {
          data.userId = input.userId
        }
      }
      await this.prisma.aiUsageRecord.create({ data })
    } catch (err) {
      console.warn('[AiUsageService Record Notice]', err)
    }
  }

  async usageByPeriod(
    tenantId: string,
    start: Date,
    end: Date,
  ): Promise<{ tokens: number; costUsd: number }> {
    const result = await this.prisma.aiUsageRecord.aggregate({
      where: { tenantId, createdAt: { gte: start, lt: end } },
      _sum: { totalTokens: true, costUsd: true },
    })

    return {
      tokens: result._sum.totalTokens ?? 0,
      costUsd: result._sum.costUsd ?? 0,
    }
  }

  async getAdminUsageReport(start?: Date, end?: Date): Promise<AdminUsageReport> {
    const where = {
      createdAt: {
        ...(start === undefined ? {} : { gte: start }),
        ...(end === undefined ? {} : { lt: end }),
      },
    }

    const records = await this.prisma.aiUsageRecord.findMany({
      where,
      select: {
        userId: true,
        model: true,
        templateId: true,
        totalTokens: true,
        costUsd: true,
      },
    })

    let totalTokens = 0
    let totalCostUsd = 0
    const byModel: Record<string, { tokens: number; costUsd: number }> = {}
    const byTask: Record<string, { tokens: number; costUsd: number }> = {}
    const userTotals = new Map<string, { tokens: number; costUsd: number }>()

    for (const record of records) {
      const cost = record.costUsd
      totalTokens += record.totalTokens
      totalCostUsd += cost

      // By model
      const modelEntry = byModel[record.model] ?? { tokens: 0, costUsd: 0 }
      modelEntry.tokens += record.totalTokens
      modelEntry.costUsd += cost
      byModel[record.model] = modelEntry

      // By task/template
      const taskKey = record.templateId
      const taskEntry = byTask[taskKey] ?? { tokens: 0, costUsd: 0 }
      taskEntry.tokens += record.totalTokens
      taskEntry.costUsd += cost
      byTask[taskKey] = taskEntry

      // By user
      if (record.userId) {
        const userEntry = userTotals.get(record.userId) ?? { tokens: 0, costUsd: 0 }
        userEntry.tokens += record.totalTokens
        userEntry.costUsd += cost
        userTotals.set(record.userId, userEntry)
      }
    }

    const topUsers = Array.from(userTotals.entries())
      .map(([userId, stats]) => ({ userId, ...stats }))
      .sort((a, b) => b.costUsd - a.costUsd)
      .slice(0, 20)

    return {
      totalTokens,
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      byModel,
      byTask,
      topUsers,
    }
  }
}

export function computeCost(model: string, usage: TokenUsage): number {
  const price = MODEL_COST_PER_1K[model] ?? { input: 0.001, output: 0.002 }
  return Number(
    ((usage.inputTokens / 1000) * price.input + (usage.outputTokens / 1000) * price.output).toFixed(
      6,
    ),
  )
}
