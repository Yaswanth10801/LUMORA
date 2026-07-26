/**
 * MOTION — planner.md Part 12.6
 *
 * Motion is physics, not decoration. Fast, decelerating, always
 * communicating something. Nothing loops or bounces for atmosphere.
 *
 * ⚠️ Never animate `filter` or `backdrop-filter` — animate
 * `transform` and `opacity` only (12.9).
 */

/**
 * The signature easing. Decelerates sharply — reads as physical
 * rather than mechanical. Used for anything that enters or exits.
 * Consistency with this curve is a large part of what makes a UI
 * feel like one designed object.
 */
export const EASE_SIGNATURE = 'cubic-bezier(0.32, 0.72, 0, 1)'

export const MOTION = {
  /** Hover, focus ring. */
  instant: { duration: 80, easing: 'ease-out' },
  /** Button press, checkbox, tooltip. */
  fast: { duration: 140, easing: 'ease-out' },
  /** Dropdown, popover, tab change. */
  base: { duration: 220, easing: EASE_SIGNATURE },
  /** Modal, drawer, page transition. */
  slow: { duration: 320, easing: EASE_SIGNATURE },
} as const

export type MotionToken = keyof typeof MOTION

/** Spring config for Framer Motion — toasts, drag release, celebrations. */
export const SPRING = { type: 'spring', stiffness: 400, damping: 30 } as const

/** Standard entrances — planner.md 12.6. */
export const ENTRANCES = {
  dropdown: {
    initial: { opacity: 0, scale: 0.96, y: -4 },
    animate: { opacity: 1, scale: 1, y: 0 },
    transition: { duration: MOTION.base.duration / 1000, ease: [0.32, 0.72, 0, 1] },
  },
  modal: {
    initial: { opacity: 0, scale: 0.97, y: 8 },
    animate: { opacity: 1, scale: 1, y: 0 },
    transition: { duration: MOTION.slow.duration / 1000, ease: [0.32, 0.72, 0, 1] },
  },
  page: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: MOTION.base.duration / 1000, ease: [0.32, 0.72, 0, 1] },
  },
  toast: {
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, scale: 0.97 },
    transition: SPRING,
  },
} as const

/**
 * List stagger: 20ms per child, capped at 8 items — beyond that the
 * tail feels sluggish rather than orchestrated.
 */
export const STAGGER_MS = 20
export const STAGGER_MAX_ITEMS = 8

export function staggerDelay(index: number): number {
  return Math.min(index, STAGGER_MAX_ITEMS - 1) * (STAGGER_MS / 1000)
}
