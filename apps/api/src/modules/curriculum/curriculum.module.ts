import { Module, forwardRef } from '@nestjs/common'

import { AiModule } from '../ai/ai.module'
import { AnalyticsModule } from '../analytics/analytics.module'
import { ContentModule } from '../content/content.module'
import { TutorModule } from '../tutor/tutor.module'

import { CurriculumController } from './curriculum.controller'
import { DiagnosticAssessmentService } from './roadmaps/diagnostic-assessment.service'
import { LearnerModelService } from './roadmaps/learner-model.service'
import { PlannerAgentService } from './roadmaps/planner-agent.service'
import { RoadmapValidatorService } from './roadmaps/roadmap-validator.service'
import { RoadmapService } from './roadmaps/roadmap.service'
import { SkillGapAnalyzerService } from './roadmaps/skill-gap-analyzer.service'
import { AiSkillGeneratorService } from './skills/ai-skill-generator.service'
import { DagValidatorService } from './skills/dag-validator.service'
import { GoalDomainAnalyzerService } from './skills/goal-domain-analyzer.service'
import { ResourceSkillMatcherService } from './skills/resource-skill-matcher.service'
import { SkillGraphService } from './skills/skill-graph.service'
import { CurriculumTemplateService } from './templates/curriculum-template.service'

@Module({
  imports: [AiModule, ContentModule, AnalyticsModule, forwardRef(() => TutorModule)],
  controllers: [CurriculumController],
  providers: [
    GoalDomainAnalyzerService,
    SkillGraphService,
    DagValidatorService,
    AiSkillGeneratorService,
    ResourceSkillMatcherService,
    CurriculumTemplateService,
    LearnerModelService,
    SkillGapAnalyzerService,
    PlannerAgentService,
    RoadmapValidatorService,
    DiagnosticAssessmentService,
    RoadmapService,
  ],
  exports: [
    GoalDomainAnalyzerService,
    SkillGraphService,
    DagValidatorService,
    AiSkillGeneratorService,
    ResourceSkillMatcherService,
    CurriculumTemplateService,
    LearnerModelService,
    SkillGapAnalyzerService,
    PlannerAgentService,
    RoadmapValidatorService,
    DiagnosticAssessmentService,
    RoadmapService,
  ],
})
export class CurriculumModule {}
