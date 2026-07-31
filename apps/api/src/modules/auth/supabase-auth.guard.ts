/**
 * The wristband check — planner.md Slice 3, Step 3.5.
 *
 * Registered globally in `AuthModule` via `APP_GUARD`, so it runs before every
 * handler in the application. A route is protected unless it carries `@Public()`.
 *
 * ⚠️ Global-by-default is the security property this whole step is built around.
 * Every endpoint written from Slice 4 onward is protected the moment it exists,
 * without its author having to remember anything.
 */

import { Injectable, Logger } from '@nestjs/common'
import { Reflector } from '@nestjs/core'

import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator'
import { UnauthenticatedException } from '../../common/errors/unauthenticated.exception'
import { AuditService } from '../audit/audit.service'

import { AuthService } from './auth.service'
import { InvalidTokenError, SupabaseTokenService } from './supabase-token.service'

import type { AuthenticatedRequest } from '../../common/authenticated-request'
import type { CanActivate, ExecutionContext } from '@nestjs/common'

const BEARER_PREFIX = 'Bearer '

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private readonly logger = new Logger(SupabaseAuthGuard.name)

  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: SupabaseTokenService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    /* Handler first, then controller: a `@Public()` controller can still have
       one protected route, which is the shape most public modules end up in. */
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    /* Queue jobs (Step 3.10) pass through guards too and have no HTTP request
       to authenticate. They run as the system, not as a user. */
    if (context.getType() !== 'http') return true

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = bearerToken(request.get('authorization'))

    /* ⚠️ Deliberately not logged, unlike every other rejection below. "No token
       presented" is what a health probe, a crawler, and a mistyped URL all look
       like; logging each one buries the rejections that mean something and hands
       anyone with a `curl` loop a way to flood the log. `LoggingInterceptor`
       still records the request and its 401. */
    if (token === null) throw new UnauthenticatedException()

    let identity
    try {
      identity = await this.tokens.verify(token)
    } catch (cause) {
      /* ⚠️ The reason goes to the log and the caller gets the generic message.
         `warn`, not `error`: an expired token is the single most common event on
         a healthy system, and paging someone for it would train them to ignore
         the channel. */
      if (cause instanceof InvalidTokenError) {
        this.logger.warn(`Rejected ${request.method} ${request.originalUrl} — ${cause.message}`)
        throw new UnauthenticatedException()
      }
      throw cause
    }

    const result = await this.auth.syncFromToken(identity, this.audit.actorFrom(request))

    if (result.outcome === 'deleted') {
      /* ⚠️ A 401 rather than a 403, and the same message as every other
         rejection. The account is gone; saying "this account was deleted" to
         whoever holds the token tells them the account existed. */
      this.logger.warn(`Rejected a token for deleted account ${identity.id}`)
      throw new UnauthenticatedException()
    }

    request.user = result.user
    /* Kept because `POST /auth/logout` has to hand this exact token back to
       Supabase to revoke the session — the service-role key cannot do it. */
    request.accessToken = token

    return true
  }
}

/**
 * ⚠️ `Bearer ` with the case Express gives us, and nothing else. Accepting
 * `bearer`, or a bare token, or an extra space, is the kind of leniency that
 * makes two implementations disagree about what a request even said.
 */
function bearerToken(header: string | undefined): string | null {
  if (!header?.startsWith(BEARER_PREFIX)) return null

  const token = header.slice(BEARER_PREFIX.length).trim()
  return token === '' ? null : token
}
