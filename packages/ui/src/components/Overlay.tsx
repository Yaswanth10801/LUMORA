/**
 * Overlay — internal scaffolding shared by Dialog, Drawer, and Command.
 * Not exported from the package.
 *
 * Owns the level-5 contract from planner.md 12.4 + Step 1.5:
 *   - portal to <body> with a `.scrim`
 *   - focus trapped inside the panel (Tab cycles, never escapes)
 *   - Escape closes; focus returns to whatever opened it
 *   - background scroll locked while open
 */

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), ' +
  'textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

export interface OverlayProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  /** Extra classes on the positioning root (e.g. drawer side). */
  rootClassName?: string
  /** Clicking the scrim closes. Default true. */
  closeOnScrim?: boolean
}

export function Overlay({
  open,
  onClose,
  children,
  rootClassName,
  closeOnScrim = true,
}: OverlayProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  // Scroll lock + focus capture/restore, tied to the open lifecycle.
  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const root = rootRef.current
    const first =
      root?.querySelector<HTMLElement>('[data-autofocus]') ??
      root?.querySelector<HTMLElement>(FOCUSABLE)
    ;(first ?? root)?.focus()

    return () => {
      document.body.style.overflow = prevOverflow
      previouslyFocused?.focus()
    }
  }, [open])

  if (!open) return null

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const focusables = rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE)
    if (focusables == null || focusables.length === 0) {
      event.preventDefault()
      return
    }
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return createPortal(
    <div
      ref={rootRef}
      className={['overlay', rootClassName ?? ''].filter(Boolean).join(' ')}
      onKeyDown={onKeyDown}
      tabIndex={-1}
    >
      <div
        className="scrim overlay__scrim"
        aria-hidden
        onClick={closeOnScrim ? onClose : undefined}
      />
      {children}
    </div>,
    document.body,
  )
}
