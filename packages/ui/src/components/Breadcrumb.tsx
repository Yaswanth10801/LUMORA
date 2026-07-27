/**
 * Breadcrumb — planner.md Slice 1, Tier 2.
 *
 * Truncating: past `maxItems`, the middle collapses to an ellipsis
 * (first item and the last two survive — the ends carry the meaning).
 */

import { ChevronRight } from 'lucide-react'
import { Fragment } from 'react'

import { Icon } from './Icon'

export interface BreadcrumbItem {
  label: string
  href?: string
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[]
  /** Collapse the middle beyond this many items. Default 4. */
  maxItems?: number
}

const ELLIPSIS = { label: '…' } as const

export function Breadcrumb({ items, maxItems = 4 }: BreadcrumbProps) {
  const first = items[0]
  const visible: (BreadcrumbItem | typeof ELLIPSIS)[] =
    items.length > maxItems && first != null
      ? [first, ELLIPSIS, ...items.slice(items.length - (maxItems - 2))]
      : items

  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <ol className="breadcrumb__list">
        {visible.map((item, i) => {
          const isLast = i === visible.length - 1
          const isEllipsis = item === ELLIPSIS
          return (
            <Fragment key={`${item.label}-${String(i)}`}>
              <li className="breadcrumb__item">
                {isEllipsis ? (
                  <span className="breadcrumb__ellipsis" aria-hidden>
                    …
                  </span>
                ) : isLast ? (
                  <span className="breadcrumb__current" aria-current="page">
                    {item.label}
                  </span>
                ) : (
                  <a className="breadcrumb__link" href={'href' in item ? item.href : undefined}>
                    {item.label}
                  </a>
                )}
              </li>
              {!isLast && (
                <li className="breadcrumb__separator" aria-hidden>
                  <Icon icon={ChevronRight} size="sm" />
                </li>
              )}
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}
