/**
 * Pagination — planner.md Slice 1, Tier 2.
 *
 * Page numbers with ellipsis collapse + prev/next. The current page
 * carries aria-current="page"; nav is labelled for screen readers.
 */

import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from './Button'
import { Icon } from './Icon'

export interface PaginationProps {
  /** 1-based current page. */
  page: number
  pageCount: number
  onPageChange: (page: number) => void
  /** Pages shown on each side of the current page. Default 1. */
  siblingCount?: number
}

const GAP = 'gap' as const

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

function pageItems(page: number, pageCount: number, siblingCount: number): (number | typeof GAP)[] {
  // First, last, current ± siblings; gaps collapse to an ellipsis.
  const wanted = new Set([1, pageCount, ...range(page - siblingCount, page + siblingCount)])
  const pages = range(1, pageCount).filter((p) => wanted.has(p))
  const items: (number | typeof GAP)[] = []
  let prev = 0
  for (const p of pages) {
    if (p - prev === 2) items.push(prev + 1)
    else if (p - prev > 2) items.push(GAP)
    items.push(p)
    prev = p
  }
  return items
}

export function Pagination({ page, pageCount, onPageChange, siblingCount = 1 }: PaginationProps) {
  if (pageCount < 1) return null
  return (
    <nav className="pagination" aria-label="Pagination">
      <Button
        variant="ghost"
        size="sm"
        aria-label="Previous page"
        disabled={page <= 1}
        iconStart={<Icon icon={ChevronLeft} />}
        onClick={() => {
          onPageChange(page - 1)
        }}
      />
      {pageItems(page, pageCount, siblingCount).map((item, i) =>
        item === GAP ? (
          <span key={`gap-${String(i)}`} className="pagination__gap" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={`pagination__page${item === page ? ' is-current' : ''}`}
            aria-label={`Page ${String(item)}`}
            {...(item === page ? { 'aria-current': 'page' as const } : {})}
            onClick={() => {
              onPageChange(item)
            }}
          >
            {item}
          </button>
        ),
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label="Next page"
        disabled={page >= pageCount}
        iconStart={<Icon icon={ChevronRight} />}
        onClick={() => {
          onPageChange(page + 1)
        }}
      />
    </nav>
  )
}
