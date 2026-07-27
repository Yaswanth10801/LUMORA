/**
 * Accordion — planner.md Slice 1, Tier 2.
 *
 * `single` (opening one closes the rest) or `multiple`. Standard
 * disclosure pattern: header button with aria-expanded/aria-controls,
 * panel with role=region labelled by its header.
 */

import { ChevronDown } from 'lucide-react'
import { createContext, useContext, useId, useState, type ReactNode } from 'react'

import { Icon } from './Icon'

interface AccordionContextValue {
  openValues: string[]
  toggle: (value: string) => void
  baseId: string
}

const AccordionContext = createContext<AccordionContextValue | null>(null)

export interface AccordionProps {
  type?: 'single' | 'multiple'
  /** Values open on first render. */
  defaultValue?: string[]
  children: ReactNode
}

export function Accordion({ type = 'single', defaultValue = [], children }: AccordionProps) {
  const [openValues, setOpenValues] = useState<string[]>(defaultValue)
  const baseId = useId()
  const toggle = (value: string) => {
    setOpenValues((prev) => {
      if (prev.includes(value)) return prev.filter((v) => v !== value)
      return type === 'single' ? [value] : [...prev, value]
    })
  }
  return (
    <AccordionContext.Provider value={{ openValues, toggle, baseId }}>
      <div className="accordion">{children}</div>
    </AccordionContext.Provider>
  )
}

export interface AccordionItemProps {
  value: string
  title: ReactNode
  children: ReactNode
}

export function AccordionItem({ value, title, children }: AccordionItemProps) {
  const ctx = useContext(AccordionContext)
  if (ctx == null) throw new Error('<AccordionItem> must be used inside <Accordion>')
  const open = ctx.openValues.includes(value)
  const headerId = `${ctx.baseId}-header-${value}`
  const panelId = `${ctx.baseId}-panel-${value}`
  return (
    <div className={`accordion__item${open ? ' is-open' : ''}`}>
      <h3 className="accordion__heading">
        <button
          type="button"
          id={headerId}
          aria-expanded={open}
          aria-controls={panelId}
          className="accordion__trigger"
          onClick={() => {
            ctx.toggle(value)
          }}
        >
          {title}
          <span className="accordion__chevron">
            <Icon icon={ChevronDown} />
          </span>
        </button>
      </h3>
      {open && (
        <div id={panelId} role="region" aria-labelledby={headerId} className="accordion__panel">
          {children}
        </div>
      )}
    </div>
  )
}
