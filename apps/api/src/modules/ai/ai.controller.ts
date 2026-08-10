import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'

import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { Roles } from '../../common/decorators/roles.decorator'
import { RateLimit } from '../../common/guards/rate-limit.decorator'
import { Role } from '../../generated/prisma/enums'

import { AiChatDto } from './ai.contract'
import { AiService, type AdminTestTaskResult } from './ai.service'
import { type AiTask } from './model-router/model-router.service'
import { type AdminUsageReport } from './usage/ai-usage.service'

import type { AiChatResponse } from './ai.contract'
import type { AuthenticatedUser } from '../../common/authenticated-request'
import type { Response } from 'express'

export class AiTestTaskDto {
  task!: AiTask
  variables!: Record<string, unknown>
  escalate?: boolean
}

@ApiTags('ai')
@ApiBearerAuth('supabase-jwt')
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('chat')
  @RateLimit('ai')
  @ApiOperation({ summary: 'Run a non-streaming AI prompt template call' })
  async chat(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AiChatDto,
  ): Promise<{ data: AiChatResponse }> {
    return { data: await this.ai.chat(user, body) }
  }

  @Post('chat/stream')
  @RateLimit('ai')
  @ApiOperation({ summary: 'Stream an AI prompt template call over server-sent events' })
  async stream(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AiChatDto,
    @Res() response: Response,
  ): Promise<void> {
    const controller = new AbortController()
    response.req.on('close', () => {
      controller.abort()
    })

    response.setHeader('content-type', 'text/event-stream')
    response.setHeader('cache-control', 'no-cache, no-transform')
    response.flushHeaders()

    // Send SSE start event
    response.write(
      `data: ${JSON.stringify({ type: 'start', messageId: `msg-${String(Date.now())}` })}\n\n`,
    )

    try {
      for await (const chunk of this.ai.stream(user, body, controller.signal)) {
        if (controller.signal.aborted) break
        const event = { type: 'token', text: chunk.delta }
        if (!response.write(`data: ${JSON.stringify(event)}\n\n`)) {
          await new Promise<void>((resolve) => response.once('drain', resolve))
        }
      }
      response.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Streaming error'
      response.write(
        `data: ${JSON.stringify({ type: 'error', code: 'SERVER_ERROR', message: errorMsg })}\n\n`,
      )
    }

    response.end()
  }

  @Post('test')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Admin test endpoint to evaluate prompt tasks without UI' })
  async testTask(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AiTestTaskDto,
  ): Promise<{ data: AdminTestTaskResult }> {
    return { data: await this.ai.testTask(user, body.task, body.variables, body.escalate) }
  }

  @Get('usage')
  @ApiOperation({ summary: 'Internal AI usage totals for a period' })
  async usage(
    @CurrentUser() user: AuthenticatedUser,
    @Query('start') start: string,
    @Query('end') end: string,
  ): Promise<{ data: { tokens: number; costUsd: number } }> {
    return { data: await this.ai.usageByPeriod(user.id, new Date(start), new Date(end)) }
  }

  @Get('/admin/usage')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Admin platform spend breakdown report by task, model, and top users' })
  async adminUsageReport(
    @Query('start') start?: string,
    @Query('end') end?: string,
  ): Promise<{ data: AdminUsageReport }> {
    const startDate = start ? new Date(start) : undefined
    const endDate = end ? new Date(end) : undefined
    return { data: await this.ai.getAdminUsageReport(startDate, endDate) }
  }
}
