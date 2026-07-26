/**
 * ELEVATION LADDER — planner.md Part 12.4
 *
 * Six fixed rungs. Every surface in Lumora sits on exactly one.
 * Components choose a LEVEL, never a recipe — the recipe (blur,
 * opacity, border, shadow) is resolved from the level.
 *
 * Stacking rules (12.4):
 *  1. Never stack two glass surfaces of the same level directly.
 *  2. Maximum TWO glass layers in any visual stack.
 *  3. Never nest backdrop-filter more than two deep.
 */

export const ELEVATION = {
  /** The page itself — AmbientBackground renders here. */
  canvas: { level: 0, className: '', radius: 'none' },
  /** Input wells, code blocks, inactive tabs. No blur. */
  sunken: { level: 1, className: 'bg-sunken', radius: 'md' },
  /** Reading surfaces, tables, forms. Opaque — Law 1. */
  content: { level: 2, className: 'solid', radius: 'lg' },
  /** Cards, sidebar, panels. */
  raised: { level: 3, className: 'glass-2', radius: 'lg' },
  /** Navbar, dropdowns, tooltips, toasts, popovers. */
  floating: { level: 4, className: 'glass-3', radius: 'lg' },
  /** Dialogs, drawers, command palette. Pair with `.scrim`. */
  modal: { level: 5, className: 'glass-4', radius: 'xl' },
} as const

export type ElevationLevel = keyof typeof ELEVATION

/** Radius tokens — planner.md 12.5. */
export const RADIUS = {
  none: '0',
  sm: '6px',
  md: '10px',
  lg: '14px',
  xl: '20px',
  '2xl': '28px',
  full: '9999px',
} as const

export type Radius = keyof typeof RADIUS

/**
 * ⚠️ Nested radius rule: an inner element's radius must be
 * outer − padding. A 14px card with 16px padding holding a
 * 14px-radius child looks wrong; the child should be ~6px.
 */
export function nestedRadius(outerPx: number, paddingPx: number): number {
  return Math.max(0, outerPx - paddingPx)
}
