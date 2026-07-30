import { Card, CardBody, CardHeader, Icon, Switch, useTheme, type ThemeMode } from '@lumora/ui'
import { Monitor, Moon, Sun } from 'lucide-react'

import { usePreferences } from './usePreferences'

const THEMES: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

export function AppearanceSettingsPage() {
  const { mode, setMode } = useTheme()
  const { preferences, update } = usePreferences()

  return (
    <div className="settings__panels">
      <Card>
        <CardHeader>
          <h2 className="text-h4">Theme</h2>
          <p>Your choice is remembered on this device.</p>
        </CardHeader>
        <CardBody>
          <div className="settings__choices" role="radiogroup" aria-label="Theme">
            {THEMES.map((theme) => (
              <button
                key={theme.value}
                type="button"
                role="radio"
                aria-checked={mode === theme.value}
                className={`settings__choice${mode === theme.value ? ' is-selected' : ''}`}
                onClick={() => {
                  setMode(theme.value)
                }}
              >
                <Icon icon={theme.icon} />
                <span>{theme.label}</span>
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-h4">Density</h2>
          <p>How much breathing room the interface uses.</p>
        </CardHeader>
        <CardBody>
          <div className="settings__choices" role="radiogroup" aria-label="Density">
            {(['comfortable', 'compact'] as const).map((density) => (
              <button
                key={density}
                type="button"
                role="radio"
                aria-checked={preferences.density === density}
                className={`settings__choice${preferences.density === density ? ' is-selected' : ''}`}
                onClick={() => {
                  update({ density })
                }}
              >
                <span>{density === 'comfortable' ? 'Comfortable' : 'Compact'}</span>
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-h4">Motion</h2>
          <p>Lumora already respects your system setting. This forces it on regardless.</p>
        </CardHeader>
        <CardBody>
          <Switch
            label="Reduce motion"
            checked={preferences.reducedMotion}
            onChange={(e) => {
              update({ reducedMotion: e.target.checked })
            }}
          />
        </CardBody>
      </Card>
    </div>
  )
}
