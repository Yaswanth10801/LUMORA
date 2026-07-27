/**
 * Table — planner.md Slice 1, Tier 2.
 *
 * Content-level surface (.solid — Law 1: reading never sits on blur).
 * Sortable headers cycle none → asc → desc and expose aria-sort;
 * the header row is sticky inside the scroll wrapper; an empty data
 * array renders the `empty` slot instead of a bare grid.
 */

import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

import { ELEVATION } from '../tokens/elevation'

import { Icon } from './Icon'

export interface TableColumn<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  /** Providing a sort accessor makes the header sortable. */
  sortValue?: (row: T) => string | number
  align?: 'left' | 'right'
}

export interface TableProps<T> {
  columns: TableColumn<T>[]
  data: T[]
  rowKey: (row: T) => string | number
  /** Rendered instead of the body when `data` is empty. */
  empty?: ReactNode
  /** Accessible name for the table. */
  label?: string
}

type SortDir = 'asc' | 'desc'

export function Table<T>({ columns, data, rowKey, empty, label }: TableProps<T>) {
  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(null)

  const sorted = useMemo(() => {
    if (sort == null) return data
    const column = columns.find((c) => c.key === sort.key)
    const accessor = column?.sortValue
    if (accessor == null) return data
    return [...data].sort((a, b) => {
      const va = accessor(a)
      const vb = accessor(b)
      const cmp =
        typeof va === 'number' && typeof vb === 'number'
          ? va - vb
          : String(va).localeCompare(String(vb))
      return sort.dir === 'asc' ? cmp : -cmp
    })
  }, [columns, data, sort])

  const cycle = (key: string) => {
    setSort((prev) => {
      if (prev?.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  return (
    <div className={`table-wrap ${ELEVATION.content.className}`}>
      <table className="table" aria-label={label}>
        <thead className="table__head">
          <tr>
            {columns.map((column) => {
              const sortable = column.sortValue != null
              const active = sort?.key === column.key ? sort.dir : undefined
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : undefined
                  }
                  className={column.align === 'right' ? 'table__th table__th--right' : 'table__th'}
                >
                  {sortable ? (
                    <button
                      type="button"
                      className="table__sort"
                      onClick={() => {
                        cycle(column.key)
                      }}
                    >
                      {column.header}
                      <Icon
                        icon={
                          active === 'asc'
                            ? ChevronUp
                            : active === 'desc'
                              ? ChevronDown
                              : ChevronsUpDown
                        }
                        size="sm"
                      />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        {sorted.length > 0 && (
          <tbody>
            {sorted.map((row) => (
              <tr key={rowKey(row)} className="table__row">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={
                      column.align === 'right' ? 'table__td table__td--right' : 'table__td'
                    }
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        )}
      </table>
      {sorted.length === 0 && <div className="table__empty">{empty ?? 'Nothing here yet.'}</div>}
    </div>
  )
}
