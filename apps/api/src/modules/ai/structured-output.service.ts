import { Injectable } from '@nestjs/common'
import { z } from 'zod'

import { ValidationError } from '../../common/errors/app-error'

@Injectable()
export class StructuredOutputService {
  parse(schema: z.ZodType, content: string): unknown {
    let parsed: unknown
    try {
      parsed = JSON.parse(content)
    } catch {
      throw new ValidationError({ response: 'AI response was not valid JSON.' })
    }

    const result = schema.safeParse(parsed)
    if (!result.success) {
      throw new ValidationError(
        Object.fromEntries(
          result.error.issues.map((issue) => [issue.path.join('.') || 'response', issue.message]),
        ),
      )
    }
    return result.data
  }
}
