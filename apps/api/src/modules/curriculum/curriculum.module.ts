import { Module } from '@nestjs/common'

import { AiModule } from '../ai/ai.module'

import { CurriculumController } from './curriculum.controller'
import { RoadmapService } from './roadmaps/roadmap.service'
import { SkillGraphService } from './skills/skill-graph.service'
import { CurriculumTemplateService } from './templates/curriculum-template.service'

@Module({
  imports: [AiModule],
  controllers: [CurriculumController],
  providers: [SkillGraphService, CurriculumTemplateService, RoadmapService],
  exports: [SkillGraphService, CurriculumTemplateService, RoadmapService],
})
export class CurriculumModule {}
