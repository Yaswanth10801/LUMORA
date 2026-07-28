/**
 * XpBar — planner.md Slice 1, Tier 3.
 * Level badge + labelled progress bar to next level.
 */

import { Progress } from './Progress'

import type { HTMLAttributes } from 'react'

export interface XpBarProps extends HTMLAttributes<HTMLDivElement> {
  level: number
  xp: number
  xpMax: number
}

export function XpBar({ level, xp, xpMax, className, ...rest }: XpBarProps) {
  const pct = xpMax > 0 ? Math.round((xp / xpMax) * 100) : 0
  return (
    <div
      className={['xp-bar', className ?? ''].filter(Boolean).join(' ')}
      aria-label={`Level ${String(level)} — ${String(xp)} of ${String(xpMax)} XP`}
      {...rest}
    >
      <span className="xp-bar__level" aria-hidden>
        Lv {level}
      </span>
      <Progress
        value={pct}
        label={`XP progress to level ${String(level + 1)}`}
        className="xp-bar__track"
      />
      <span className="xp-bar__count" aria-hidden>
        {xp}/{xpMax}
      </span>
    </div>
  )
}
