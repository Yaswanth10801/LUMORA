/**
 * Tabs — planner.md Slice 1, Tier 2.
 *
 * Underline and pill styles. Roving tabindex with automatic
 * activation: ArrowLeft/Right (+Home/End) move focus AND select,
 * per the WAI-ARIA tabs pattern.
 */

import {
  createContext,
  useContext,
  useId,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

export type TabsVariant = 'underline' | 'pill'

interface TabsContextValue {
  value: string
  setValue: (value: string) => void
  variant: TabsVariant
  baseId: string
}

const TabsContext = createContext<TabsContextValue | null>(null)

function useTabsContext(component: string): TabsContextValue {
  const ctx = useContext(TabsContext)
  if (ctx == null) throw new Error(`<${component}> must be used inside <Tabs>`)
  return ctx
}

export interface TabsProps {
  /** Controlled selected value. */
  value?: string
  /** Uncontrolled initial value. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  variant?: TabsVariant
  children: ReactNode
}

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  variant = 'underline',
  children,
}: TabsProps) {
  const [internal, setInternal] = useState(defaultValue ?? '')
  const current = value ?? internal
  const baseId = useId()
  const setValue = (next: string) => {
    setInternal(next)
    onValueChange?.(next)
  }
  return (
    <TabsContext.Provider value={{ value: current, setValue, variant, baseId }}>
      {children}
    </TabsContext.Provider>
  )
}

export interface TabListProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export function TabList({ children, className, ...rest }: TabListProps) {
  const { variant } = useTabsContext('TabList')
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'),
    )
    const current = tabs.findIndex((tab) => tab === document.activeElement)
    if (current === -1) return
    let next = -1
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length
    else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    if (next === -1) return
    event.preventDefault()
    const tab = tabs[next]
    tab?.focus()
    tab?.click() // automatic activation
  }
  return (
    <div
      role="tablist"
      className={[`tabs`, `tabs--${variant}`, className ?? ''].filter(Boolean).join(' ')}
      onKeyDown={onKeyDown}
      {...rest}
    >
      {children}
    </div>
  )
}

export interface TabProps {
  value: string
  disabled?: boolean
  children: ReactNode
}

export function Tab({ value, disabled, children }: TabProps) {
  const { value: selected, setValue, baseId } = useTabsContext('Tab')
  const isSelected = selected === value
  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-selected={isSelected}
      aria-controls={`${baseId}-panel-${value}`}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      className={`tabs__tab${isSelected ? ' is-selected' : ''}`}
      onClick={() => {
        setValue(value)
      }}
    >
      {children}
    </button>
  )
}

export interface TabPanelProps extends HTMLAttributes<HTMLDivElement> {
  value: string
  children: ReactNode
}

export function TabPanel({ value, children, className, ...rest }: TabPanelProps) {
  const { value: selected, baseId } = useTabsContext('TabPanel')
  if (selected !== value) return null
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${value}`}
      aria-labelledby={`${baseId}-tab-${value}`}
      tabIndex={0}
      className={['tabs__panel', className ?? ''].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </div>
  )
}
