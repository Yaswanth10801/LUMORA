/** The user, as the browser is allowed to see them. Mirrors the `User` and
 * `UserSettings` models in `planner.md` §5.3 — minus anything private. */

/**
 * ⚠️ Each of the three lists below is a `const` tuple with its type derived from
 * it, rather than a bare string union. A union exists only at compile time, so
 * nothing can check it against the enums Prisma generates from `schema.prisma`
 * — and those two lists quietly disagreeing is a real failure mode, not a
 * hypothetical one: `apps/api/src/infra/prisma/schema-contract.spec.ts` was
 * written to catch exactly that and had to *transcribe* the values to do it,
 * because there was nothing here to import. Now there is.
 *
 * They earn their keep in the browser too — a settings dropdown should be
 * rendered from the list, not from a second copy of it.
 */
export const ROLES = ['LEARNER', 'MENTOR', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]

export interface User {
  id: string
  email: string
  name: string | null
  /**
   * ⚠️ Nullable, and `UpdateProfileInput` writes it as an optional string. The
   * API stores an empty bio as `null`, so "cleared" and "never set" are the same
   * state rather than two states a reader would have to tell apart.
   */
  bio: string | null
  avatarUrl: string | null
  role: Role
  /** ISO 8601 UTC. `null` until the onboarding wizard is finished. */
  onboardedAt: string | null
  timezone: string
  createdAt: string
}

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]

export const DENSITIES = ['comfortable', 'compact'] as const
export type Density = (typeof DENSITIES)[number]

export interface UserSettings {
  theme: ThemePreference
  density: Density
  reducedMotion: boolean
  notifications: NotificationSettings
}

export interface NotificationSettings {
  emailDigest: boolean
  studyReminders: boolean
  streakAlerts: boolean
  productUpdates: boolean
}

/** The body of `GET /auth/me` and `PATCH /auth/me`. */
export interface MeResponse {
  user: User
  settings: UserSettings
}
