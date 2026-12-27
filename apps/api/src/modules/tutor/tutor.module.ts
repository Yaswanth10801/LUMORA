import { Module, forwardRef } from '@nestjs/common'

import { AiModule } from '../ai/ai.module'
import { AuthModule } from '../auth/auth.module'
import { CurriculumModule } from '../curriculum/curriculum.module'
import { KnowledgeModule } from '../knowledge/knowledge.module'

import { ExerciseService } from './exercises/exercise.service'
import { FlashcardService } from './flashcards/flashcard.service'
import { MemoryExtractorService } from './memory/memory-extractor.service'
import { QuizService } from './quiz/quiz.service'
import { TutorController } from './tutor.controller'
import { TutorService } from './tutor.service'

@Module({
  imports: [AuthModule, AiModule, KnowledgeModule, forwardRef(() => CurriculumModule)],
  controllers: [TutorController],
  providers: [TutorService, QuizService, FlashcardService, ExerciseService, MemoryExtractorService],
  exports: [TutorService, QuizService, FlashcardService, ExerciseService, MemoryExtractorService],
})
export class TutorModule {}
