/**
 * Progress — planner.md Slice 1, Tier 1.
 * Linear bar + circular ProgressRing (the module-card % indicator).
 */

import type { HTMLAttributes, SVGProps } from 'react'

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value))
}

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  /** 0–100. */
  value: number
  /** Green bar for completed/mastered contexts. */
  success?: boolean
  /** Accessible name; defaults to "Progress". */
  label?: string
}

export function Progress({
  value,
  success = false,
  label = 'Progress',
  className,
  ...rest
}: ProgressProps) {
  const v = clamp(value)
  const classes = ['progress', className ?? ''].filter(Boolean).join(' ')
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      aria-label={label}
      className={classes}
      {...rest}
    >
      <div
        className={success ? 'progress__bar progress__bar--success' : 'progress__bar'}
        style={{ width: `${String(v)}%` }}
      />
    </div>
  )
}

export interface ProgressRingProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** 0–100. */
  value: number
  /** Outer diameter in px. */
  size?: number
  strokeWidth?: number
  label?: string
}

export function ProgressRing({
  value,
  size = 48,
  strokeWidth = 4,
  label = 'Progress',
  className,
  ...rest
}: ProgressRingProps) {
  const v = clamp(value)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - v / 100)
  const classes = ['progress-ring', className ?? ''].filter(Boolean).join(' ')

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      aria-label={label}
      className={classes}
      {...rest}
    >
      <circle
        className="progress-ring__track"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={strokeWidth}
      />
      <circle
        className="progress-ring__bar"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  )
}
