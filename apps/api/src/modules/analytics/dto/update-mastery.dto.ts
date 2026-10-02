export class UpdateMasteryEvidenceDto {
  skillSlug!: string
  contentScore?: number | undefined
  quizScore?: number | undefined
  flashcardScore?: number | undefined
  trigger?: 'lesson' | 'quiz' | 'review' | 'practice' | 'decay' | undefined
}
