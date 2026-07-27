/**
 * DropdownMenu — planner.md Slice 1, Tier 2.
 *
 * Floating surface (glass-3), full menu-button keyboard pattern:
 * ArrowUp/Down/Home/End move focus, Enter/Space select, Escape and
 * outside-click close and return focus to the trigger.
 *
 * Submenus are deferred (logged in completion.md) — the flat menu
 * covers every current product surface.
 */

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { ELEVATION } from '../tokens/elevation'

import { Icon } from './Icon'

import type { LucideIcon } from 'lucide-react'

export interface MenuAction {
  type?: 'item'
  label: string
  icon?: LucideIcon
  onSelect?: () => void
  danger?: boolean
  disabled?: boolean
}
export interface MenuSeparator {
  type: 'separator'
}
export interface MenuLabel {
  type: 'label'
  label: string
}
export type MenuItem = MenuAction | MenuSeparator | MenuLabel

export interface MenuTriggerProps {
  ref: (node: HTMLElement | null) => void
  'aria-haspopup': 'menu'
  'aria-expanded': boolean
  'aria-controls': string
  onClick: () => void
  onKeyDown: (event: KeyboardEvent) => void
}

export interface DropdownMenuProps {
  /** Render prop — spread the props onto the trigger element. */
  trigger: (props: MenuTriggerProps) => ReactNode
  items: MenuItem[]
  /** Alignment of the menu against the trigger. Default 'start'. */
  align?: 'start' | 'end'
}

export function DropdownMenu({ trigger, items, align = 'start' }: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const triggerRef = useRef<HTMLElement | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = (returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }

  const focusItem = (index: number) => {
    const buttons = menuRef.current?.querySelectorAll<HTMLButtonElement>(
      '[role="menuitem"]:not(:disabled)',
    )
    if (buttons == null || buttons.length === 0) return
    const wrapped = (index + buttons.length) % buttons.length
    buttons[wrapped]?.focus()
  }

  // Focus the first item once the menu is in the DOM.
  useEffect(() => {
    if (open) focusItem(0)
  }, [open])

  // Outside click closes without stealing focus.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (menuRef.current?.contains(target) === true) return
      if (triggerRef.current?.contains(target) === true) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
        [],
    )
    const current = buttons.findIndex((b) => b === document.activeElement)
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        focusItem(current + 1)
        break
      case 'ArrowUp':
        event.preventDefault()
        focusItem(current - 1)
        break
      case 'Home':
        event.preventDefault()
        focusItem(0)
        break
      case 'End':
        event.preventDefault()
        focusItem(buttons.length - 1)
        break
      case 'Escape':
        event.stopPropagation()
        close(true)
        break
      case 'Tab':
        close(false)
        break
    }
  }

  const triggerProps: MenuTriggerProps = {
    ref: (node) => {
      triggerRef.current = node
    },
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': menuId,
    onClick: () => {
      setOpen((prev) => !prev)
    },
    onKeyDown: (event) => {
      if (event.key === 'ArrowDown' && !open) {
        event.preventDefault()
        setOpen(true)
      }
    },
  }

  return (
    <div className="menu-anchor">
      {trigger(triggerProps)}
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          className={`menu menu--${align} ${ELEVATION.floating.className}`}
          onKeyDown={onMenuKeyDown}
        >
          {items.map((item, i) => {
            if (item.type === 'separator') {
              return <div key={i} role="separator" className="menu__separator" />
            }
            if (item.type === 'label') {
              return (
                <div key={i} className="menu__label" aria-hidden>
                  {item.label}
                </div>
              )
            }
            return (
              <button
                key={i}
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={item.disabled}
                className={`menu__item${item.danger === true ? ' menu__item--danger' : ''}`}
                onClick={() => {
                  item.onSelect?.()
                  close(true)
                }}
              >
                {item.icon != null && <Icon icon={item.icon} size="sm" />}
                {item.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
