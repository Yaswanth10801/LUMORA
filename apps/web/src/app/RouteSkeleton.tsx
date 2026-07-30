import { Skeleton } from '@lumora/ui'

/**
 * The shape of a page, not a spinner on a blank screen (`planner.md` Step 2.6).
 * Shown while a session is being checked or a route chunk is loading.
 */
export function RouteSkeleton() {
  return (
    <div className="route-skeleton" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <Skeleton shape="rect" height="2.5rem" width="18rem" />
      <div className="route-skeleton__row">
        <Skeleton shape="rect" height="9rem" />
        <Skeleton shape="rect" height="9rem" />
        <Skeleton shape="rect" height="9rem" />
      </div>
      <Skeleton shape="rect" height="14rem" />
    </div>
  )
}
