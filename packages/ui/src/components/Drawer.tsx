/**
 * Drawer — planner.md Slice 1, Tier 2.
 *
 * Slides from any edge on the level-5 modal surface. Same a11y
 * contract as Dialog (Overlay.tsx: trap, Escape, scroll lock,
 * focus return).
 */

import { X } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { ELEVATION } from '../tokens/elevation'

import { Button } from './Button'
import { Icon } from './Icon'
import { Overlay } from './Overlay'

export type DrawerSide = 'left' | 'right' | 'top' | 'bottom'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  side?: DrawerSide
  children?: ReactNode
}

export function Drawer({ open, onClose, title, side = 'right', children }: DrawerProps) {
  const titleId = useId()
  return (
    <Overlay open={open} onClose={onClose} rootClassName={`overlay--drawer-${side}`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`drawer drawer--${side} ${ELEVATION.modal.className}`}
      >
        <div className="drawer__head">
          <h2 id={titleId} className="drawer__title text-h4">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Close drawer"
            iconStart={<Icon icon={X} />}
            onClick={onClose}
          />
        </div>
        <div className="drawer__body">{children}</div>
      </div>
    </Overlay>
  )
}
