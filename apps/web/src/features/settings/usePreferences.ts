import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../auth/AuthProvider'

import {
  applyPreferences,
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type LocalPreferences,
} from './settingsStore'

export function usePreferences() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [preferences, setPreferences] = useState<LocalPreferences>(DEFAULT_PREFERENCES)

  useEffect(() => {
    if (userId === null) return
    const loaded = loadPreferences(userId)
    setPreferences(loaded)
    applyPreferences(loaded)
  }, [userId])

  const update = useCallback(
    (patch: Partial<LocalPreferences>) => {
      setPreferences((current) => {
        const next = { ...current, ...patch }
        if (userId !== null) savePreferences(userId, next)
        applyPreferences(next)
        return next
      })
    },
    [userId],
  )

  return { preferences, update }
}
