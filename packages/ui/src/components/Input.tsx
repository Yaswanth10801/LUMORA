/**
 * Input — planner.md Slice 1, Tier 1.
 *
 * text | email | password | number | search, error state,
 * prefix/suffix icon slots. Sits on elevation 1 (sunken well).
 */

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

// `prefix` is omitted because the native HTML attribute of that name is a
// string (RDFa); ours is a ReactNode icon slot.
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  error?: boolean
  prefix?: ReactNode
  suffix?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { error = false, prefix, suffix, className, disabled, type = 'text', ...rest },
  ref,
) {
  const classes = [
    'field',
    error ? 'field--error' : '',
    disabled ? 'field--disabled' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes}>
      {prefix != null && <span className="field__affix field__affix--prefix">{prefix}</span>}
      <input
        ref={ref}
        type={type}
        className="field__input"
        disabled={disabled}
        aria-invalid={error || undefined}
        {...rest}
      />
      {suffix != null && <span className="field__affix field__affix--suffix">{suffix}</span>}
    </span>
  )
})
