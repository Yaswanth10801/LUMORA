import { Injectable } from '@nestjs/common'

import { ValidationError } from '../../../common/errors/app-error'

import {
  lintTemplate,
  renderTemplate,
  type PromptTemplate,
  type RenderedPrompt,
} from './prompt-template'
import { PROMPT_TEMPLATES } from './templates'

@Injectable()
export class PromptTemplateService {
  private readonly templates = new Map<string, PromptTemplate>()

  constructor() {
    for (const template of PROMPT_TEMPLATES) {
      this.templates.set(this.key(template.id, template.version), template)
    }
  }

  render(id: string, version?: number, variables?: unknown): RenderedPrompt {
    const targetVersion = version ?? 1
    const template = this.templates.get(this.key(id, targetVersion))
    if (template === undefined) {
      throw new ValidationError({
        template: `Unknown prompt template ${id}@${String(targetVersion)}`,
      })
    }

    return renderTemplate(template, variables)
  }

  lint(): string[] {
    return [...this.templates.values()].flatMap((template) => lintTemplate(template))
  }

  private key(id: string, version: number): string {
    return `${id}@${String(version)}`
  }
}
