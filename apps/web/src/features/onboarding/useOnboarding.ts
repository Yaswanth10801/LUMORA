import { useCallback, useSyncExternalStore } from 'react'

import { useAuth } from '../auth/AuthProvider'

import {
  clearOnboarding,
  EMPTY_ONBOARDING,
  getOnboarding,
  isComplete,
  saveOnboarding,
  subscribeOnboarding,
  type OnboardingState,
} from './onboardingStore'

import type { OnboardingDraft } from '@lumora/types'

/**
 * Reads and writes the learner's onboarding progress. Every change is written
 * through immediately — a refresh mid-wizard must not lose an answer
 * (`planner.md` Slice 2 acceptance test 4).
 *
 * State is shared through `onboardingStore`, so the wizard and the route guard
 * always see the same answers in the same render pass.
 */
export function useOnboarding() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const state = useSyncExternalStore<OnboardingState>(subscribeOnboarding, () =>
    userId === null ? EMPTY_ONBOARDING : getOnboarding(userId),
  )

  const persist = useCallback(
    (next: OnboardingState) => {
      if (userId !== null) saveOnboarding(userId, next)
    },
    [userId],
  )

  const answer = useCallback(
    (patch: OnboardingDraft) => {
      persist({ ...state, draft: { ...state.draft, ...patch } })
    },
    [persist, state],
  )

  const goToStep = useCallback(
    (step: number) => {
      persist({ ...state, step })
    },
    [persist, state],
  )

  /** Answer and advance in one write, so a refresh can never split the two. */
  const answerAndAdvance = useCallback(
    (patch: OnboardingDraft, step: number) => {
      persist({ ...state, draft: { ...state.draft, ...patch }, step })
    },
    [persist, state],
  )

  const complete = useCallback(
    (patch: OnboardingDraft) => {
      const draft = { ...state.draft, ...patch }
      persist({ draft, step: 5, completedAt: new Date().toISOString() })
    },
    [persist, state],
  )

  const reset = useCallback(() => {
    if (userId !== null) clearOnboarding(userId)
  }, [userId])

  return {
    ...state,
    /** Storage is synchronous, so there is nothing to wait for once we know who this is. */
    isHydrated: userId !== null,
    isOnboarded: state.completedAt !== null && isComplete(state.draft),
    answer,
    answerAndAdvance,
    goToStep,
    complete,
    reset,
  }
}
