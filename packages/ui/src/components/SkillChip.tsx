/**
 * SkillChip — planner.md Slice 1, Tier 3.
 * Pill showing a skill name + mastery level 0–4, colour-coded via tokens.
 */

import type { HTMLAttributes } from 'react'

export type MasteryLevel = 0 | 1 | 2 | 3 | 4

export interface SkillChipProps extends HTMLAttributes<HTMLSpanElement> {
  label: string
  level: MasteryLevel
}

const LEVEL_LABELS: Record<MasteryLevel, string> = {
  0: 'Not started',
  1: 'Beginner',
  2: 'Developing',
  3: 'Proficient',
  4: 'Mastered',
}

export function SkillChip({ label, level, className, ...rest }: SkillChipProps) {
  return (
    <span
      className={['skill-chip', `skill-chip--level-${String(level)}`, className ?? '']
        .filter(Boolean)
        .join(' ')}
      aria-label={`${label} — ${LEVEL_LABELS[level]}`}
      {...rest}
    >
      <span className="skill-chip__label">{label}</span>
      <span className="skill-chip__dots" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className={i < level ? 'skill-chip__dot is-filled' : 'skill-chip__dot'} />
        ))}
      </span>
    </span>
  )
}
