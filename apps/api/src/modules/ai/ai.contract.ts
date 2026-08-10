import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { z } from 'zod'

export const aiChatSchema = z.object({
  templateId: z.string().min(1).default('study.answer'),
  templateVersion: z.number().int().positive().default(1),
  variables: z.record(z.string(), z.unknown()).default({}),
  model: z.string().min(1).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().max(4_000).optional(),
  cache: z.boolean().default(false),
  bypassCache: z.boolean().default(false),
})

export type AiChatInput = z.infer<typeof aiChatSchema>

export class AiChatDto {
  static readonly zodSchema = aiChatSchema

  @ApiProperty()
  declare templateId: AiChatInput['templateId']

  @ApiProperty()
  declare templateVersion: AiChatInput['templateVersion']

  @ApiProperty({ type: Object })
  declare variables: AiChatInput['variables']

  @ApiPropertyOptional()
  declare model?: AiChatInput['model']

  @ApiPropertyOptional()
  declare temperature?: AiChatInput['temperature']

  @ApiPropertyOptional()
  declare maxTokens?: AiChatInput['maxTokens']

  @ApiPropertyOptional()
  declare cache: AiChatInput['cache']

  @ApiPropertyOptional()
  declare bypassCache: AiChatInput['bypassCache']
}

export interface AiChatResponse {
  content: string
  model: string
  provider: string
  cacheStatus: 'HIT' | 'MISS' | 'BYPASS'
}
