/**
 * What the onboarding wizard collects (`planner.md` Step 2.8).
 *
 * ⚠️ The Curriculum Engine (Slice 5) consumes exactly this shape when it
 * creates the first `Goal` — see `planner.md` §5.3 `model Goal`. Do not rename
 * these fields without changing that model too.
 */

export type Level = 'BEGINNER' | 'SOME_EXPERIENCE' | 'EXPERIENCED'
export type LearningStyle = 'VIDEO' | 'READING' | 'HANDS_ON'

export interface OnboardingAnswers {
  /** Step 1 — display name. */
  name: string
  /** Step 2 — the free-text goal, e.g. "Become a backend engineer". */
  goal: string
  /** Step 3 — self-assessed starting point. Becomes `Goal.currentLevel`. */
  level: Level
  /** Step 4 — 1..40. Becomes `Goal.hoursPerWeek`. */
  hoursPerWeek: number
  /** Step 5 — preferred resource format. */
  learningStyle: LearningStyle
}

/** A resumable partial: every step is saved as soon as it is answered. */
export type OnboardingDraft = Partial<OnboardingAnswers>

export const ONBOARDING_STEP_COUNT = 5

export const SUGGESTED_GOALS = [
  'Become a backend engineer',
  'Learn machine learning from scratch',
  'Master TypeScript',
  'Get job-ready in data analysis',
  'Build and ship a SaaS product',
  'Prepare for a system design interview',
] as const
