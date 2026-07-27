/**
 * Icon — planner.md Slice 1, Tier 1.
 *
 * Thin wrapper over Lucide with consistent sizing and a11y defaults:
 * decorative by default (aria-hidden); pass `label` to make it
 * meaningful. Stroke width fixed at 2 for visual consistency.
 */

import type { LucideIcon } from 'lucide-react'
import type { SVGProps } from 'react'

export type IconSize = 'sm' | 'md' | 'lg'

const SIZES: Record<IconSize, number> = { sm: 14, md: 16, lg: 20 }

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  icon: LucideIcon
  size?: IconSize
  /** Accessible name. Omit for purely decorative icons. */
  label?: string
}

export function Icon({ icon: LucideCmp, size = 'md', label, ...rest }: IconProps) {
  return (
    <LucideCmp
      size={SIZES[size]}
      strokeWidth={2}
      aria-hidden={label == null || undefined}
      aria-label={label}
      role={label != null ? 'img' : undefined}
      {...rest}
    />
  )
}
