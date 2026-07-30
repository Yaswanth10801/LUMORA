import { Button, Card, CardBody, CardHeader, Dialog, FormField, Input, useToast } from '@lumora/ui'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { PASSWORD_MIN_LENGTH, validatePassword } from '../auth/authErrors'
import { useAuth } from '../auth/AuthProvider'
import { clearOnboarding } from '../onboarding/onboardingStore'

import { clearPreferences } from './settingsStore'

const DELETE_PHRASE = 'delete my account'

export function AccountSettingsPage() {
  const { user, updatePassword, signOut } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [busy, setBusy] = useState(false)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [typed, setTyped] = useState('')

  const changePassword = async () => {
    const next: typeof errors = {}
    const problem = validatePassword(password)
    if (problem !== null) next.password = problem
    if (confirm !== password) next.confirm = 'Both passwords must match.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)

    if (result.ok) {
      setPassword('')
      setConfirm('')
      toast({
        title: 'Password updated',
        description: 'Your old password no longer works.',
        variant: 'success',
      })
    } else {
      toast({
        title: 'Could not update password',
        description: result.message ?? 'Something went wrong. Please try again.',
        variant: 'error',
      })
    }
  }

  const deleteAccount = async () => {
    // ⚠️ Slice 2 has no API, so this signs out and clears local data. The real
    // soft-delete (`User.deletedAt`) lands with the backend in Slice 3.
    //
    // Order matters: leave the protected tree first, then end the session, and
    // only wipe local data once nothing is watching it. Clearing first makes
    // `ProtectedRoute` see an un-onboarded user and bounce through
    // `/onboarding` → `/login?next=…` on the way out.
    const deleted = user
    setDeleteOpen(false)
    void navigate('/', { replace: true })

    await signOut()

    if (deleted !== null) {
      clearOnboarding(deleted.id)
      clearPreferences(deleted.id)
    }

    toast({
      title: 'Signed out',
      description: 'Server-side account deletion arrives with the backend in Slice 3.',
      variant: 'info',
    })
  }

  return (
    <div className="settings__panels">
      <Card>
        <CardHeader>
          <h2 className="text-h4">Email</h2>
          <p>The address you sign in with.</p>
        </CardHeader>
        <CardBody>
          <FormField label="Email address">
            <Input value={user?.email ?? ''} readOnly disabled />
          </FormField>
          <p className="settings__hint">
            Changing your email requires confirming both addresses — that flow needs the backend
            (Slice 3).
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-h4">Password</h2>
          <p>Choose something you don't use anywhere else.</p>
        </CardHeader>
        <CardBody>
          <FormField
            label="New password"
            error={errors.password}
            helper={`At least ${String(PASSWORD_MIN_LENGTH)} characters.`}
          >
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
              }}
            />
          </FormField>

          <FormField label="Confirm new password" error={errors.confirm}>
            <Input
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value)
              }}
            />
          </FormField>

          <Button
            onClick={() => {
              void changePassword()
            }}
            loading={busy}
          >
            Change password
          </Button>
        </CardBody>
      </Card>

      <Card className="settings__danger">
        <CardHeader>
          <h2 className="text-h4">Delete account</h2>
          <p>This removes your learning history. It cannot be undone.</p>
        </CardHeader>
        <CardBody>
          <Button
            variant="danger"
            onClick={() => {
              setDeleteOpen(true)
            }}
          >
            Delete my account
          </Button>
        </CardBody>
      </Card>

      <Dialog
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false)
          setTyped('')
        }}
        title="Delete your account?"
        description="Your roadmaps, notes, and progress go with it. This cannot be undone."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setDeleteOpen(false)
                setTyped('')
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={typed.trim().toLowerCase() !== DELETE_PHRASE}
              onClick={() => {
                void deleteAccount()
              }}
            >
              Delete account
            </Button>
          </>
        }
      >
        <FormField label={`Type "${DELETE_PHRASE}" to confirm`}>
          <Input
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value)
            }}
            autoComplete="off"
            placeholder={DELETE_PHRASE}
          />
        </FormField>
      </Dialog>
    </div>
  )
}
