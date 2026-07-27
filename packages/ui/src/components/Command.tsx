/**
 * Command — planner.md Slice 1, Tier 2. The ⌘K palette.
 *
 * Level-5 surface on the shared Overlay (trap, Escape, scroll lock,
 * focus return). Combobox pattern: the input keeps focus, ArrowUp /
 * ArrowDown move the active option via aria-activedescendant,
 * Enter selects, matches filter on label + keywords.
 */

import { Search } from 'lucide-react'
import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react'

import { ELEVATION } from '../tokens/elevation'

import { Icon } from './Icon'
import { Overlay } from './Overlay'

import type { LucideIcon } from 'lucide-react'

export interface CommandItem {
  id: string
  label: string
  icon?: LucideIcon
  /** Extra strings the filter matches besides the label. */
  keywords?: string[]
  group?: string
  onSelect: () => void
}

export interface CommandProps {
  open: boolean
  onClose: () => void
  items: CommandItem[]
  placeholder?: string
}

export function Command({
  open,
  onClose,
  items,
  placeholder = 'Type a command or search…',
}: CommandProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const listId = useId()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q === '') return items
    return items.filter((item) =>
      [item.label, ...(item.keywords ?? [])].some((text) => text.toLowerCase().includes(q)),
    )
  }, [items, query])

  // Reset per open/query so the active option always exists.
  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])
  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  const select = (item: CommandItem) => {
    onClose()
    item.onSelect()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, filtered.length - 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
        break
      case 'Enter': {
        event.preventDefault()
        const item = filtered[activeIndex]
        if (item != null) select(item)
        break
      }
    }
  }

  // Group while preserving item order; ungrouped items come first.
  const groups = useMemo(() => {
    const order: { group: string | undefined; items: { item: CommandItem; index: number }[] }[] = []
    filtered.forEach((item, index) => {
      const bucket = order.find((g) => g.group === item.group)
      if (bucket == null) order.push({ group: item.group, items: [{ item, index }] })
      else bucket.items.push({ item, index })
    })
    return order
  }, [filtered])

  return (
    <Overlay open={open} onClose={onClose} rootClassName="overlay--command">
      <div
        className={`command ${ELEVATION.modal.className}`}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="command__search">
          <Icon icon={Search} />
          <input
            data-autofocus
            className="command__input"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={
              filtered.length > 0 ? `${listId}-${String(activeIndex)}` : undefined
            }
            aria-label="Search commands"
            placeholder={placeholder}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
            }}
            onKeyDown={onKeyDown}
          />
          <kbd className="command__kbd">esc</kbd>
        </div>
        <div id={listId} role="listbox" aria-label="Commands" className="command__list">
          {filtered.length === 0 && <p className="command__empty">No results for “{query}”</p>}
          {groups.map((bucket) => (
            <div key={bucket.group ?? '__ungrouped'} className="command__group">
              {bucket.group != null && (
                <div className="command__group-label" aria-hidden>
                  {bucket.group}
                </div>
              )}
              {bucket.items.map(({ item, index }) => (
                <div
                  key={item.id}
                  id={`${listId}-${String(index)}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  className="command__item"
                  data-active={index === activeIndex || undefined}
                  onPointerMove={() => {
                    setActiveIndex(index)
                  }}
                  onClick={() => {
                    select(item)
                  }}
                >
                  {item.icon != null && <Icon icon={item.icon} size="sm" />}
                  {item.label}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Overlay>
  )
}
