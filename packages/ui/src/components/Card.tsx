/**
 * Card — planner.md Slice 1, Tier 2.
 *
 * Header / body / footer slots on the `raised` elevation (glass-2).
 * `hoverLift` adds the subtle translate for clickable cards.
 */

import { forwardRef, type HTMLAttributes, type ReactNode } from 'react'

import { ELEVATION } from '../tokens/elevation'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hoverLift?: boolean
}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { hoverLift = false, className, children, ...rest },
  ref,
) {
  const classes = [
    'card',
    ELEVATION.raised.className,
    hoverLift ? 'card--lift' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div ref={ref} className={classes} {...rest}>
      {children}
    </div>
  )
})

export interface CardSectionProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
}

export function CardHeader({ className, children, ...rest }: CardSectionProps) {
  return (
    <div className={['card__header', className ?? ''].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  )
}

export function CardBody({ className, children, ...rest }: CardSectionProps) {
  return (
    <div className={['card__body', className ?? ''].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  )
}

export function CardFooter({ className, children, ...rest }: CardSectionProps) {
  return (
    <div className={['card__footer', className ?? ''].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  )
}
