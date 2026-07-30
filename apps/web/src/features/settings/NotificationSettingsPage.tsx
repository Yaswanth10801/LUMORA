import { Card, CardBody, CardHeader, Switch } from '@lumora/ui'

import { usePreferences } from './usePreferences'

import type { NotificationSettings } from '@lumora/types'

const CHANNELS: { key: keyof NotificationSettings; label: string; description: string }[] = [
  {
    key: 'studyReminders',
    label: 'Study reminders',
    description: 'A nudge when a planned session is due.',
  },
  {
    key: 'streakAlerts',
    label: 'Streak alerts',
    description: "A heads-up when today's streak is about to lapse.",
  },
  {
    key: 'emailDigest',
    label: 'Weekly digest',
    description: 'What you learned and what is coming up.',
  },
  {
    key: 'productUpdates',
    label: 'Product updates',
    description: 'Occasional news about new Lumora features.',
  },
]

export function NotificationSettingsPage() {
  const { preferences, update } = usePreferences()

  return (
    <div className="settings__panels">
      <Card>
        <CardHeader>
          <h2 className="text-h4">Notifications</h2>
          <p>
            Delivery starts with the notification service in Slice 11. Your choices are saved now.
          </p>
        </CardHeader>
        <CardBody>
          <ul className="settings__toggles">
            {CHANNELS.map((channel) => (
              <li key={channel.key}>
                <Switch
                  label={channel.label}
                  checked={preferences.notifications[channel.key]}
                  onChange={(e) => {
                    update({
                      notifications: {
                        ...preferences.notifications,
                        [channel.key]: e.target.checked,
                      },
                    })
                  }}
                />
                <p className="settings__hint">{channel.description}</p>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  )
}
