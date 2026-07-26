/**
 * ThemeProvider — planner.md Part 12, build-order step 6, and Slice 1
 * Step 1.4.
 *
 * Three modes: light / dark / system. Choice persists in localStorage.
 * Implemented by swapping `data-theme` on <html> — instant, no re-render
 * of the tree, no flash.
 *
 * ⚠️ This provider is only half the no-flash story. The other half is
 * `themeInitScript` below, which MUST be inlined in index.html <head>
 * so the theme class is set before first paint. Without it users see
 * a white flash on every load (planner.md Step 1.4).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const STORAGE_KEY = 'lumora-theme'

interface ThemeContextValue {
  /** What the user chose. */
  mode: ThemeMode
  /** What is actually applied after resolving 'system'. */
  resolved: ResolvedTheme
  setMode: (mode: ThemeMode) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readStoredMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system'
  const raw = window.localStorage.getItem(STORAGE_KEY)
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system'
}

function apply(resolved: ResolvedTheme): void {
  document.documentElement.setAttribute('data-theme', resolved)
  // Hint native form controls / scrollbars.
  document.documentElement.style.colorScheme = resolved
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode)
  const [resolved, setResolved] = useState<ResolvedTheme>(() =>
    mode === 'system' ? systemTheme() : mode,
  )

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next)
    window.localStorage.setItem(STORAGE_KEY, next)
    const nextResolved = next === 'system' ? systemTheme() : next
    setResolved(nextResolved)
    apply(nextResolved)
  }, [])

  // Follow OS changes while in system mode.
  useEffect(() => {
    if (mode !== 'system') return
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      const next = systemTheme()
      setResolved(next)
      apply(next)
    }
    mql.addEventListener('change', onChange)
    return () => {
      mql.removeEventListener('change', onChange)
    }
  }, [mode])

  // Ensure the attribute matches on mount (the inline script normally
  // already did this — this covers direct component mounting in tests).
  useEffect(() => {
    apply(resolved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const value = useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}

/**
 * Inline this in index.html <head>, BEFORE any stylesheet or script,
 * to set the theme pre-paint:
 *
 *   <script>{themeInitScript}</script>
 *
 * Kept as a string export so apps/web can inject it without a build step.
 */
export const themeInitScript = `(function(){try{var m=localStorage.getItem('${STORAGE_KEY}');var t=(m==='light'||m==='dark')?m:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t);document.documentElement.style.colorScheme=t;}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`
