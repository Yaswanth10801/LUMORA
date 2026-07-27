/**
 * Label / FormField — planner.md Slice 1, Tier 1.
 *
 * FormField wires label + helper + error to its child control for
 * screen readers: the child receives `id`, `aria-describedby`, and
 * error state is announced via role="alert".
 */

import {
  cloneElement,
  isValidElement,
  useId,
  type LabelHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react'

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean
}

export function Label({ required = false, className, children, ...rest }: LabelProps) {
  const classes = ['label', className ?? ''].filter(Boolean).join(' ')
  return (
    <label className={classes} {...rest}>
      {children}
      {required && (
        <span className="label__required" aria-hidden>
          *
        </span>
      )}
    </label>
  )
}

interface FieldChildProps {
  id?: string
  'aria-describedby'?: string
  error?: boolean
}

export interface FormFieldProps {
  label: ReactNode
  required?: boolean
  /** Guidance shown under the control. */
  helper?: ReactNode
  /** Error message; when set it replaces the helper and marks the control invalid. */
  error?: ReactNode
  /** A single form control (Input, Textarea, Select, …). */
  children: ReactElement<FieldChildProps>
  className?: string
}

export function FormField({ label, required, helper, error, children, className }: FormFieldProps) {
  const id = useId()
  const descriptionId = `${id}-description`
  const hasDescription = error != null || helper != null

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        ...(hasDescription ? { 'aria-describedby': descriptionId } : {}),
        ...(error != null ? { error: true } : {}),
      })
    : children

  const classes = ['form-field', className ?? ''].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      <Label htmlFor={id} required={required ?? false}>
        {label}
      </Label>
      {control}
      {error != null ? (
        <span id={descriptionId} className="form-field__error" role="alert">
          {error}
        </span>
      ) : helper != null ? (
        <span id={descriptionId} className="form-field__helper">
          {helper}
        </span>
      ) : null}
    </div>
  )
}
