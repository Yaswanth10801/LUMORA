import { useCallback, useEffect, useState } from 'react'

/**
 * State that survives a reload, for UI preferences only.
 *
 * ⚠️ Never store a token or anything personal here — see the token storage rule
 * in `planner.md` Step 2.4. Sidebar collapse, density, and the like are fine.
 */
export function usePersistentState<T>(
  key: string,
  initial: T,
  parse: (raw: unknown) => T | null,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw === null) return initial
      const parsed = parse(JSON.parse(raw))
      return parsed ?? initial
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // A full or blocked storage must never break the UI.
    }
  }, [key, value])

  const set = useCallback((next: T) => {
    setValue(next)
  }, [])

  return [value, set]
}

export const parseBoolean = (raw: unknown): boolean | null =>
  typeof raw === 'boolean' ? raw : null
