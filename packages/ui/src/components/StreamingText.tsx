/**
 * StreamingText — planner.md Slice 1, Tier 3.
 * Renders text as it arrives; blinking cursor while streaming.
 * prefers-reduced-motion stops the blink via a11y.css.
 */

import type { HTMLAttributes } from 'react'

export interface StreamingTextProps extends HTMLAttributes<HTMLSpanElement> {
  text: string
  streaming?: boolean
}

export function StreamingText({ text, streaming = false, className, ...rest }: StreamingTextProps) {
  return (
    <span
      className={['streaming-text', className ?? ''].filter(Boolean).join(' ')}
      aria-live="polite"
      aria-atomic="false"
      {...rest}
    >
      {text}
      {streaming && <span className="streaming-text__cursor" aria-hidden />}
    </span>
  )
}
