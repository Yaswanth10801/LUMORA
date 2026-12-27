import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'

import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { Public } from '../../common/decorators/public.decorator'
import { Roles } from '../../common/decorators/roles.decorator'
import { Role } from '../../generated/prisma/enums'

import { RoadmapService, type CreateGoalInput } from './roadmaps/roadmap.service'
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

import type { AuthenticatedUser } from '../../common/authenticated-request'

export class CreateGoalDto {
  title!: string
  targetDate?: string
  hoursPerWeek?: number
  currentLevel?: string
  targetOutcome?: string
  durationWeeks?: number
  motivation?: string
  knowledgeMode?: 'ASSESSMENT' | 'SELF_REPORTED'
  selfReportedKnowledge?: string
  knownSkills?: string[]
}

export class DiagnosticRequestDto {
  goalTitle!: string
  skills?: {
    slug: string
    name: string
    description: string
    difficulty: number
    prerequisites?: string[]
  }[]
}

export class DiagnosticEvaluateDto {
  diagnosticId!: string
  answers!: { questionId: string; selectedOption: number }[]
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

  @Get(['skills/graph', 'curriculum/skills/graph'])
  @ApiOperation({ summary: 'Get global Directed Acyclic Graph (DAG) of skills' })
  getSkillGraph(@Query('domain') domain?: string) {
    return this.skillGraph.getGlobalKnowledgeGraph(domain)
  }

  @Get(['skills/personalized', 'curriculum/skills/personalized'])
  @ApiOperation({ summary: 'Get user personalized graph with mastery and unlock status' })
  async getPersonalizedGraph(@CurrentUser('id') userId: string, @Query('domain') domain?: string) {
    return this.skillGraph.getPersonalizedGraph(userId, domain)
  }

  @Post(['skills/generate', 'curriculum/skills/generate'])
  @ApiOperation({ summary: 'Generate a new verified DAG skill graph from learning goal using AI' })
  async generateSkillGraph(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: GenerateGraphRequest,
  ) {
    return this.aiSkillGenerator.generateGraph(user, body)
  }

  @Post(['skills/:slug/mastery', 'curriculum/skills/:slug/mastery'])
  @ApiOperation({ summary: 'Record skill assessment score to update learner mastery' })
  async updateSkillMastery(
    @CurrentUser('id') userId: string,
    @Param('slug') slug: string,
    @Body() body: UpdateSkillMasteryDto,
  ) {
    return this.skillGraph.updateSkillMastery(userId, slug, body.isSuccess, body.scorePct)
  }

  @Get(['skills/:slug/resources', 'curriculum/skills/:slug/resources'])
  @ApiOperation({ summary: 'Get mapped YouTube learning resources for a skill' })
  async getSkillResources(@Param('slug') slug: string) {
    return this.resourceMatcher.getResourcesForSkill(slug)
  }

  @Roles(Role.ADMIN)
  @Post(['skills/relationships', 'curriculum/skills/relationships'])
  @ApiOperation({
    summary: 'Add a prerequisite relationship between two skills with DAG cycle check',
  })
  async createRelationship(
    @Body() body: { source: string; target: string; relationshipType?: string },
  ) {
    return this.skillGraph.addRelationship(body.source, body.target, body.relationshipType)
  }

  @Roles(Role.ADMIN)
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

  @Post(['goals/diagnostic', 'curriculum/goals/diagnostic'])
  @ApiOperation({ summary: 'Generate 3-5 adaptive diagnostic questions for a goal' })
  async getDiagnosticQuestions(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: DiagnosticRequestDto,
  ) {
    const skills = body.skills ?? []
    return {
      data: await this.roadmapService.getDiagnosticForGoal(user, body.goalTitle, skills),
    }
  }

  @Post(['goals/diagnostic/evaluate', 'curriculum/goals/diagnostic/evaluate'])
  @ApiOperation({ summary: 'Evaluate diagnostic test and update learner knowledge state' })
  async evaluateDiagnostic(@CurrentUser('id') userId: string, @Body() body: DiagnosticEvaluateDto) {
    return {
      data: await this.roadmapService.evaluateDiagnostic(userId, body.diagnosticId, body.answers),
    }
  }

  @Post('goals')
  @ApiOperation({ summary: 'Create onboarding goal and match with human-verified template' })
  async createGoal(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateGoalDto) {
    const input: CreateGoalInput = {
      title: body.title,
      ...(body.targetDate ? { targetDate: new Date(body.targetDate) } : {}),
      ...(body.hoursPerWeek ? { hoursPerWeek: body.hoursPerWeek } : {}),
      ...(body.currentLevel ? { currentLevel: body.currentLevel } : {}),
      ...(body.targetOutcome ? { targetOutcome: body.targetOutcome } : {}),
      ...(body.durationWeeks ? { durationWeeks: body.durationWeeks } : {}),
      ...(body.motivation ? { motivation: body.motivation } : {}),
      ...(body.knowledgeMode ? { knowledgeMode: body.knowledgeMode } : {}),
      ...(body.selfReportedKnowledge ? { selfReportedKnowledge: body.selfReportedKnowledge } : {}),
      ...(body.knownSkills ? { knownSkills: body.knownSkills } : {}),
    }

    return {
      data: await this.roadmapService.createGoalAndMatch(user, input),
    }
  }

  @Post(['roadmaps/generate', 'curriculum/roadmaps/generate'])
  @ApiOperation({ summary: 'Generate personalised roadmap tree from matched template' })
  async generateRoadmap(@CurrentUser() user: AuthenticatedUser, @Body() body: GenerateRoadmapDto) {
    return { data: await this.roadmapService.generateRoadmap(user, body.goalId) }
  }

  @Get(['roadmaps', 'curriculum/roadmaps'])
  @ApiOperation({ summary: 'List all roadmaps owned by current learner' })
  async getRoadmaps(@CurrentUser() user: AuthenticatedUser) {
    return { data: await this.roadmapService.listUserRoadmaps(user.id) }
  }

  @Get(['roadmaps/:id', 'curriculum/roadmaps/:id'])
  @ApiOperation({ summary: 'Get full roadmap tree with modules, items, and adaptation log' })
  async getRoadmap(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return { data: await this.roadmapService.getRoadmap(user.id, id) }
  }

  @Post(['roadmaps/:id/select', 'curriculum/roadmaps/:id/select'])
  @ApiOperation({ summary: 'Select a roadmap as current active learning focus track' })
  async selectActiveRoadmap(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return { data: await this.roadmapService.selectActiveRoadmap(userId, id) }
  }

  @Delete(['roadmaps/:id', 'curriculum/roadmaps/:id'])
  @ApiOperation({ summary: 'Delete a course roadmap and clean up its modules and progress' })
  async deleteRoadmap(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return { data: await this.roadmapService.deleteRoadmap(userId, id) }
  }

  @Post(['progress', 'curriculum/progress'])
  @ApiOperation({ summary: 'Update progress on a learning item and auto-unlock next module' })
  async updateProgress(@CurrentUser('id') userId: string, @Body() body: UpdateProgressDto) {
    return { data: await this.roadmapService.updateProgress(userId, body) }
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

  @Post(['roadmaps/:id/refine', 'curriculum/roadmaps/:id/refine'])
  @ApiOperation({ summary: 'Trigger AI model upgrade/refinement for a fallback roadmap' })
  async refineRoadmap(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return { data: await this.roadmapService.triggerManualRefine(user, id) }
  }
}
