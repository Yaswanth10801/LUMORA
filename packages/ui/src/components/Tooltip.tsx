/**
 * Tooltip — planner.md Slice 1, Tier 2.
 *
 * Delayed (300ms), touch-aware (touch pointers never trigger it —
 * they would leave the tooltip stuck open), shown instantly on
 * keyboard focus. The trigger child is cloned to carry
 * aria-describedby so screen readers announce the content from the
 * focused element itself.
 */

import {
  cloneElement,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react'

import { ELEVATION } from '../tokens/elevation'

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right'

export interface TooltipProps {
  content: ReactNode
  side?: TooltipSide
  /** Hover delay before showing, ms. Focus shows immediately. */
  delay?: number
  /** A single focusable element — it receives the aria wiring. */
  children: ReactElement<HTMLAttributes<HTMLElement>>
}

export function Tooltip({ content, side = 'top', delay = 300, children }: TooltipProps) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = () => {
    if (timer.current != null) clearTimeout(timer.current)
    timer.current = null
  }
  const show = () => {
    setVisible(true)
  }
  const hide = () => {
    clear()
    setVisible(false)
  }

  const trigger = cloneElement(children, {
    'aria-describedby': id,
    onFocus: (event: FocusEvent<HTMLElement>) => {
      children.props.onFocus?.(event)
      show()
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      children.props.onBlur?.(event)
      hide()
    },
  })

  return (
    <span
      className="tooltip-anchor"
      onPointerEnter={(event) => {
        if (event.pointerType === 'touch') return
        clear()
        timer.current = setTimeout(show, delay)
      }}
      onPointerLeave={hide}
    >
      {trigger}
      <span
        id={id}
        role="tooltip"
        className={`tooltip tooltip--${side} ${ELEVATION.floating.className}`}
        data-visible={visible || undefined}
      >
        {content}
      </span>
    </span>
  )
}
