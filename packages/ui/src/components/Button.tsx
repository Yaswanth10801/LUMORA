/**
 * Button — planner.md Slice 1, Tier 1.
 *
 * primary | secondary | ghost | danger | link × sm | md | lg
 * States: default, hover, active, focus (a11y.css ring), disabled,
 * loading (spinner overlays, label hidden but width preserved).
 */

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  /** Icon (or any node) rendered before the label. */
  iconStart?: ReactNode
  /** Icon (or any node) rendered after the label. */
  iconEnd?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    iconStart,
    iconEnd,
    className,
    children,
    disabled,
    type = 'button',
    ...rest
  },
  ref,
) {
  const classes = [
    'btn',
    `btn--${variant}`,
    `btn--${size}`,
    loading ? 'btn--loading' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  const spinnerVariant = variant === 'primary' || variant === 'danger' ? 'on-brand' : 'default'

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled ?? loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      <span className="btn__label" style={{ display: 'contents' }}>
        {iconStart}
        {children}
        {iconEnd}
      </span>
      {loading && (
        <span className="btn__spinner">
          <Spinner size={size === 'lg' ? 'md' : 'sm'} variant={spinnerVariant} />
        </span>
      )}
    </button>
  )
})
