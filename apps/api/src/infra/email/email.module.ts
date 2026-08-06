/**
 * Email wiring — planner.md Slice 3, Step 3.8.
 *
 * ⚠️ Not `@Global`, unlike Redis and the queue. Sending mail is an outbound
 * action with a cost and a deliverability reputation attached, and "which
 * modules can send email?" should stay a question you can answer by grepping
 * `imports`. The same reasoning as `StorageModule` and `SupabaseModule`.
 *
 * ⚠️ Most callers should not import this at all — they should enqueue on
 * `QUEUE.EMAIL` and let the worker send. Importing this module puts a
 * third-party HTTP call on a request path.
 */

import { Module } from '@nestjs/common'

import { EMAIL_SENDER } from './email.sender'
import { EmailService } from './email.service'

@Module({
  providers: [EmailService, { provide: EMAIL_SENDER, useExisting: EmailService }],
  exports: [EmailService, EMAIL_SENDER],
})
export class EmailModule {}
