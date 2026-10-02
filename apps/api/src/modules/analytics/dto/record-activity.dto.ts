export class RecordActivityDto {
  minutes!: number
  activityType?: 'lesson' | 'quiz' | 'flashcard' | 'practice' | 'reading' | undefined
  skillSlug?: string | undefined
}
