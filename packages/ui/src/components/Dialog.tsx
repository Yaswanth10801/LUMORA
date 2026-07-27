/**
 * Dialog — planner.md Slice 1, Tier 2.
 *
 * Level-5 modal surface (glass-4 + scrim). Overlay.tsx provides the
 * focus trap, Escape-to-close, scroll lock, and focus return —
 * acceptance test 5: "Open a Dialog, press Escape → it closes and
 * focus returns to the button that opened it."
 */

import { X } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { ELEVATION } from '../tokens/elevation'

import { Button } from './Button'
import { Icon } from './Icon'
import { Overlay } from './Overlay'

export type DialogSize = 'sm' | 'md' | 'lg'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  /** Right-aligned action row, e.g. Cancel / Confirm buttons. */
  footer?: ReactNode
  size?: DialogSize
  /** Clicking the scrim closes. Default true. */
  closeOnScrim?: boolean
  children?: ReactNode
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  footer,
  size = 'md',
  closeOnScrim = true,
  children,
}: DialogProps) {
  const titleId = useId()
  const descId = useId()

  return (
    <Overlay open={open} onClose={onClose} closeOnScrim={closeOnScrim}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description != null ? descId : undefined}
        className={`dialog dialog--${size} ${ELEVATION.modal.className}`}
      >
        <div className="dialog__head">
          <h2 id={titleId} className="dialog__title text-h3">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Close dialog"
            iconStart={<Icon icon={X} />}
            onClick={onClose}
          />
        </div>
        {description != null && (
          <p id={descId} className="dialog__description">
            {description}
          </p>
        )}
        {children != null && <div className="dialog__body">{children}</div>}
        {footer != null && <div className="dialog__footer">{footer}</div>}
      </div>
    </Overlay>
  )
}
