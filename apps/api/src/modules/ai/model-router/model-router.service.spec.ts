import { describe, expect, it } from 'vitest'

import { ModelRouterService } from './model-router.service'

describe('ModelRouterService', () => {
  const service = new ModelRouterService()

  it('routes utility tasks to Haiku primary model', () => {
    const policy = service.getPolicy('util.title')
    expect(policy.primary).toContain('haiku')
    expect(policy.maxTokens).toBe(100)
    expect(policy.fallbacks).toContain('mock-chat')
  })

  it('routes tutor tasks to Sonnet primary model', () => {
    const policy = service.getPolicy('tutor.explain')
    expect(policy.primary).toContain('sonnet')
    expect(policy.temperature).toBe(0.7)
  })

  it('escalates to Opus model when escalate flag is true', () => {
    const policy = service.getPolicy('tutor.explain', true)
    expect(policy.primary).toContain('opus')
    expect(policy.fallbacks[0]).toContain('sonnet')
  })

  it('provides a complete fallback chain for execution', () => {
    const chain = service.resolveChain('quiz.generate')
    expect(chain.length).toBeGreaterThanOrEqual(3)
    expect(chain[0]).toContain('sonnet')
  })
})
