import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'

import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { Public } from '../../common/decorators/public.decorator'
import { Roles } from '../../common/decorators/roles.decorator'
import { Role } from '../../generated/prisma/enums'

import {
  AiSkillGeneratorService,
  type GenerateGraphRequest,
} from './skills/ai-skill-generator.service'
import { ResourceSkillMatcherService } from './skills/resource-skill-matcher.service'
import { SkillGraphService } from './skills/skill-graph.service'
import {
  CurriculumTemplateService,
  type CreateTemplateInput,
} from './templates/curriculum-template.service'
import { RoadmapService, type CreateGoalInput } from './roadmaps/roadmap.service'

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

export class UpdateSkillMasteryDto {
  isSuccess!: boolean
  scorePct?: number
}

@ApiTags('curriculum')
@ApiBearerAuth('supabase-jwt')
@Controller()
export class CurriculumController {
  constructor(
    private readonly skillGraph: SkillGraphService,
    private readonly aiSkillGenerator: AiSkillGeneratorService,
    private readonly resourceMatcher: ResourceSkillMatcherService,
    private readonly templateService: CurriculumTemplateService,
    private readonly roadmapService: RoadmapService,
  ) {}

  // ── ADAPTIVE KNOWLEDGE & SKILL GRAPH ───────────────────────────────────────

  @Public()
  @Get(['skills/graph', 'curriculum/skills/graph'])
  @ApiOperation({ summary: 'Get global Directed Acyclic Graph (DAG) of skills' })
  getSkillGraph(@Query('domain') domain?: string) {
    return this.skillGraph.getGlobalKnowledgeGraph(domain)
  }

  @Public()
  @Get(['skills/personalized', 'curriculum/skills/personalized'])
  @ApiOperation({ summary: 'Get user personalized graph with mastery and unlock status' })
  async getPersonalizedGraph(@Req() req: any, @Query('domain') domain?: string) {
    const userId = req.user?.id ?? 'c0ffee00-0000-4000-8000-000000000001'
    return this.skillGraph.getPersonalizedGraph(userId, domain)
  }

  @Public()
  @Post(['skills/generate', 'curriculum/skills/generate'])
  @ApiOperation({ summary: 'Generate a new verified DAG skill graph from learning goal using AI' })
  async generateSkillGraph(@Req() req: any, @Body() body: GenerateGraphRequest) {
    const user = req.user ?? {
      id: 'c0ffee00-0000-4000-8000-000000000001',
      email: 'learner@lumora.app',
    }
    return this.aiSkillGenerator.generateGraph(user, body)
  }

  @Public()
  @Post(['skills/:slug/mastery', 'curriculum/skills/:slug/mastery'])
  @ApiOperation({ summary: 'Record skill assessment score to update learner mastery' })
  async updateSkillMastery(
    @Req() req: any,
    @Param('slug') slug: string,
    @Body() body: UpdateSkillMasteryDto,
  ) {
    const userId = req.user?.id ?? 'c0ffee00-0000-4000-8000-000000000001'
    return this.skillGraph.updateSkillMastery(userId, slug, body.isSuccess, body.scorePct)
  }

  @Public()
  @Get(['skills/:slug/resources', 'curriculum/skills/:slug/resources'])
  @ApiOperation({ summary: 'Get mapped YouTube learning resources for a skill' })
  async getSkillResources(@Param('slug') slug: string) {
    return this.resourceMatcher.getResourcesForSkill(slug)
  }

  @Public()
  @Post(['skills/relationships', 'curriculum/skills/relationships'])
  @ApiOperation({
    summary: 'Add a prerequisite relationship between two skills with DAG cycle check',
  })
  async createRelationship(
    @Body() body: { source: string; target: string; relationshipType?: string },
  ) {
    return this.skillGraph.addRelationship(body.source, body.target, body.relationshipType)
  }

