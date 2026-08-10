import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'

import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { Roles } from '../../common/decorators/roles.decorator'
import { Role } from '../../generated/prisma/enums'

import { RoadmapService, type CreateGoalInput } from './roadmaps/roadmap.service'
import { SkillGraphService } from './skills/skill-graph.service'
import {
  CurriculumTemplateService,
  type CreateTemplateInput,
} from './templates/curriculum-template.service'

import type { AuthenticatedUser } from '../../common/authenticated-request'

export class CreateGoalDto {
  title!: string
  targetDate?: string
  hoursPerWeek?: number
  currentLevel?: string
  knownSkills?: string[]
}

export class GenerateRoadmapDto {
  goalId!: string
}

export class UpdateProgressDto {
  learningItemId!: string
  progressPercent!: number
}

export class AdaptRoadmapDto {
  reason!: string
  changes!: Record<string, unknown>
}

@ApiTags('curriculum')
@ApiBearerAuth('supabase-jwt')
@Controller()
export class CurriculumController {
  constructor(
    private readonly skillGraph: SkillGraphService,
    private readonly templateService: CurriculumTemplateService,
    private readonly roadmapService: RoadmapService,
  ) {}

  // ── SKILLS ──────────────────────────────────────────────────────────────────

  @Get('skills')
  @ApiOperation({ summary: 'List all skills in the verified skill graph' })
  getSkills() {
    return { data: this.skillGraph.getAllSkills() }
  }

  @Get('skills/:slug')
  @ApiOperation({ summary: 'Get a specific skill node by slug' })
  getSkill(@Param('slug') slug: string) {
    return { data: this.skillGraph.getSkill(slug) }
  }

  @Get('skills/:slug/path')
  @ApiOperation({ summary: 'Compute shortest learning path to a target skill' })
  getSkillPath(@Param('slug') slug: string, @Query('mastered') mastered?: string) {
    const masteredList = mastered ? mastered.split(',') : []
    return { data: this.skillGraph.pathTo(slug, masteredList) }
  }

  // ── TEMPLATES ───────────────────────────────────────────────────────────────

  @Get('templates')
  @ApiOperation({ summary: 'List published curriculum templates' })
  async getTemplates(@Query('domain') domain?: string) {
    return { data: await this.templateService.listTemplates(domain ? { domain } : {}) }
  }

  @Get('templates/:slug')
  @ApiOperation({ summary: 'Get template details by slug' })
  async getTemplate(@Param('slug') slug: string) {
    return { data: await this.templateService.getTemplateBySlug(slug) }
  }

  @Post('templates')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Admin create new curriculum template draft' })
  async createTemplate(@Body() body: CreateTemplateInput) {
    return { data: await this.templateService.createTemplate(body) }
  }

  @Patch('templates/:slug/:version/status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Admin update template workflow status' })
  async updateTemplateStatus(
    @Param('slug') slug: string,
    @Param('version') version: string,
    @Body('status') status: 'DRAFT' | 'REVIEW' | 'PUBLISHED' | 'ARCHIVED',
  ) {
    return { data: await this.templateService.updateStatus(slug, parseInt(version, 10), status) }
  }

  // ── GOALS & ROADMAPS ────────────────────────────────────────────────────────

  @Post('goals')
  @ApiOperation({ summary: 'Create onboarding goal and match with human-verified template' })
  async createGoal(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateGoalDto) {
    const input: CreateGoalInput = {
      title: body.title,
      ...(body.targetDate ? { targetDate: new Date(body.targetDate) } : {}),
      ...(body.hoursPerWeek ? { hoursPerWeek: body.hoursPerWeek } : {}),
      ...(body.currentLevel ? { currentLevel: body.currentLevel } : {}),
      ...(body.knownSkills ? { knownSkills: body.knownSkills } : {}),
    }

    return {
      data: await this.roadmapService.createGoalAndMatch(user.id, input),
    }
  }

  @Post('roadmaps/generate')
  @ApiOperation({ summary: 'Generate personalised roadmap tree from matched template' })
  async generateRoadmap(@CurrentUser() user: AuthenticatedUser, @Body() body: GenerateRoadmapDto) {
    return { data: await this.roadmapService.generateRoadmap(user.id, body.goalId) }
  }

  @Get('roadmaps')
  @ApiOperation({ summary: 'List all roadmaps owned by current learner' })
  async getRoadmaps(@CurrentUser() user: AuthenticatedUser) {
    return { data: await this.roadmapService.listUserRoadmaps(user.id) }
  }

  @Get('roadmaps/:id')
  @ApiOperation({ summary: 'Get full roadmap tree with modules, items, and adaptation log' })
  async getRoadmap(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return { data: await this.roadmapService.getRoadmap(user.id, id) }
  }

  @Post('progress')
  @ApiOperation({ summary: 'Update progress on a learning item and auto-unlock next module' })
  async updateProgress(@CurrentUser() user: AuthenticatedUser, @Body() body: UpdateProgressDto) {
    return { data: await this.roadmapService.updateProgress(user.id, body) }
  }

  @Post('roadmaps/:id/adapt')
  @ApiOperation({ summary: 'Trigger adaptive roadmap adjustments and log visible reasons' })
  async adaptRoadmap(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: AdaptRoadmapDto,
  ) {
    return {
      data: await this.roadmapService.triggerAdaptation(user.id, id, body.reason, body.changes),
    }
  }
}
