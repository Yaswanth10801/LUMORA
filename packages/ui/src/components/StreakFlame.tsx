/**
 * StreakFlame — planner.md Slice 1, Tier 3.
 * Flame icon + day count. CSS animation on `active` prop.
 * prefers-reduced-motion handled globally in a11y.css.
 */

import { Flame } from 'lucide-react'

import { Icon } from './Icon'

import type { HTMLAttributes } from 'react'

export interface StreakFlameProps extends HTMLAttributes<HTMLSpanElement> {
  days: number
  active?: boolean
}

export function StreakFlame({ days, active = true, className, ...rest }: StreakFlameProps) {
  return (
    <span
      className={['streak-flame', active ? 'streak-flame--active' : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
      aria-label={`${String(days)}-day streak`}
      {...rest}
    >
      <span className="streak-flame__icon" aria-hidden>
        <Icon icon={Flame} size="sm" />
      </span>
      <span className="streak-flame__count">{days}</span>
    </span>
  )
}
