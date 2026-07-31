/**
 * Audit trail wiring — planner.md Slice 3, Step 3.12.
 *
 * Exported rather than `@Global()`: writing to the audit trail is a deliberate
 * act, and a module that does it should have to say so. Step 3.12 revisits that
 * if the import list starts appearing in every module anyway.
 */

import { Module } from '@nestjs/common'

import { AuditService } from './audit.service'

@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
