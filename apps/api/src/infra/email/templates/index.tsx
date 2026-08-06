/**
 * The four transactional emails — planner.md Slice 3, Step 3.8: "welcome,
 * verify, reset, weekly report".
 *
 * ⚠️ Each template owns a Zod schema for its own variables, and the registry
 * below is the only thing that knows all four. The email job payload carries
 * `variables` as a loose `Record<string, string | number>` on purpose (see
 * `job-registry.ts`) — that looseness has to be resolved *somewhere*, and the
 * right place is the template that actually reads the values. A missing
 * `verifyUrl` then fails as a named field before anything is sent, rather than
 * as the string "undefined" in a link the user clicks.
 */

import { Button, Section, Text } from '@react-email/components'
import { z } from 'zod'

import { Layout, shared } from './layout'

/** Absolute http(s) — a relative URL in an email resolves against nothing. */
const absoluteUrl = z.url({ protocol: /^https?$/, hostname: z.regexes.domain })

const WELCOME = z.object({ name: z.string().min(1), startUrl: absoluteUrl })
const VERIFY_EMAIL = z.object({ verifyUrl: absoluteUrl })
const RESET_PASSWORD = z.object({ resetUrl: absoluteUrl })
const WEEKLY_REPORT = z.object({
  name: z.string().min(1),
  lessonsCompleted: z.coerce.number().int().nonnegative(),
  minutesLearned: z.coerce.number().int().nonnegative(),
  reportUrl: absoluteUrl,
  unsubscribeUrl: absoluteUrl,
})

function Welcome({ name, startUrl }: z.infer<typeof WELCOME>): React.JSX.Element {
  return (
    <Layout preview="Your Lumora account is ready">
      <Text style={shared.heading}>Welcome, {name}</Text>
      <Text style={shared.paragraph}>
        Your account is ready. Pick something you want to learn and Lumora will build the path.
      </Text>
      <Section>
        <Button href={startUrl} style={shared.button}>
          Start learning
        </Button>
      </Section>
      <Text style={shared.fallback}>{startUrl}</Text>
    </Layout>
  )
}

function VerifyEmail({ verifyUrl }: z.infer<typeof VERIFY_EMAIL>): React.JSX.Element {
  return (
    <Layout preview="Confirm your email address">
      <Text style={shared.heading}>Confirm your email</Text>
      <Text style={shared.paragraph}>
        Click below to confirm this address. The link expires in 24 hours.
      </Text>
      <Section>
        <Button href={verifyUrl} style={shared.button}>
          Confirm email
        </Button>
      </Section>
      <Text style={shared.fallback}>{verifyUrl}</Text>
    </Layout>
  )
}

function ResetPassword({ resetUrl }: z.infer<typeof RESET_PASSWORD>): React.JSX.Element {
  return (
    <Layout preview="Reset your Lumora password">
      <Text style={shared.heading}>Reset your password</Text>
      <Text style={shared.paragraph}>
        Click below to choose a new password. The link expires in one hour and can be used once.
      </Text>
      <Section>
        <Button href={resetUrl} style={shared.button}>
          Reset password
        </Button>
      </Section>
      {/* ⚠️ Says "ignore this email", not "someone tried to access your
          account". A reset can be requested by anyone who knows an address, so
          alarming language here is a way to frighten a user over a stranger's
          typo — and it is the same reason this email is sent whether or not the
          address exists. */}
      <Text style={shared.paragraph}>
        If you did not ask for this, you can ignore this email — your password will not change.
      </Text>
      <Text style={shared.fallback}>{resetUrl}</Text>
    </Layout>
  )
}

function WeeklyReport({
  name,
  lessonsCompleted,
  minutesLearned,
  reportUrl,
  unsubscribeUrl,
}: z.infer<typeof WEEKLY_REPORT>): React.JSX.Element {
  return (
    /* ⚠️ The only one of the four with an unsubscribe link — it is the only one
       a user can decline and still hold a working account. */
    <Layout preview="Your week on Lumora" unsubscribeUrl={unsubscribeUrl}>
      <Text style={shared.heading}>Your week, {name}</Text>
      <Text style={shared.paragraph}>
        {lessonsCompleted} {lessonsCompleted === 1 ? 'lesson' : 'lessons'} completed across{' '}
        {minutesLearned} {minutesLearned === 1 ? 'minute' : 'minutes'} of learning.
      </Text>
      <Section>
        <Button href={reportUrl} style={shared.button}>
          See the full report
        </Button>
      </Section>
      <Text style={shared.fallback}>{reportUrl}</Text>
    </Layout>
  )
}

/**
 * ⚠️ `subject` lives here rather than at the call site so that the words a user
 * sees are versioned with the words they open. A subject passed in as a
 * parameter drifts from its body the first time either is edited alone.
 *
 * `text` is required by `OutgoingEmail` and hand-written per template rather
 * than derived from the HTML — an automatic strip produces the button label as a
 * bare word with the URL nowhere near it, which is unusable in a plain-text
 * client precisely when the HTML has already failed.
 */
export const EMAIL_TEMPLATES = {
  welcome: {
    schema: WELCOME,
    subject: () => 'Welcome to Lumora',
    render: (variables: z.infer<typeof WELCOME>) => <Welcome {...variables} />,
    text: ({ name, startUrl }: z.infer<typeof WELCOME>) =>
      `Welcome, ${name}.\n\nYour Lumora account is ready. Start here:\n${startUrl}`,
  },
  'verify-email': {
    schema: VERIFY_EMAIL,
    subject: () => 'Confirm your email address',
    render: (variables: z.infer<typeof VERIFY_EMAIL>) => <VerifyEmail {...variables} />,
    text: ({ verifyUrl }: z.infer<typeof VERIFY_EMAIL>) =>
      `Confirm your email address. The link expires in 24 hours.\n\n${verifyUrl}`,
  },
  'reset-password': {
    schema: RESET_PASSWORD,
    subject: () => 'Reset your Lumora password',
    render: (variables: z.infer<typeof RESET_PASSWORD>) => <ResetPassword {...variables} />,
    text: ({ resetUrl }: z.infer<typeof RESET_PASSWORD>) =>
      `Choose a new password. The link expires in one hour and can be used once.\n\n${resetUrl}\n\nIf you did not ask for this, you can ignore this email.`,
  },
  'weekly-report': {
    schema: WEEKLY_REPORT,
    subject: () => 'Your week on Lumora',
    render: (variables: z.infer<typeof WEEKLY_REPORT>) => <WeeklyReport {...variables} />,
    text: ({
      name,
      lessonsCompleted,
      minutesLearned,
      reportUrl,
      unsubscribeUrl,
    }: z.infer<typeof WEEKLY_REPORT>) =>
      `Your week, ${name}.\n\n${String(lessonsCompleted)} lessons completed across ${String(minutesLearned)} minutes of learning.\n\nFull report: ${reportUrl}\n\nUnsubscribe: ${unsubscribeUrl}`,
  },
} as const

export type TemplateName = keyof typeof EMAIL_TEMPLATES
