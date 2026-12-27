import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common'

import { CurrentUser } from '../../common/decorators/current-user.decorator'

import { ExerciseService } from './exercises/exercise.service'
import { FlashcardRating, FlashcardService } from './flashcards/flashcard.service'
import { MemoryExtractorService } from './memory/memory-extractor.service'
import { TutorMode } from './prompts/tutor-prompts'
import { QuizService } from './quiz/quiz.service'
import { TutorService } from './tutor.service'

export class TutorChatDto {
  sessionId?: string | undefined
  query!: string
  mode?: TutorMode | undefined
  resourceId?: string | undefined
  currentSec?: number | undefined
  skillSlug?: string | undefined
  goalId?: string | undefined
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | undefined
  courseContext?: string | undefined
}

export class GenerateQuizDto {
  resourceId!: string
  skillSlug?: string | undefined
}

export class SubmitQuizDto {
  quizId!: string
  answers!: {
    questionId: string
    selectedOption: number
  }[]
}

export class FlashcardReviewDto {
  flashcardId!: string
  rating!: FlashcardRating
}

export class SubmitExerciseDto {
  solutionCode!: string
}

@Controller('tutor')
export class TutorController {
  constructor(
    private readonly tutorService: TutorService,
    private readonly quizService: QuizService,
    private readonly flashcardService: FlashcardService,
    private readonly exerciseService: ExerciseService,
    private readonly memoryService: MemoryExtractorService,
  ) {}

  @Post('chat')
  public async chat(@CurrentUser('id') userId: string, @Body() dto: TutorChatDto) {
    return this.tutorService.chat({
      userId,
      sessionId: dto.sessionId,
      query: dto.query,
      mode: dto.mode ?? TutorMode.EXPLAIN,
      resourceId: dto.resourceId,
      currentSec: dto.currentSec,
      skillSlug: dto.skillSlug,
      goalId: dto.goalId,
      userLevel: dto.userLevel,
      courseContext: dto.courseContext,
    })
  }

  @Get('sessions')
  public async listSessions(@CurrentUser('id') userId: string) {
    return this.tutorService.listUserSessions(userId)
  }

  @Get('sessions/:id/messages')
  public async getMessages(@CurrentUser('id') userId: string, @Param('id') sessionId: string) {
    return this.tutorService.getSessionHistory(userId, sessionId)
  }

  @Delete('sessions/:id')
  public async deleteSession(@CurrentUser('id') userId: string, @Param('id') sessionId: string) {
    return this.tutorService.deleteUserSession(userId, sessionId)
  }

  // ─── QUIZ ENDPOINTS ────────────────────────────────────────────────────────

  @Post('quiz/generate')
  public async generateQuiz(@Body() dto: GenerateQuizDto) {
    return this.quizService.generateQuiz(dto.resourceId, dto.skillSlug)
  }

  @Post('quiz/submit')
  public async submitQuiz(@CurrentUser('id') userId: string, @Body() dto: SubmitQuizDto) {
    return this.quizService.submitQuizAttempt({
      userId,
      quizId: dto.quizId,
      answers: dto.answers,
    })
  }

  // ─── FLASHCARD ENDPOINTS ───────────────────────────────────────────────────

  @Get('flashcards/due')
  public async getDueFlashcards(@CurrentUser('id') userId: string) {
    return this.flashcardService.getDueQueue(userId)
  }

  @Post('flashcards/review')
  public async reviewFlashcard(@CurrentUser('id') userId: string, @Body() dto: FlashcardReviewDto) {
    return this.flashcardService.recordReview({
      userId,
      flashcardId: dto.flashcardId,
      rating: dto.rating,
    })
  }

  // ─── EXERCISE ENDPOINTS ────────────────────────────────────────────────────

  @Get('exercises/:id')
  public async getExercise(@Param('id') exerciseId: string) {
    return this.exerciseService.getExercise(exerciseId)
  }

  @Post('exercises/:id/hint')
  public async getExerciseHint(@CurrentUser('id') userId: string, @Param('id') exerciseId: string) {
    return this.exerciseService.getGraduatedHint(userId, exerciseId)
  }

  @Post('exercises/:id/submit')
  public async submitExercise(
    @CurrentUser('id') userId: string,
    @Param('id') exerciseId: string,
    @Body() dto: SubmitExerciseDto,
  ) {
    return this.exerciseService.submitSolution(userId, exerciseId, dto.solutionCode)
  }

  // ─── MEMORY SETTINGS ENDPOINTS ─────────────────────────────────────────────

  @Get('memories')
  public async listMemories(@CurrentUser('id') userId: string) {
    return this.memoryService.listUserMemories(userId)
  }

  @Delete('memories/:id')
  public async deleteMemory(@CurrentUser('id') userId: string, @Param('id') memoryId: string) {
    return this.memoryService.deleteUserMemory(userId, memoryId)
  }
}
