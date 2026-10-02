import { Body, Controller, Get, Param, Post } from '@nestjs/common'

import { Public } from '../../common/decorators/public.decorator'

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

  @Public()
  @Post('search')
  public async search(@Body() dto: SearchKnowledgeDto) {
    return this.knowledgeService.search(dto.query, dto.scope, dto.limit ?? 5)
  }

  @Public()
  @Get('status/:resourceId')
  public async getStatus(@Param('resourceId') resourceId: string) {
    return this.knowledgeService.getIndexingStatus(resourceId)
  }

  @Post('admin/reindex')
  public async reindex(@Body() dto: ReindexResourceDto) {
    return this.knowledgeService.reindexResource(dto.resourceId)
  }
}
