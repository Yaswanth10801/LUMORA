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
  gradient?:
    | {
        id?: string
        from?: string
        to?: string
      }
    | boolean
}

export function ProgressRing({
  value,
  size = 48,
  strokeWidth = 4,
  label = 'Progress',
  gradient,
  className,
  ...rest
}: ProgressRingProps) {
  const v = clamp(value)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - v / 100)
  const classes = ['progress-ring', className ?? ''].filter(Boolean).join(' ')

  const gradConfig =
    typeof gradient === 'object'
      ? gradient
      : gradient
        ? { from: 'rgb(var(--info-400))', to: 'rgb(var(--brand-500))' }
        : null
  const gradId = gradConfig?.id ?? `progress-ring-grad-${String(size)}`
  const gradFrom = gradConfig?.from ?? 'rgb(var(--info-400))'
  const gradTo = gradConfig?.to ?? 'rgb(var(--brand-500))'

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
      {gradConfig && (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradFrom} />
            <stop offset="100%" stopColor={gradTo} />
          </linearGradient>
        </defs>
      )}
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
        stroke={gradConfig ? `url(#${gradId})` : undefined}
        strokeWidth={strokeWidth}
        strokeLinecap={v > 0 ? 'round' : undefined}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{
          stroke: gradConfig ? `url(#${gradId})` : undefined,
          opacity: v > 0 ? 1 : 0,
          transition: 'stroke-dashoffset 400ms cubic-bezier(0.32, 0.72, 0, 1), opacity 200ms ease',
        }}
      />
    </svg>
  )
}
