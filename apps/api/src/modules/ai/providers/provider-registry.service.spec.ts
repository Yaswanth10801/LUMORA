import { describe, expect, it } from 'vitest'

import { LlmProviderRegistry } from './provider-registry.service'

describe('LlmProviderRegistry', () => {
  it('resolves a provider by name without importing a vendor SDK at the call site', async () => {
    const provider = new LlmProviderRegistry().get('mock')
    const response = await provider.chat({ messages: [{ role: 'user', content: 'hello' }] })

    expect(provider.name).toBe('mock')
    expect(response.content).toBe('mock:hello')
  })
})
