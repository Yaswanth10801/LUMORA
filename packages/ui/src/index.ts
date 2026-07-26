/**
 * @lumora/ui — the Lumora design system.
 *
 * Foundation layer (planner.md Part 12). Components arrive with Slice 1.
 *
 * Usage:
 *   import '@lumora/ui/styles.css'          // once, at the app root
 *   import { ThemeProvider, AmbientBackground } from '@lumora/ui'
 */

// ── Foundation components ──────────────────────────────────────
export { ThemeProvider, useTheme, themeInitScript } from './components/ThemeProvider'
export type { ThemeMode, ResolvedTheme } from './components/ThemeProvider'
export { AmbientBackground } from './components/AmbientBackground'

// ── Tokens ─────────────────────────────────────────────────────
export { ELEVATION, RADIUS, nestedRadius } from './tokens/elevation'
export type { ElevationLevel, Radius } from './tokens/elevation'
export { SPACE, SPACING_DEFAULTS } from './tokens/spacing'
export type { Space } from './tokens/spacing'
export {
  MOTION,
  EASE_SIGNATURE,
  SPRING,
  ENTRANCES,
  STAGGER_MS,
  STAGGER_MAX_ITEMS,
  staggerDelay,
} from './tokens/motion'
export type { MotionToken } from './tokens/motion'
