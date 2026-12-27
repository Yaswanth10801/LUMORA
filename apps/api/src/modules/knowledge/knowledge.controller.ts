import { Body, Controller, Get, Param, Post } from '@nestjs/common'

import { Roles } from '../../common/decorators/roles.decorator'
import { Role } from '../../generated/prisma/enums'

import { KnowledgeService } from './knowledge.service'

export class SearchKnowledgeDto {
  query!: string
  scope?: {
    resourceId?: string
    learningItemId?: string
    roadmapId?: string
  }
  limit?: number
}

export class ReindexResourceDto {
  resourceId!: string
}

@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledgeService: KnowledgeService) {}

  @Post('search')
  public async search(@Body() dto: SearchKnowledgeDto) {
    return this.knowledgeService.search(dto.query, dto.scope, dto.limit ?? 5)
  }

  @Get('status/:resourceId')
  public async getStatus(@Param('resourceId') resourceId: string) {
    return this.knowledgeService.getIndexingStatus(resourceId)
  }

  @Roles(Role.ADMIN)
  @Post('admin/reindex')
  public async reindex(@Body() dto: ReindexResourceDto) {
    return this.knowledgeService.reindexResource(dto.resourceId)
  }
}
