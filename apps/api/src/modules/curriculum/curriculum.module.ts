import { Module } from '@nestjs/common'

import { AiModule } from '../ai/ai.module'
import { ContentModule } from '../content/content.module'

import { CurriculumController } from './curriculum.controller'
import { RoadmapService } from './roadmaps/roadmap.service'
import { AiSkillGeneratorService } from './skills/ai-skill-generator.service'
import { DagValidatorService } from './skills/dag-validator.service'
import { ResourceSkillMatcherService } from './skills/resource-skill-matcher.service'
import { SkillGraphService } from './skills/skill-graph.service'
import { CurriculumTemplateService } from './templates/curriculum-template.service'

@Module({
  imports: [AiModule, ContentModule],
  controllers: [CurriculumController],
  providers: [
    SkillGraphService,
    DagValidatorService,
    AiSkillGeneratorService,
    ResourceSkillMatcherService,
    CurriculumTemplateService,
    RoadmapService,
  ],
  exports: [
    SkillGraphService,
    DagValidatorService,
    AiSkillGeneratorService,
    ResourceSkillMatcherService,
    CurriculumTemplateService,
    RoadmapService,
  ],
})
export class CurriculumModule {}
