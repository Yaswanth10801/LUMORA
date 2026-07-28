/**
 * CitationChip — planner.md Slice 1, Tier 3.
 * [N] badge that calls onOpen with the citation index.
 */

import type { ButtonHTMLAttributes } from 'react'

export interface CitationChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  index: number
  onOpen: (index: number) => void
}

export function CitationChip({ index, onOpen, className, ...rest }: CitationChipProps) {
  return (
    <button
      type="button"
      className={['citation-chip', className ?? ''].filter(Boolean).join(' ')}
      aria-label={`Source ${String(index)}`}
      onClick={() => {
        onOpen(index)
      }}
      {...rest}
    >
      {index}
    </button>
  )
}
