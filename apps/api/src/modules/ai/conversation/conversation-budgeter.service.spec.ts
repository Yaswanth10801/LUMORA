import { describe, expect, it } from 'vitest'

import { ConversationBudgeterService } from './conversation-budgeter.service'

describe('ConversationBudgeterService', () => {
  const service = new ConversationBudgeterService()

  it('assembles context prioritizing system prompt and current question', () => {
    const result = service.assembleContext({
      systemPrompt: 'You are Lumora tutor.',
      question: 'What is a closure in JS?',
    })

    expect(result.messages).toHaveLength(2)
    expect(result.messages[0]?.role).toBe('system')
    expect(result.messages[1]?.role).toBe('user')
    expect(result.estimatedTokens).toBeGreaterThan(0)
    expect(result.summarizeNeeded).toBe(false)
  })

  it('flags summarizeNeeded when conversation exceeds 20 messages', () => {
    const recentMessages: { role: 'user' | 'assistant'; content: string }[] = Array.from(
      { length: 22 },
      (_, index) => ({
        role: index % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${String(index)}`,
      }),
    )

    const result = service.assembleContext({
      systemPrompt: 'System',
      question: 'Next question',
      recentMessages,
    })

    expect(result.summarizeNeeded).toBe(true)
    // Only last 6 verbatim messages included
    expect(result.messages.length).toBeLessThanOrEqual(8)
  })

  it('truncates safely without cutting mid-sentence', () => {
    const longText =
      'First sentence. Second sentence is quite detailed. Third sentence explains everything clearly.'
    const truncated = service.truncateSafe(longText, 8)
    expect(truncated.endsWith('.')).toBe(true)
  })
})
