import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { lintTemplate } from './prompt-template'
import { PromptTemplateService } from './prompt-template.service'

describe('PromptTemplateService', () => {
  it('renders a versioned template with validated variables', () => {
    const rendered = new PromptTemplateService().render('study.answer', 1, {
      question: 'What is a closure?',
      level: 'beginner',
    })

    expect(rendered.templateId).toBe('study.answer')
    expect(rendered.messages.map((message) => message.content).join('\n')).toContain('closure')
    expect(rendered.messages[0]?.content).toContain('beginner')
  })

  it('rejects variables that do not match the template schema', () => {
    expect(() =>
      new PromptTemplateService().render('study.flashcards', 1, { notes: '', count: 500 }),
    ).toThrow()
  })

  it('keeps checked-in templates free of unresolved variables', () => {
    expect(new PromptTemplateService().lint()).toEqual([])
  })

  it('catches variables referenced by a template but not declared by its schema', () => {
    expect(
      lintTemplate({
        id: 'broken',
        version: 1,
        description: 'broken template',
        variables: z.object({ declared: z.string() }),
        user: 'Hello {{declared}} and {{missing}}',
      }),
    ).toEqual(['broken@1 references undeclared variable "missing"'])
  })
})
