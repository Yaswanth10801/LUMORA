import { z } from 'zod'

import type { PromptTemplate } from '../templates/prompt-template'

export function definePrompt<T extends z.ZodRawShape>(
  template: PromptTemplate<T>,
): PromptTemplate<T> {
  return template
}

export const explainConceptPrompt = definePrompt({
  id: 'tutor.explain',
  version: 1,
  description: 'Explains a concept tailored to learner level and context',
  system: `You are Lumora, a patient expert tutor.

RULES:
- Answer ONLY from the provided CONTEXT. If the context does not contain the answer, say so plainly and offer what you do know.
- Cite sources as [1], [2] matching the numbered context blocks.
- Match the learner's level: {{level}}.
- Prefer a concrete example before abstract theory.
- End with one short question that checks understanding.
- Never invent a fact, a statistic, an API, or a citation.`,
  user: `LEARNER LEVEL: {{level}}
CURRENTLY STUDYING: {{topic}}
KNOWN WEAK AREAS: {{weakAreas}}

CONTEXT:
{{context}}

QUESTION: {{question}}`,
  variables: z.object({
    level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
    topic: z.string(),
    weakAreas: z.string(),
    context: z.string(),
    question: z.string(),
  }),
})

export const generateTitlePrompt = definePrompt({
  id: 'util.title',
  version: 1,
  description: 'Generates a short, concise title for a conversation',
  system:
    'You are a concise title generator. Produce a 3-6 word title summarizing the user question. Return ONLY the title with no quotes or punctuation.',
  user: `QUESTION: {{message}}`,
  variables: z.object({
    message: z.string().min(1),
  }),
})

export const classifyInputPrompt = definePrompt({
  id: 'util.classify',
  version: 1,
  description: 'Classifies user input into an intent category',
  system:
    'Classify the user message into one of: QUESTION, EXERCISE, FEEDBACK, OFF_TOPIC. Return ONLY the category string.',
  user: `INPUT: {{text}}`,
  variables: z.object({
    text: z.string().min(1),
  }),
})

export const extractConceptsPrompt = definePrompt({
  id: 'util.extract',
  version: 1,
  description: 'Extracts core technical concepts from a text block',
  system:
    'Extract up to 5 key technical concepts from the text. Return as a JSON array of strings.',
  user: `TEXT: {{text}}`,
  variables: z.object({
    text: z.string().min(1),
  }),
})
