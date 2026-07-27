/**
 * Badge — planner.md Slice 1, Tier 1.
 * neutral | brand | success | warning | danger | ai, dot and pill.
 * Meaning is never colour-alone: callers pass text (and often an icon).
 */

import type { HTMLAttributes } from 'react'

export type BadgeVariant = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'ai'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  /** Leading status dot. */
  dot?: boolean
  /** Fully-rounded pill shape. */
  pill?: boolean
}

export function Badge({
  variant = 'neutral',
  dot = false,
  pill = false,
  className,
  children,
  ...rest
}: BadgeProps) {
  const classes = ['badge', `badge--${variant}`, pill ? 'badge--pill' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes} {...rest}>
      {dot && <span className="badge__dot" aria-hidden />}
      {children}
    </span>
  )
}
