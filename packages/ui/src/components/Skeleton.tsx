/**
 * Skeleton — planner.md Slice 1, Tier 1.
 * text | rect | circle loading placeholders. The shimmer is
 * opacity-only, so it survives prefers-reduced-motion gracefully.
 */

import type { CSSProperties, HTMLAttributes } from 'react'

export type SkeletonShape = 'text' | 'rect' | 'circle'

export interface SkeletonProps extends HTMLAttributes<HTMLSpanElement> {
  shape?: SkeletonShape
  width?: CSSProperties['width']
  height?: CSSProperties['height']
}

export function Skeleton({
  shape = 'text',
  width,
  height,
  className,
  style,
  ...rest
}: SkeletonProps) {
  const classes = ['skeleton', `skeleton--${shape}`, className ?? ''].filter(Boolean).join(' ')
  const dimensions: CSSProperties = {
    width: width ?? (shape === 'circle' ? 40 : '100%'),
    ...(height != null
      ? { height }
      : shape === 'rect'
        ? { height: 80 }
        : shape === 'circle'
          ? { height: 40 }
          : {}),
  }
  return <span aria-hidden className={classes} style={{ ...dimensions, ...style }} {...rest} />
}
