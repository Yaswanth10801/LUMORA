import { Injectable } from '@nestjs/common'

import { estimateTokens } from '../providers/http-json'

export interface ConversationMessage {
  id?: string
  role: 'system' | 'user' | 'assistant'
  content: string
  createdAt?: Date
}

export interface ContextAssemblyInput {
  systemPrompt: string
  ragContext?: string
  question: string
  recentMessages?: ConversationMessage[]
  memories?: string[]
  olderSummary?: string
  maxTokenBudget?: number
}

export interface AssembledContext {
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
  estimatedTokens: number
  summarizeNeeded: boolean
  droppedItems: string[]
}

const DEFAULT_TOKEN_BUDGET = 4000
const MAX_VERBATIM_RECENT_MESSAGES = 6

@Injectable()
export class ConversationBudgeterService {
  assembleContext(input: ContextAssemblyInput): AssembledContext {
    const budget = input.maxTokenBudget ?? DEFAULT_TOKEN_BUDGET
    const droppedItems: string[] = []

    // Priority 1: System prompt
    const systemMessage = { role: 'system' as const, content: input.systemPrompt }

    // Priority 2: RAG Context + Priority 3: User question
    let userContent = ''
    if (input.ragContext && input.ragContext.trim().length > 0) {
      userContent += `CONTEXT:\n${input.ragContext}\n\n`
    }
    userContent += `QUESTION: ${input.question}`

    const userMessage = { role: 'user' as const, content: userContent }

    // Priority 4: Last 6 recent messages verbatim
    const allRecent = input.recentMessages ?? []
    const summarizeNeeded = allRecent.length > 20
    const verbatimRecent = allRecent.slice(-MAX_VERBATIM_RECENT_MESSAGES)

    // Build base message list
    const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      systemMessage,
      ...verbatimRecent.map((msg) => ({ role: msg.role, content: msg.content })),
      userMessage,
    ]

    // Calculate current token count
    let currentTokens = estimateTokens(messages.map((m) => m.content).join('\n'))

    // Priority 5: Add memories if under budget
    if (input.memories && input.memories.length > 0) {
      const memoryText = `LEARNER MEMORIES:\n${input.memories.join('\n')}`
      const memoryTokens = estimateTokens(memoryText)
      if (currentTokens + memoryTokens <= budget) {
        messages.splice(1, 0, { role: 'system', content: memoryText })
        currentTokens += memoryTokens
      } else {
        droppedItems.push('memories')
      }
    }

    // Priority 6: Add older summary if under budget
    if (input.olderSummary && input.olderSummary.trim().length > 0) {
      const summaryText = `CONVERSATION HISTORY SUMMARY:\n${input.olderSummary}`
      const summaryTokens = estimateTokens(summaryText)
      if (currentTokens + summaryTokens <= budget) {
        messages.splice(1, 0, { role: 'system', content: summaryText })
        currentTokens += summaryTokens
      } else {
        droppedItems.push('olderSummary')
      }
    }

    // Budget trimming from Priority 4 if over budget
    while (currentTokens > budget && messages.length > 2) {
      // Drop oldest verbatim message (index 1)
      const removed = messages.splice(1, 1)
      droppedItems.push(`verbatim:${removed[0]?.role ?? 'unknown'}`)
      currentTokens = estimateTokens(messages.map((m) => m.content).join('\n'))
    }

    return {
      messages,
      estimatedTokens: currentTokens,
      summarizeNeeded,
      droppedItems,
    }
  }

  truncateSafe(text: string, maxTokens: number): string {
    const currentTokens = estimateTokens(text)
    if (currentTokens <= maxTokens) return text

    // Estimate ratio
    const ratio = maxTokens / currentTokens
    const targetLength = Math.floor(text.length * ratio)
    const truncated = text.slice(0, targetLength)

    // Ensure we do not truncate mid-sentence
    const lastPeriod = truncated.lastIndexOf('.')
    const lastNewline = truncated.lastIndexOf('\n')
    const splitIndex = Math.max(lastPeriod, lastNewline)

    if (splitIndex > 0) {
      return truncated.slice(0, splitIndex + 1)
    }

    return truncated
  }
}
