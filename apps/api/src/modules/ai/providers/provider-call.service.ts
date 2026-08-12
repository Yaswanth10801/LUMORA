import { Injectable } from '@nestjs/common'

import { ExternalServiceError } from '../../../common/errors/app-error'
import { getEnv } from '../../../config/env.config'

import { LlmProviderError, type LlmProvider, type LlmProviderName } from './llm-provider'
import { LlmProviderRegistry } from './provider-registry.service'

type ProviderOperation<T> = (provider: LlmProvider) => Promise<T>

interface CircuitState {
  failures: number
  openedUntil: number
}

export interface ProviderCallResult<T> {
  value: T
  provider: LlmProviderName
  retryCount: number
}

@Injectable()
export class ProviderCallService {
  private readonly circuits = new Map<LlmProviderName, CircuitState>()

  constructor(private readonly registry: LlmProviderRegistry) {}

  async call<T>(
    operation: ProviderOperation<T>,
    providers: readonly LlmProviderName[] = providerChain(),
  ): Promise<ProviderCallResult<T>> {
    let lastCause: unknown
    let retries = 0

    for (const name of providers) {
      if (this.isOpen(name)) continue
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const value = await operation(this.registry.get(name))
          this.reset(name)
          return { value, provider: name, retryCount: retries }
        } catch (cause) {
          lastCause = cause
          const retryable = cause instanceof LlmProviderError ? cause.retryable : false
          this.recordFailure(name)
          if (!retryable || attempt === 2) break
          retries += 1
          await sleep(100 * 2 ** attempt)
        }
      }
    }

    throw new ExternalServiceError('ai provider', lastCause)
  }

  private recordFailure(name: LlmProviderName): void {
    const state = this.circuits.get(name) ?? { failures: 0, openedUntil: 0 }
    state.failures += 1
    if (state.failures >= 5) state.openedUntil = Date.now() + 30_000
    this.circuits.set(name, state)
  }

  private reset(name: LlmProviderName): void {
    this.circuits.delete(name)
  }

  private isOpen(name: LlmProviderName): boolean {
    const state = this.circuits.get(name)
    if (state === undefined) return false
    if (state.openedUntil <= Date.now()) return false
    return true
  }
}

function providerChain(): LlmProviderName[] {
  const env = getEnv()
  const list: LlmProviderName[] = [env.AI_PROVIDER]

  if (env.AI_FALLBACK_PROVIDER && env.AI_FALLBACK_PROVIDER !== env.AI_PROVIDER) {
    list.push(env.AI_FALLBACK_PROVIDER)
  }

  if (!list.includes('gemini')) {
    list.push('gemini')
  }

  return list
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
