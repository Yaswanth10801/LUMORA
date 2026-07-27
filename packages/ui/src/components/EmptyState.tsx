/**
 * EmptyState / ErrorState — planner.md Slice 1, Tier 2.
 *
 * "Icon + title + description + action — used everywhere."
 * ErrorState is the same shape with a retry affordance built in.
 */

import { RotateCcw, TriangleAlert } from 'lucide-react'

import { Button } from './Button'
import { Icon } from './Icon'

import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  /** Usually a Button — rendered under the description. */
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      {icon != null && (
        <span className="empty-state__icon">
          <Icon icon={icon} size="lg" />
        </span>
      )}
      <h3 className="empty-state__title text-h4">{title}</h3>
      {description != null && <p className="empty-state__description">{description}</p>}
      {action != null && <div className="empty-state__action">{action}</div>}
    </div>
  )
}

export interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'The request failed. Check your connection and try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="empty-state empty-state--error" role="alert">
      <span className="empty-state__icon empty-state__icon--error">
        <Icon icon={TriangleAlert} size="lg" />
      </span>
      <h3 className="empty-state__title text-h4">{title}</h3>
      <p className="empty-state__description">{description}</p>
      {onRetry != null && (
        <div className="empty-state__action">
          <Button variant="secondary" iconStart={<Icon icon={RotateCcw} />} onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  )
}
