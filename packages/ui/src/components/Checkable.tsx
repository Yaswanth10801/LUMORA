/**
 * Checkbox / Radio / Switch — planner.md Slice 1, Tier 1.
 *
 * All three wrap a real hidden <input> so keyboard and screen-reader
 * behaviour is native. The visual box mirrors :checked/:indeterminate
 * via CSS sibling selectors; the focus ring rides the visual.
 */

import { Check, Minus } from 'lucide-react'
import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react'

interface CheckBaseProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode
}

export interface CheckboxProps extends CheckBaseProps {
  indeterminate?: boolean
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, indeterminate = false, className, disabled, ...rest },
  ref,
) {
  const innerRef = useRef<HTMLInputElement>(null)
  // Merge the forwarded ref with the local one (no non-null assertions).
  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      innerRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref != null) ref.current = node
    },
    [ref],
  )

  // `indeterminate` is a DOM property, not an attribute.
  useEffect(() => {
    if (innerRef.current) innerRef.current.indeterminate = indeterminate
  }, [indeterminate])

  const classes = ['check', disabled ? 'check--disabled' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <label className={classes}>
      <span className="check__box">
        <input
          ref={setRefs}
          type="checkbox"
          className="check__input"
          disabled={disabled}
          {...rest}
        />
        <span className="check__visual" aria-hidden>
          {indeterminate ? (
            <Minus size={12} strokeWidth={3} />
          ) : (
            <Check size={12} strokeWidth={3} />
          )}
        </span>
      </span>
      {label != null && <span className="check__label">{label}</span>}
    </label>
  )
})

export type RadioProps = CheckBaseProps

export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { label, className, disabled, ...rest },
  ref,
) {
  const classes = ['check', disabled ? 'check--disabled' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <label className={classes}>
      <span className="check__box">
        <input ref={ref} type="radio" className="check__input" disabled={disabled} {...rest} />
        <span className="check__visual check__visual--radio" aria-hidden />
      </span>
      {label != null && <span className="check__label">{label}</span>}
    </label>
  )
})

export type SwitchProps = CheckBaseProps

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { label, className, disabled, ...rest },
  ref,
) {
  const classes = ['check', disabled ? 'check--disabled' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <label className={classes}>
      <span className="switch">
        <input
          ref={ref}
          type="checkbox"
          role="switch"
          className="switch__input"
          disabled={disabled}
          {...rest}
        />
        <span className="switch__track" aria-hidden />
        <span className="switch__thumb" aria-hidden />
      </span>
      {label != null && <span className="check__label">{label}</span>}
    </label>
  )
})