  @Public()
  @Delete(['skills/relationships', 'curriculum/skills/relationships'])
  @ApiOperation({ summary: 'Remove a relationship between two skills' })
  async deleteRelationship(@Body() body: { id?: string; source?: string; target?: string }) {
    return this.skillGraph.removeRelationship(body)
  }

  // ── SKILLS ──────────────────────────────────────────────────────────────────

  @Get('skills')
  @ApiOperation({ summary: 'List all skills in the verified skill graph' })
  getSkills() {
    return { data: this.skillGraph.getGlobalKnowledgeGraph().nodes }
  }

  @Get('skills/:slug')
  @ApiOperation({ summary: 'Get a specific skill node by slug' })
  getSkill(@Param('slug') slug: string) {
    const all = this.skillGraph.getGlobalKnowledgeGraph().nodes
    return { data: all.find((s) => s.slug === slug) ?? null }
  }

  @Get('skills/:slug/path')
  @ApiOperation({ summary: 'Compute shortest learning path to a target skill' })
  getSkillPath(@Param('slug') slug: string, @Query('mastered') mastered?: string) {
    const masteredList = mastered ? mastered.split(',') : []
    return { data: this.skillGraph.pathTo(slug, masteredList) }
  }

  // ── TEMPLATES ───────────────────────────────────────────────────────────────

  @Public()
  @Get('templates')
  @ApiOperation({ summary: 'List published curriculum templates' })
  async getTemplates(@Query('domain') domain?: string) {
    return { data: await this.templateService.listTemplates(domain ? { domain } : {}) }
  }

  @Public()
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

  @Public()
  @Post('goals')
  @ApiOperation({ summary: 'Create onboarding goal and match with human-verified template' })
  async createGoal(@Req() req: any, @Body() body: CreateGoalDto) {
    const user: AuthenticatedUser = req.user ?? {
      id: 'c0ffee00-0000-4000-8000-000000000001',
      email: 'learner@lumora.app',
      role: Role.LEARNER,
    }
    const input: CreateGoalInput = {
      title: body.title,
      ...(body.targetDate ? { targetDate: new Date(body.targetDate) } : {}),
      ...(body.hoursPerWeek ? { hoursPerWeek: body.hoursPerWeek } : {}),
      ...(body.currentLevel ? { currentLevel: body.currentLevel } : {}),
      ...(body.knownSkills ? { knownSkills: body.knownSkills } : {}),
    }

    return {
      data: await this.roadmapService.createGoalAndMatch(user, input),
    }
  }

  @Public()
  @Post('roadmaps/generate')
  @ApiOperation({ summary: 'Generate personalised roadmap tree from matched template' })
  async generateRoadmap(@Req() req: any, @Body() body: GenerateRoadmapDto) {
    const user: AuthenticatedUser = req.user ?? {
      id: 'c0ffee00-0000-4000-8000-000000000001',
      email: 'learner@lumora.app',
      role: Role.LEARNER,
    }
    return { data: await this.roadmapService.generateRoadmap(user, body.goalId) }
  }

  @Public()
  @Get('roadmaps')
  @ApiOperation({ summary: 'List all roadmaps owned by current learner' })
  async getRoadmaps(@Req() req: any) {
    const user: AuthenticatedUser = req.user ?? {
      id: 'c0ffee00-0000-4000-8000-000000000001',
      email: 'learner@lumora.app',
      role: Role.LEARNER,
    }
    return { data: await this.roadmapService.listUserRoadmaps(user.id) }
  }

  @Public()
  @Get('roadmaps/:id')
  @ApiOperation({ summary: 'Get full roadmap tree with modules, items, and adaptation log' })
  async getRoadmap(@Req() req: any, @Param('id') id: string) {
    const user: AuthenticatedUser = req.user ?? {
      id: 'c0ffee00-0000-4000-8000-000000000001',
      email: 'learner@lumora.app',
      role: Role.LEARNER,
    }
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
