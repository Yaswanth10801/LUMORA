/**
 * Onboarding persistence tests — planner.md Slice 2, Step 2.8 and acceptance
 * test 4 ("answers survive a page refresh").
 */

import { beforeEach, describe, expect, it } from 'vitest'

import {
  clearOnboarding,
  getOnboarding,
  isComplete,
  loadOnboarding,
  saveOnboarding,
  subscribeOnboarding,
  type OnboardingState,
} from './onboardingStore'

import type { OnboardingAnswers, OnboardingDraft } from '@lumora/types'

const ANSWERS: OnboardingAnswers = {
  name: 'Ada',
  goal: 'Become a backend engineer',
  level: 'BEGINNER',
  hoursPerWeek: 6,
  learningStyle: 'HANDS_ON',
}

const KEY = 'lumora-onboarding:user-1'

beforeEach(() => {
  // `clearOnboarding` also drops the shared in-memory snapshot.
  clearOnboarding('user-1')
  clearOnboarding('user-2')
  localStorage.clear()
})

describe('loadOnboarding / saveOnboarding', () => {
  it('starts empty for a learner who has never answered', () => {
    expect(loadOnboarding('user-1')).toEqual({ draft: {}, step: 1, completedAt: null })
  })

  it('returns a saved draft unchanged — the refresh case', () => {
    const state: OnboardingState = {
      draft: { name: 'Ada', goal: 'Ship a SaaS' },
      step: 3,
      completedAt: null,
    }
    saveOnboarding('user-1', state)
    expect(loadOnboarding('user-1')).toEqual(state)
  })

  it('keeps learners separate', () => {
    saveOnboarding('user-1', { draft: { name: 'Ada' }, step: 2, completedAt: null })
    expect(loadOnboarding('user-2')).toEqual({ draft: {}, step: 1, completedAt: null })
  })

  it('starts over rather than crashing on corrupt storage', () => {
    localStorage.setItem(KEY, '{not json')
    expect(loadOnboarding('user-1')).toEqual({ draft: {}, step: 1, completedAt: null })
  })

  it('survives a stored `null` and hostile field types', () => {
    localStorage.setItem(KEY, 'null')
    expect(loadOnboarding('user-1')).toEqual({ draft: {}, step: 1, completedAt: null })

    localStorage.setItem(KEY, JSON.stringify({ draft: null, step: 'x', completedAt: 42 }))
    expect(loadOnboarding('user-1')).toEqual({ draft: {}, step: 1, completedAt: null })
  })

  it('clamps a step below 1 back to the first question', () => {
    localStorage.setItem(KEY, JSON.stringify({ draft: {}, step: 0, completedAt: null }))
    expect(loadOnboarding('user-1').step).toBe(1)
  })

  it('forgets everything on clear', () => {
    saveOnboarding('user-1', { draft: ANSWERS, step: 5, completedAt: '2026-07-29T00:00:00.000Z' })
    clearOnboarding('user-1')
    expect(loadOnboarding('user-1')).toEqual({ draft: {}, step: 1, completedAt: null })
  })
})

describe('shared snapshot', () => {
  it('gives every caller the same object until something writes', () => {
    const first = getOnboarding('user-1')
    expect(getOnboarding('user-1')).toBe(first)

    saveOnboarding('user-1', { draft: { name: 'Ada' }, step: 2, completedAt: null })
    expect(getOnboarding('user-1')).not.toBe(first)
    expect(getOnboarding('user-1').draft.name).toBe('Ada')
  })

  it('tells subscribers about a save and a clear', () => {
    let calls = 0
    const unsubscribe = subscribeOnboarding(() => {
      calls += 1
    })

    saveOnboarding('user-1', { draft: { name: 'Ada' }, step: 2, completedAt: null })
    expect(calls).toBe(1)

    clearOnboarding('user-1')
    expect(calls).toBe(2)

    unsubscribe()
    saveOnboarding('user-1', { draft: {}, step: 1, completedAt: null })
    expect(calls).toBe(2)
  })

  it('is why finishing the wizard does not bounce back into it', () => {
    // The guard reads the snapshot; the wizard writes it. Same object, one pass.
    saveOnboarding('user-1', { draft: ANSWERS, step: 5, completedAt: '2026-07-29T00:00:00.000Z' })
    const guardView = getOnboarding('user-1')

    expect(guardView.completedAt).not.toBeNull()
    expect(isComplete(guardView.draft)).toBe(true)
  })
})

describe('isComplete', () => {
  it('is true only when all five answers exist', () => {
    expect(isComplete(ANSWERS)).toBe(true)
  })

  it('is false while any answer is missing', () => {
    for (const key of Object.keys(ANSWERS)) {
      const partial = Object.fromEntries(
        Object.entries(ANSWERS).filter(([field]) => field !== key),
      ) as OnboardingDraft
      expect(isComplete(partial)).toBe(false)
    }
  })

  it('rejects whitespace-only text answers', () => {
    expect(isComplete({ ...ANSWERS, name: '   ' })).toBe(false)
    expect(isComplete({ ...ANSWERS, goal: '' })).toBe(false)
  })
})
