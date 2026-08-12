import { z } from 'zod'

import {
  classifyInputPrompt,
  explainConceptPrompt,
  extractConceptsPrompt,
  generateTitlePrompt,
} from '../prompts/prompt-definitions'

import type { PromptTemplate } from './prompt-template'

export const PROMPT_TEMPLATES = [
  {
    id: 'study.answer',
    version: 1,
    description: 'Answer a learner question with concise tutoring style.',
    variables: z.object({
      question: z.string().min(1),
      level: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
    }),
    system:
      'You are Lumora, a careful tutor. Explain at a {{level}} level and avoid inventing facts.',
    user: '{{question}}',
  },
  {
    id: 'tutor.chat',
    version: 1,
    description: 'Dynamic Socratic tutor prompt with RAG context and memories.',
    variables: z.object({
      systemPrompt: z.string().min(1),
      query: z.string().min(1),
    }),
    system: '{{systemPrompt}}',
    user: '{{query}}',
  },
  {
    id: 'study.flashcards',
    version: 1,
    description: 'Generate deterministic flashcards from source notes.',
    variables: z.object({
      notes: z.string().min(1),
      count: z.number().int().positive().max(20).default(5),
    }),
    system: 'Return JSON only with exactly {{count}} flashcards.',
    user: '{{notes}}',
  },
  explainConceptPrompt,
  generateTitlePrompt,
  classifyInputPrompt,
  extractConceptsPrompt,
] satisfies PromptTemplate[]
