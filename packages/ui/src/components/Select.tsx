/**
 * Select — planner.md Slice 1, Tier 1.
 *
 * Styled native <select>: full keyboard/screen-reader behaviour for
 * free. Grouped options supported via `groups`. The searchable
 * combobox variant arrives with Tier 2 (DropdownMenu machinery).
 */

import { ChevronDown } from 'lucide-react'
import { forwardRef, type SelectHTMLAttributes } from 'react'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectGroup {
  label: string
  options: SelectOption[]
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options?: SelectOption[]
  groups?: SelectGroup[]
  placeholder?: string
  error?: boolean
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { options, groups, placeholder, error = false, className, defaultValue, ...rest },
  ref,
) {
  const classes = ['select', error ? 'select--error' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes}>
      <select
        ref={ref}
        className="select__control"
        aria-invalid={error || undefined}
        defaultValue={defaultValue ?? (placeholder != null ? '' : undefined)}
        {...rest}
      >
        {placeholder != null && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options?.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
        {groups?.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <ChevronDown size={16} className="select__chevron" aria-hidden />
    </span>
  )
})
