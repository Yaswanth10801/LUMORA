/**
 * The audit trail — planner.md Slice 3, Step 3.12, first written to by Step 3.5.
 *
 * "Every security-relevant action writes an `AuditLog` row … Immutable — insert
 * only." This service is the only writer, and it exposes no update or delete, so
 * "immutable" is a property of the code rather than a promise in a document.
 *
 * ⚠️ A failed audit write must never fail the action it was recording. Losing
 * one log line is bad; refusing to let someone delete their account because the
 * logging table was busy is worse. Every failure here is logged loudly and
 * swallowed — see `record()`.
 *
 * ⚠️ Incomplete on purpose. Step 3.12 adds the remaining actions
 * (`PASSWORD_CHANGE`, `ROLE_CHANGE`, `ADMIN_ACTION`, `DATA_EXPORT`) as the
 * features that perform them arrive, plus retention and admin querying.
 */

import { Injectable, Logger } from '@nestjs/common'

import { PrismaService } from '../../infra/prisma/prisma.service'

import type { AuthenticatedRequest } from '../../common/authenticated-request'
import type { Prisma } from '../../generated/prisma/client'
import type { AuditAction } from '../../generated/prisma/enums'

/** `user_agent` strings are unbounded; a malicious one is megabytes. */
const MAX_USER_AGENT_CHARS = 512

/** Who performed the action, as far as the HTTP layer can tell. */
export interface AuditActor {
  ipAddress: string | null
  userAgent: string | null
}

export interface AuditEntry {
  /** `null` for an action taken against an account that no longer resolves. */
  userId: string | null
  action: AuditAction
  actor: AuditActor
  /** e.g. `'User'`. Present when the action targets something other than self. */
  targetType?: string
  targetId?: string
  metadata?: Prisma.InputJsonValue
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name)

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Pulls the actor out of a request. Kept here so every caller records the
   * same two fields the same way rather than each reaching into Express.
   *
   * ⚠️ `request.ip` is only the caller's real address once Express is told
   * which proxies to trust. Behind Fly/Vercel/Cloudflare without that setting
   * it is the proxy's address, and — worse — `X-Forwarded-For` is attacker
   * controlled, so trusting it blindly lets anyone forge an audit row's IP.
   * Configuring `trust proxy` for the real deployment is Step 3.11's job; until
   * then this is honest about localhost and wrong about nothing else.
   */
  actorFrom(request: AuthenticatedRequest): AuditActor {
    const userAgent = request.get('user-agent')

    return {
      ipAddress: request.ip ?? null,
      userAgent:
        userAgent === undefined || userAgent === ''
          ? null
          : userAgent.slice(0, MAX_USER_AGENT_CHARS),
    }
  }

  /** Writes one row. Never throws — see the file header. */
  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          ipAddress: entry.actor.ipAddress,
          userAgent: entry.actor.userAgent,
          ...(entry.targetType === undefined ? {} : { targetType: entry.targetType }),
          ...(entry.targetId === undefined ? {} : { targetId: entry.targetId }),
          ...(entry.metadata === undefined ? {} : { metadata: entry.metadata }),
        },
      })
    } catch (cause) {
      this.logger.error(
        `Failed to write an audit row for ${entry.action} (user ${entry.userId ?? 'unknown'}) — the action itself succeeded`,
        cause instanceof Error ? cause.stack : String(cause),
      )
    }
  }
}
