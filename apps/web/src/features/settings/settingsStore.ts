import type { Density, NotificationSettings } from '@lumora/types'

/**
 * Local preference storage for Slice 2.
 *
 * ⚠️ Slice 3 moves these to `UserSettings` on the server; the shapes here are
 * already the `@lumora/types` ones so only the transport changes. Theme is not
 * duplicated here — `ThemeProvider` in `@lumora/ui` owns it.
 */

export interface LocalPreferences {
  density: Density
  reducedMotion: boolean
  bio: string
  timezone: string
  notifications: NotificationSettings
}

export const DEFAULT_PREFERENCES: LocalPreferences = {
  density: 'comfortable',
  reducedMotion: false,
  bio: '',
  timezone: 'UTC',
  notifications: {
    emailDigest: true,
    studyReminders: true,
    streakAlerts: true,
    productUpdates: false,
  },
}

const keyFor = (userId: string) => `lumora-preferences:${userId}`

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function loadPreferences(userId: string): LocalPreferences {
  const raw = storage()?.getItem(keyFor(userId))
  const base: LocalPreferences = { ...DEFAULT_PREFERENCES, timezone: detectTimezone() }
  if (raw == null) return base

  try {
    const parsed = JSON.parse(raw) as Partial<LocalPreferences>
    return {
      density: parsed.density === 'compact' ? 'compact' : base.density,
      reducedMotion:
        typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : base.reducedMotion,
      bio: typeof parsed.bio === 'string' ? parsed.bio : base.bio,
      timezone:
        typeof parsed.timezone === 'string' && parsed.timezone !== ''
          ? parsed.timezone
          : base.timezone,
      notifications: { ...base.notifications, ...(parsed.notifications ?? {}) },
    }
  } catch {
    return base
  }
}

export function savePreferences(userId: string, preferences: LocalPreferences): void {
  storage()?.setItem(keyFor(userId), JSON.stringify(preferences))
}

export function clearPreferences(userId: string): void {
  storage()?.removeItem(keyFor(userId))
}

/**
 * Applies preferences that change how the whole document renders.
 * Kept here so every caller stays in sync with the attribute names.
 */
export function applyPreferences(preferences: LocalPreferences): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.density = preferences.density
  if (preferences.reducedMotion) document.documentElement.dataset.reducedMotion = 'true'
  else delete document.documentElement.dataset.reducedMotion
}
