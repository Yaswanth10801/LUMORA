/**
 * TanStack Query key registry (`planner.md` Step 2.5).
 *
 * Keys are arrays and they live here, not inline at call sites — that is what
 * makes "invalidate the exact affected keys, never the whole cache" possible.
 */
export const queryKeys = {
  me: () => ['me'] as const,
  settings: () => ['settings'] as const,
  onboarding: () => ['onboarding'] as const,
  roadmaps: () => ['roadmaps'] as const,
  roadmap: (roadmapId: string) => ['roadmaps', roadmapId] as const,
} as const

/** Default staleness. Realtime surfaces pass `0` explicitly. */
export const STALE_TIME_MS = 60_000
