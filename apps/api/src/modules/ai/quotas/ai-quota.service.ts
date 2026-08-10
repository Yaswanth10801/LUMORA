import { Inject, Injectable } from '@nestjs/common'

import {
  AiBudgetExceededError,
  RateLimitError,
  ValidationError,
} from '../../../common/errors/app-error'
import { getEnv } from '../../../config/env.config'
import { REDIS_CLIENT, type RedisClient } from '../../../infra/redis/redis.client'
import { AiUsageService } from '../usage/ai-usage.service'

const DAILY_USER_COST_LIMIT_USD = 1.0
const MONTHLY_USER_COST_LIMIT_USD = 10.0
const SINGLE_REQUEST_TOKEN_LIMIT = 30000

@Injectable()
export class AiQuotaService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: RedisClient,
    private readonly usage: AiUsageService,
  ) {}

  async checkRequestQuota(userId: string, tenantId: string): Promise<void> {
    const user = await this.redis.increment(`ai:quota:req:user:${userId}:${dayKey()}`, 86_400)
    const tenant = await this.redis.increment(`ai:quota:req:tenant:${tenantId}:${dayKey()}`, 86_400)

    if ((user ?? 0) > 200 || (tenant ?? 0) > 1_000) {
      throw new RateLimitError('AI request rate limit exceeded. Try again shortly.', {
        scope: 'ai-request',
      })
    }

    // Check user daily spend
    const now = new Date()
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const dayEnd = new Date(dayStart.getTime() + 86_400_000)
    const dailySpend = await this.usage.usageByPeriod(userId, dayStart, dayEnd)

    if (dailySpend.costUsd >= DAILY_USER_COST_LIMIT_USD) {
      throw new AiBudgetExceededError(
        'Daily AI limit reached ($1.00/day). Please try again tomorrow.',
        {
          scope: 'ai-daily-user-limit',
        },
      )
    }

    // Check user monthly spend
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
    const monthlySpend = await this.usage.usageByPeriod(userId, monthStart, monthEnd)

    if (monthlySpend.costUsd >= MONTHLY_USER_COST_LIMIT_USD) {
      throw new AiBudgetExceededError(
        'Monthly AI limit reached ($10.00/month). Upgrade your plan to continue.',
        {
          scope: 'ai-monthly-user-limit',
        },
      )
    }

    // Check platform monthly USD budget guard
    const platformBudgetUsd = parseFloat(process.env.AI_MONTHLY_BUDGET_USD ?? '500')
    const platformSpend = await this.usage.usageByPeriod(tenantId, monthStart, monthEnd)

    if (platformSpend.costUsd >= platformBudgetUsd) {
      throw new AiBudgetExceededError(
        'Platform monthly AI budget exceeded. All AI features are temporarily paused.',
        {
          scope: 'ai-platform-monthly-budget',
        },
      )
    }
  }

  async checkTokenQuota(tenantId: string, tokens: number): Promise<void> {
    if (tokens > SINGLE_REQUEST_TOKEN_LIMIT) {
      throw new ValidationError({
        tokens: `Single request token count (${String(tokens)}) exceeds limit of ${String(SINGLE_REQUEST_TOKEN_LIMIT)}.`,
      })
    }

    const now = new Date()
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
    const used = await this.usage.usageByPeriod(tenantId, start, end)

    if (used.tokens + tokens > getEnv().AI_MONTHLY_TOKEN_QUOTA) {
      throw new AiBudgetExceededError("You've used all AI tokens for this billing period.", {
        scope: 'ai-token-quota',
      })
    }
  }
}

function dayKey(): string {
  return new Date().toISOString().slice(0, 10)
}
