import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'

import { CurrentUser } from '../../common/decorators/current-user.decorator'

import { ContentService } from './content.service'
import { ContentFetcherService } from './fetcher/content-fetcher.service'
import { GenericVideoRetrievalService } from './retrieval/generic-video-retrieval.service'
import {
  GoalRetrievalSpecBuilderService,
  type BuildSpecInput,
} from './retrieval/goal-retrieval-spec-builder.service'
import { TranscriptService } from './transcript/transcript.service'

import type { LearnerProficiencyLevel } from './retrieval/retrieval-specification.types'
import type { AuthenticatedUser } from '../../common/authenticated-request'

export class SelectAlternativeDto {
  selectedResourceId!: string
}

export interface ExpressUploadedFile {
  originalname?: string
  buffer?: Buffer
}

export interface AdaptiveRetrievalBody {
  goal?: string
  query?: string
  currentSkillName?: string
  currentSkillSlug?: string
  learningObjective?: string
  learnerLevel?: LearnerProficiencyLevel
  weakSkills?: string[]
  prerequisiteSkills?: string[]
  moduleIndex?: number
  totalModules?: number
  practicalEmphasis?: boolean
  conceptualDepth?: boolean
  maxResults?: number | string
}

function toBuildSpecInput(body: AdaptiveRetrievalBody, includeStylePrefs: boolean): BuildSpecInput {
  const goal =
    body.goal && body.goal.length > 0
      ? body.goal
      : body.query && body.query.length > 0
        ? body.query
        : 'General Learning'
  return {
    goal,
    ...(body.currentSkillName !== undefined ? { currentSkillName: body.currentSkillName } : {}),
    ...(body.currentSkillSlug !== undefined ? { currentSkillSlug: body.currentSkillSlug } : {}),
    ...(body.learningObjective !== undefined ? { learningObjective: body.learningObjective } : {}),
    ...(body.learnerLevel !== undefined ? { learnerLevel: body.learnerLevel } : {}),
    ...(body.weakSkills !== undefined ? { weakSkills: body.weakSkills } : {}),
    ...(body.prerequisiteSkills !== undefined
      ? { prerequisiteSkills: body.prerequisiteSkills }
      : {}),
    ...(body.moduleIndex !== undefined ? { moduleIndex: body.moduleIndex } : {}),
    ...(body.totalModules !== undefined ? { totalModules: body.totalModules } : {}),
    ...(includeStylePrefs && body.practicalEmphasis !== undefined
      ? { practicalEmphasis: body.practicalEmphasis }
      : {}),
    ...(includeStylePrefs && body.conceptualDepth !== undefined
      ? { conceptualDepth: body.conceptualDepth }
      : {}),
  }
}

@ApiTags('content')
@ApiBearerAuth('supabase-jwt')
@Controller()
export class ContentController {
  constructor(
    private readonly contentService: ContentService,
    private readonly transcriptService: TranscriptService,
    private readonly fetcherService: ContentFetcherService,
    private readonly specBuilder: GoalRetrievalSpecBuilderService,
    private readonly genericRetrieval: GenericVideoRetrievalService,
  ) {}

  @Get('content/youtube/search')
  @ApiOperation({ summary: 'Search YouTube videos with live Data API v3 and caching' })
  async searchYouTube(@Query('q') query?: string, @Query('maxResults') maxResults?: string) {
    const q =
      query && query.trim().length > 0 ? query.trim() : 'HTTP/2 multiplexing protocol tutorial'
    const limit = maxResults ? parseInt(maxResults, 10) : 6
    const results = await this.contentService.searchYouTubeVideos(q, {
      maxResults: limit,
      forceLive: true,
    })
    return { data: results }
  }

  @Post('content/retrieval/adaptive')
  @ApiOperation({ summary: 'Domain-agnostic adaptive YouTube video retrieval' })
  async retrieveAdaptiveVideos(@Body() body: AdaptiveRetrievalBody) {
    const spec = this.specBuilder.buildSpecification(toBuildSpecInput(body, true))
    const recommendations = await this.genericRetrieval.retrieveAdaptive(spec, {
      maxFinalRecommendations: body.maxResults ? Number(body.maxResults) : 4,
    })
    return { data: recommendations, spec }
  }

  @Post('content/retrieval/compare')
  @ApiOperation({ summary: 'Compare baseline retrieval vs proposed adaptive pipeline' })
  async compareRetrieval(@Body() body: AdaptiveRetrievalBody) {
    const spec = this.specBuilder.buildSpecification(toBuildSpecInput(body, false))
    const comparison = await this.genericRetrieval.compareBaselineVsAdaptive(spec)
    return { data: comparison }
  }

  @Post('roadmaps/:id/populate')
  @ApiOperation({ summary: 'Populate roadmap learning items with ranked real resources' })
  async populateRoadmap(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return { data: await this.contentService.populateRoadmap(user.id, id) }
  }

  @Get('roadmaps/:id/items/:itemId/alternatives')
  @ApiOperation({ summary: 'Get alternative ranked learning resource options' })
  async getAlternatives(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return { data: await this.contentService.getItemAlternatives(user.id, id, itemId) }
  }

  @Post('roadmaps/:id/items/:itemId/select-alternative')
  @ApiOperation({ summary: 'Select an alternative resource for a learning item' })
  async selectAlternative(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() body: SelectAlternativeDto,
  ) {
    return {
      data: await this.contentService.selectAlternative(
        user.id,
        id,
        itemId,
        body.selectedResourceId,
      ),
    }
  }

  @Get('resources/:id/transcript')
  @ApiOperation({ summary: 'Fetch timed transcript segments for a learning resource' })
  async getTranscript(@Param('id') id: string) {
    return { data: await this.transcriptService.fetchOrExtractTranscript(id) }
  }

  @Post('resources/upload-pdf')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload a PDF document to create a learning resource' })
  async uploadPdf(@UploadedFile() file?: ExpressUploadedFile) {
    const filename = file?.originalname ?? 'study_document.pdf'
    const buffer = file?.buffer ?? Buffer.from('PDF sample content')
    return { data: await this.fetcherService.processPdfUpload(filename, buffer) }
  }
}
