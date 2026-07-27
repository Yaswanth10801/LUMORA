/**
 * Avatar — planner.md Slice 1, Tier 1.
 * Image with initials fallback, four sizes, stacked AvatarGroup.
 */

import { useState, type HTMLAttributes, type ReactNode } from 'react'

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl'

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  src?: string
  /** Full name — used for alt text and the initials fallback. */
  name: string
  size?: AvatarSize
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

export function Avatar({ src, name, size = 'md', className, ...rest }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const classes = ['avatar', `avatar--${size}`, className ?? ''].filter(Boolean).join(' ')
  const showImage = src != null && !failed

  return (
    <span className={classes} role="img" aria-label={name} {...rest}>
      {showImage ? (
        <img
          src={src}
          alt=""
          onError={() => {
            setFailed(true)
          }}
        />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  )
}

export interface AvatarGroupProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode
}

export function AvatarGroup({ className, children, ...rest }: AvatarGroupProps) {
  const classes = ['avatar-group', className ?? ''].filter(Boolean).join(' ')
  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  )
}
