import type { OnboardingAnswers, OnboardingDraft } from '@lumora/types'

/**
 * Local persistence for the onboarding wizard (`planner.md` Step 2.8:
 * "saved after each so it can be resumed").
 *
 * ⚠️ Slice 2 has no API yet, so answers are kept per-user in `localStorage`.
 * Slice 3 replaces this with `POST /goals` — see `planner.md` line 2228, which
 * consumes exactly `OnboardingAnswers`. The shape is already correct; only the
 * transport changes. No token or personal secret is stored here.
 */

export interface OnboardingState {
  draft: OnboardingDraft
  /** How far the learner got, 1-based. */
  step: number
  /** ISO 8601 UTC, set when step 5 is submitted. */
  completedAt: string | null
}

const EMPTY: OnboardingState = { draft: {}, step: 1, completedAt: null }

const keyFor = (userId: string) => `lumora-onboarding:${userId}`

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function loadOnboarding(userId: string): OnboardingState {
  const raw = storage()?.getItem(keyFor(userId))
  if (raw == null) return EMPTY

  try {
    // Parsed as `unknown`: the stored value is user-writable, so nothing about
    // its shape can be assumed — `typeof null === 'object'` included.
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return EMPTY

    const record = parsed as Record<string, unknown>
    const { draft, step, completedAt } = record

    return {
      draft: typeof draft === 'object' && draft !== null ? (draft as OnboardingDraft) : {},
      step: typeof step === 'number' && step >= 1 ? step : 1,
      completedAt: typeof completedAt === 'string' ? completedAt : null,
    }
  } catch {
    // Corrupt draft is not worth a crash — start the wizard over.
    return EMPTY
  }
}

/**
 * One shared snapshot per learner, plus subscribers.
 *
 * ⚠️ Without this, every `useOnboarding()` caller keeps a private copy: the
 * wizard would write "complete" and `ProtectedRoute` would still be holding the
 * old answer, bouncing the learner straight back into the wizard.
 */
const cache = new Map<string, OnboardingState>()
const listeners = new Set<() => void>()

function announce(): void {
  for (const listener of listeners) listener()
}

export function subscribeOnboarding(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The shared snapshot. Referentially stable until something writes. */
export function getOnboarding(userId: string): OnboardingState {
  const cached = cache.get(userId)
  if (cached !== undefined) return cached

  const loaded = loadOnboarding(userId)
  cache.set(userId, loaded)
  return loaded
}

export const EMPTY_ONBOARDING = EMPTY

export function saveOnboarding(userId: string, state: OnboardingState): void {
  cache.set(userId, state)
  storage()?.setItem(keyFor(userId), JSON.stringify(state))
  announce()
}

export function clearOnboarding(userId: string): void {
  cache.delete(userId)
  storage()?.removeItem(keyFor(userId))
  announce()
}

/** True once every question has an answer — the gate for leaving the wizard. */
export function isComplete(draft: OnboardingDraft): draft is OnboardingAnswers {
  return (
    typeof draft.name === 'string' &&
    draft.name.trim() !== '' &&
    typeof draft.goal === 'string' &&
    draft.goal.trim() !== '' &&
    draft.level !== undefined &&
    typeof draft.hoursPerWeek === 'number' &&
    draft.learningStyle !== undefined
  )
}
