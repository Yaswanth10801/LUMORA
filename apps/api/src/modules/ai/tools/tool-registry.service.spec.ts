import { describe, expect, it } from 'vitest'

import { ToolRegistryService } from './tool-registry.service'

describe('ToolRegistryService', () => {
  const registry = new ToolRegistryService()

  it('lists registered tools', () => {
    const tools = registry.list()
    expect(tools.length).toBeGreaterThanOrEqual(7)
    expect(tools.map((t) => t.name)).toContain('get_learner_progress')
  })

  it('executes a tool with valid arguments and injects trusted ctx.userId', async () => {
    const result = (await registry.execute(
      'get_learner_progress',
      { skillSlug: 'typescript' },
      { userId: 'user-123', tenantId: 'tenant-456' },
    )) as { userId: string; skillSlug: string; masteryLevel: number }

    expect(result.userId).toBe('user-123')
    expect(result.skillSlug).toBe('typescript')
  })

  it('rejects invalid arguments with ValidationError', async () => {
    await expect(
      registry.execute(
        'get_learner_progress',
        { invalid: 123 },
        { userId: 'user-123', tenantId: 'tenant-456' },
      ),
    ).rejects.toThrow()
  })
})
