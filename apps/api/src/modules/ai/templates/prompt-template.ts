import type { z } from 'zod'

export interface PromptTemplate<TVariables extends z.ZodRawShape = z.ZodRawShape> {
  id: string
  version: number
  description: string
  variables: z.ZodObject<TVariables>
  system?: string
  user: string
}

export interface RenderedPrompt {
  templateId: string
  templateVersion: number
  messages: { role: 'system' | 'user'; content: string }[]
  variables: Record<string, string | number | boolean>
}

const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g

export function referencedVariables(template: string): string[] {
  return [...template.matchAll(VARIABLE_PATTERN)].map((match) => match[1] ?? '')
}

export function renderTemplate(template: PromptTemplate, input: unknown): RenderedPrompt {
  const parsed = template.variables.parse(input)
  const variables = parsed as Record<string, string | number | boolean>
  const render = (value: string): string =>
    value.replaceAll(VARIABLE_PATTERN, (_match, name: string) => String(variables[name]))

  return {
    templateId: template.id,
    templateVersion: template.version,
    variables,
    messages: [
      ...(template.system === undefined
        ? []
        : [{ role: 'system' as const, content: render(template.system) }]),
      { role: 'user' as const, content: render(template.user) },
    ],
  }
}

export function lintTemplate(template: PromptTemplate): string[] {
  const declared = new Set(Object.keys(template.variables.shape))
  const referenced = [
    ...referencedVariables(template.system ?? ''),
    ...referencedVariables(template.user),
  ]

  return referenced
    .filter((name) => !declared.has(name))
    .map(
      (name) =>
        `${template.id}@${String(template.version)} references undeclared variable "${name}"`,
    )
}
