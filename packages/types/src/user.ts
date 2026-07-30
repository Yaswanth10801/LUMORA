/** The user, as the browser is allowed to see them. Mirrors the `User` and
 * `UserSettings` models in `planner.md` §5.3 — minus anything private. */

export type Role = 'LEARNER' | 'MENTOR' | 'ADMIN'

export interface User {
  id: string
  email: string
  name: string | null
  avatarUrl: string | null
  role: Role
  /** ISO 8601 UTC. `null` until the onboarding wizard is finished. */
  onboardedAt: string | null
  timezone: string
  createdAt: string
}

export type ThemePreference = 'light' | 'dark' | 'system'
export type Density = 'comfortable' | 'compact'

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

export interface UpdateProfileInput {
  name: string
  bio?: string
  timezone: string
}
