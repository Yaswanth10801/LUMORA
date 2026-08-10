import { createHash } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { getEnv } from '../../../config/env.config'
import { CacheService } from '../../../infra/redis/cache.service'

@Injectable()
export class AiCacheService {
  constructor(private readonly cache: CacheService) {}

  key(input: unknown): string {
    return `ai:${createHash('sha256').update(JSON.stringify(input)).digest('hex')}`
  }

  async get<T>(key: string): Promise<T | undefined> {
    return this.cache.get<T>(key)
  }

  async set(key: string, value: unknown): Promise<void> {
    await this.cache.set(key, value, getEnv().AI_CACHE_TTL_SECONDS)
  }
}
