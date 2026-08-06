/**
 * The shell every transactional email is rendered into — planner.md Slice 3,
 * Step 3.8.
 *
 * ⚠️ Styles are inline objects, not classes or a stylesheet. Gmail strips
 * `<style>` blocks in some contexts and Outlook renders through Word, so a
 * design system that works in the browser is exactly the wrong instinct here.
 * Colours come from `./palette.ts`, which is email's equivalent of
 * `palette.css` and explains why the two cannot be one file (D-010).
 */

import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'

import { EMAIL_COLOR as COLOR } from './palette'

import type { ReactNode } from 'react'

const styles = {
  body: {
    backgroundColor: COLOR.background,
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    margin: 0,
    padding: '24px 0',
  },
  container: {
    backgroundColor: COLOR.surface,
    border: `1px solid ${COLOR.border}`,
    borderRadius: '8px',
    margin: '0 auto',
    maxWidth: '560px',
    padding: '32px',
  },
  brand: { color: COLOR.text, fontSize: '20px', fontWeight: 700, margin: '0 0 24px' },
  footer: { color: COLOR.muted, fontSize: '12px', lineHeight: '18px', margin: '4px 0' },
  hr: { borderColor: COLOR.border, margin: '32px 0 16px' },
} as const

export interface LayoutProps {
  /**
   * ⚠️ The inbox preview line. Without it, clients pull the first words of the
   * body, which for a verification email is the recipient's own name followed by
   * a truncated sentence — and the whole point of the subject line is lost in the
   * list view.
   */
  preview: string
  children: ReactNode
  /** Absolute, because a relative URL in an email resolves against nothing. */
  unsubscribeUrl?: string
}

export function Layout({ preview, children, unsubscribeUrl }: LayoutProps): React.JSX.Element {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Text style={styles.brand}>Lumora</Text>
          {children}
          <Hr style={styles.hr} />
          <Section>
            <Text style={styles.footer}>
              You are receiving this because you have a Lumora account.
            </Text>
            {/* ⚠️ Present only when the caller supplies it. Transactional mail —
                a password reset, an address verification — must not carry an
                unsubscribe link: it is not marketing, and a user who clicks it
                would opt out of the messages they cannot use the account
                without. The weekly report is the one that gets it. */}
            {unsubscribeUrl === undefined ? null : (
              <Text style={styles.footer}>
                <Link href={unsubscribeUrl} style={{ color: COLOR.muted }}>
                  Unsubscribe from these emails
                </Link>
              </Text>
            )}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

/** Shared by the templates, so four files cannot drift into four button styles. */
export const shared = {
  heading: { color: COLOR.text, fontSize: '24px', fontWeight: 700, margin: '0 0 16px' },
  paragraph: { color: COLOR.text, fontSize: '15px', lineHeight: '24px', margin: '0 0 16px' },
  button: {
    backgroundColor: COLOR.text,
    borderRadius: '6px',
    color: COLOR.surface,
    display: 'inline-block',
    fontSize: '15px',
    fontWeight: 600,
    padding: '12px 24px',
    textDecoration: 'none',
  },
  /* ⚠️ The link is always also shown as text. Some clients rewrite or break
     buttons, and a user who cannot click the button must still be able to reach
     the URL — otherwise a password reset is unrecoverable. */
  fallback: {
    color: COLOR.muted,
    fontSize: '12px',
    lineHeight: '18px',
    margin: '16px 0 0',
    wordBreak: 'break-all' as const,
  },
} as const
