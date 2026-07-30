import {
  Avatar,
  Button,
  Card,
  CardBody,
  CardHeader,
  FormField,
  Input,
  Textarea,
  useToast,
} from '@lumora/ui'
import { useEffect, useState } from 'react'

import { useAuth } from '../auth/AuthProvider'

import { usePreferences } from './usePreferences'

export function ProfileSettingsPage() {
  const { user } = useAuth()
  const { preferences, update } = usePreferences()
  const { toast } = useToast()

  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [timezone, setTimezone] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)

  // Seed the form once the user and stored preferences have loaded.
  useEffect(() => {
    setName(user?.name ?? '')
  }, [user?.name])
  useEffect(() => {
    setBio(preferences.bio)
    setTimezone(preferences.timezone)
  }, [preferences.bio, preferences.timezone])

  const save = () => {
    if (name.trim() === '') {
      setNameError('Your name cannot be empty.')
      return
    }
    setNameError(null)
    update({ bio, timezone })
    toast({
      title: 'Profile saved',
      description: 'Your display name syncs to the server in Slice 3.',
      variant: 'success',
    })
  }

  return (
    <div className="settings__panels">
      <Card>
        <CardHeader>
          <h2 className="text-h4">Profile</h2>
          <p>How you appear across Lumora.</p>
        </CardHeader>
        <CardBody>
          <div className="settings__avatar-row">
            <Avatar
              name={name === '' ? 'Learner' : name}
              {...(user?.avatarUrl != null ? { src: user.avatarUrl } : {})}
              size="xl"
            />
            <div>
              <Button variant="secondary" disabled>
                Upload a photo
              </Button>
              <p className="settings__hint">
                Avatar uploads need Supabase Storage, which arrives with the backend in Slice 3.
              </p>
            </div>
          </div>

          <FormField label="Display name" error={nameError}>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value)
              }}
              autoComplete="name"
            />
          </FormField>

          <FormField label="Bio" helper="A sentence about what you're working towards.">
            <Textarea
              value={bio}
              onChange={(e) => {
                setBio(e.target.value)
              }}
              maxLength={280}
              showCount
              rows={3}
            />
          </FormField>

          <FormField
            label="Timezone"
            helper="Used to schedule reviews and reminders at sensible hours."
          >
            <Input
              value={timezone}
              onChange={(e) => {
                setTimezone(e.target.value)
              }}
            />
          </FormField>

          <Button onClick={save}>Save changes</Button>
        </CardBody>
      </Card>
    </div>
  )
}
