/**
 * Resend adapter — planner.md Slice 3, Step 3.8: "Resend wrapper with React
 * Email templates: welcome, verify, reset, weekly report".
 *
 * The only file that knows Resend exists. Everything upstream depends on
 * `EmailSender` (`email.sender.ts`).
 *
 * ⚠️ Sending is slow and fails for reasons that have nothing to do with the user
 * in front of us — so the call path that matters is a queue job, not a request
 * handler. This service is what the worker calls; `QUEUE.EMAIL` is how work
 * reaches it.
 */

import { Injectable, Logger } from '@nestjs/common'
import { render } from '@react-email/render'
import { Resend } from 'resend'

import { ExternalServiceError, ValidationError } from '../../common/errors/app-error'
import { getEnv } from '../../config/env.config'

import { EMAIL_TEMPLATES, type TemplateName } from './templates'

import type { EmailSender, OutgoingEmail } from './email.sender'

@Injectable()
export class EmailService implements EmailSender {
  private readonly logger = new Logger(EmailService.name)
  private client: Resend | undefined

  /**
   * Renders a named template and sends it.
   *
   * `variables` is `unknown` because it arrives from a queue payload, where it is
   * typed only as a loose record — the template's own schema is what narrows it,
   * and a bad value is rejected here with the field named rather than rendered
   * into a link as the string "undefined".
   */
  async sendTemplate(to: string, template: TemplateName, variables: unknown): Promise<void> {
    const definition = EMAIL_TEMPLATES[template]
    const parsed = definition.schema.safeParse(variables)

    if (!parsed.success) {
      /* A `ValidationError` rather than a retry-worthy failure: re-sending the
         same malformed payload cannot succeed, so the worker should fail this
         job outright instead of burning three attempts. */
      throw new ValidationError(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join('.') || 'variables', issue.message]),
        ),
      )
    }

    const data = parsed.data as never

    await this.send({
      to,
      subject: definition.subject(),
      html: await render(definition.render(data)),
      text: definition.text(data),
    })
  }

  async send(email: OutgoingEmail): Promise<void> {
    try {
      const result = await this.resend().emails.send({
        from: getEnv().EMAIL_FROM,
        to: email.to,
        subject: email.subject,
        html: email.html,
        text: email.text,
      })

      /* ⚠️ Resend reports failures in the response body, not by rejecting. Left
         unchecked, every send "succeeds" and the queue drains cleanly while no
         mail is delivered — the exact failure a retry would have fixed. */
      if (result.error !== null) {
        throw new Error(`${result.error.name}: ${result.error.message}`)
      }
    } catch (cause) {
      /* ⚠️ The recipient is never logged. An address is personal data, and this
         line ends up in whatever aggregator collects stdout — Step 3.11 states
         the rule for the request logger, and it does not stop applying because
         this is a worker. The subject is safe: it comes from our own template
         list, not from user input. */
      this.logger.error(
        `Failed to send "${email.subject}"`,
        cause instanceof Error ? cause.stack : String(cause),
      )
      throw new ExternalServiceError('email', cause)
    }
  }

  /**
   * ⚠️ Constructed on first use, not in the constructor. `getEnv()` throws if
   * the environment has not been loaded, and doing that during Nest's DI graph
   * construction turns a missing variable into a container failure with no
   * useful frame — and would make every test that instantiates this class need a
   * full environment.
   */
  private resend(): Resend {
    this.client ??= new Resend(getEnv().RESEND_API_KEY)
    return this.client
  }
}
