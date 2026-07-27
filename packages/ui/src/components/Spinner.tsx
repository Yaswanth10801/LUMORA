/**
 * Spinner — planner.md Slice 1, Tier 1.
 * CSS-only rotation; a11y.css freezes it under prefers-reduced-motion.
 */

import type { HTMLAttributes } from 'react'

export type SpinnerSize = 'sm' | 'md' | 'lg'

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  size?: SpinnerSize
  /** `on-brand` for use inside primary/danger buttons. */
  variant?: 'default' | 'on-brand'
  /** Accessible label; defaults to "Loading". */
  label?: string
}

export function Spinner({
  size = 'md',
  variant = 'default',
  label = 'Loading',
  className,
  ...rest
}: SpinnerProps) {
  const classes = [
    'spinner',
    `spinner--${size}`,
    variant === 'on-brand' ? 'spinner--on-brand' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span role="status" aria-label={label} className={classes} {...rest}>
      <span className="sr-only">{label}</span>
    </span>
  )
}
