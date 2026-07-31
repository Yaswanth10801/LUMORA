/**
 * Everything `/auth/*` actually does — planner.md Slice 3, Step 3.5.
 *
 * The controller is thin on purpose: it decides status codes and shapes, and
 * this decides what happens. `SupabaseAuthGuard` also lives on the other side of
 * this class, calling `syncFromToken()` on every authenticated request.
 */

import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'

import { PrismaService } from '../../infra/prisma/prisma.service'
import { SupabaseAdminService } from '../../infra/supabase/supabase-admin.service'
import { AuditService } from '../audit/audit.service'

import type {
  MeResponse,
  PublicUser,
  PublicUserSettings,
  UpdateProfileInput,
} from './auth.contract'
import type { SupabaseIdentity } from './supabase-token.service'
import type { AuthenticatedUser } from '../../common/authenticated-request'
import type { UserSettingsModel } from '../../generated/prisma/models'
import type { AuditActor } from '../audit/audit.service'

/**
 * RFC 2606 reserves `.invalid`, so a tombstoned address can never be routed and
 * can never collide with a real one. Deletion needs *some* address because
 * `User.email` is `NOT NULL UNIQUE` — the row has to keep existing (Part 5.4
 * rule 1) and it has to stop identifying a person.
 */
const TOMBSTONE_EMAIL_DOMAIN = 'deleted.lumora.invalid'

/** What the guard hands back once it knows who is calling. */
export type SyncResult =
  | { readonly outcome: 'ok'; readonly user: AuthenticatedUser }
  | { readonly outcome: 'deleted' }

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseAdminService,
    private readonly audit: AuditService,
  ) {}

  /* ── User sync ──────────────────────────────────────────────────────────── */

  /**
   * Returns the local `User` for a verified token, creating it on first sight.
   *
   * ⚠️ This is the "without a webhook" half of Step 3.5. Supabase Auth owns the
   * credentials and our tables own everything else; a row appearing here the
   * first time its owner calls us means the two can never be out of step, and
   * that no webhook delivery failure can leave a signed-in user with no account.
   *
   * ⚠️ Runs on **every** authenticated request, so it is one indexed primary-key
   * read in the common case and writes nothing. Step 3.8's `CacheService` is
   * where that read goes away.
   */
  async syncFromToken(identity: SupabaseIdentity, actor: AuditActor): Promise<SyncResult> {
    const existing = await this.prisma.user.findUnique({ where: { id: identity.id } })

    if (existing !== null) {
      /* Deleted accounts are refused here rather than at the database, because
         the row still exists — that is the point of a soft delete. Acceptance
         test #13: "cannot log back in". */
      if (existing.deletedAt !== null) return { outcome: 'deleted' }

      return { outcome: 'ok', user: await this.reconcileEmail(existing, identity, actor) }
    }

    return { outcome: 'ok', user: await this.createFromToken(identity, actor) }
  }

  private async createFromToken(
    identity: SupabaseIdentity,
    actor: AuditActor,
  ): Promise<AuthenticatedUser> {
    if (identity.email === null) {
      /* Step 3.1 enables email and Google only, both of which always carry an
         address. Reaching here means a provider was enabled that does not (SMS,
         anonymous sign-in), and `User.email` is `NOT NULL`. Better to say so
         than to invent a placeholder address that looks real. */
      throw new ForbiddenException(
        'This account has no email address, which Lumora requires. Sign in with email or Google.',
      )
    }

    try {
      const created = await this.prisma.user.create({
        data: {
          /* ⚠️ The id is the Supabase auth id, not a fresh uuid. Every later
             slice joins on it, and Supabase's own tables use it as `auth.uid()`
             in row-level security policies. */
          id: identity.id,
          email: identity.email,
          name: identity.name,
          avatarUrl: identity.avatarUrl,
          /* Preferences exist from the first request, so nothing downstream has
             to cope with a user who has no settings row. */
          settings: { create: {} },
        },
      })

      await this.audit.record({
        userId: created.id,
        action: 'LOGIN',
        actor,
        metadata: { firstLogin: true },
      })

      this.logger.log(`Created local user ${created.id} on first authenticated request`)
      return created
    } catch (cause) {
      /* Two tabs finishing the login redirect at the same moment both find no
         row and both insert. One wins; the loser reads what the winner wrote,
         which is the correct outcome and not an error worth showing anyone. */
      const raced = await this.prisma.user.findUnique({ where: { id: identity.id } })
      if (raced !== null && raced.deletedAt === null) return raced

      /* Not a race: something else owns this email. The plausible cause is a
         second Supabase identity for an address that already has an account. */
      this.logger.error(
        `Could not create local user ${identity.id}`,
        cause instanceof Error ? cause.stack : String(cause),
      )
      throw new ConflictException('That email address is already registered to another account.')
    }
  }

  /**
   * Supabase owns the email address; we hold a copy so that joins and digests do
   * not need a network call. If the user changes it there, this notices.
   *
   * ⚠️ Only the email. `name` and `avatarUrl` also arrive in the token, but the
   * user can edit both here via `PATCH /auth/me` — re-copying them from the
   * token would silently undo that edit on the user's very next request.
   */
  private async reconcileEmail(
    user: AuthenticatedUser,
    identity: SupabaseIdentity,
    actor: AuditActor,
  ): Promise<AuthenticatedUser> {
    if (identity.email === null || identity.email === user.email) return user

    try {
      const updated = await this.prisma.user.update({
        where: { id: user.id },
        data: { email: identity.email },
      })

      await this.audit.record({ userId: user.id, action: 'EMAIL_CHANGE', actor })
      return updated
    } catch (cause) {
      /* The new address collides with another account. Refusing the request
         would lock the user out of a working session over a stale copy, so the
         old email stays and this is logged for a human. */
      this.logger.error(
        `Could not sync the new email for user ${user.id} — keeping the stored one`,
        cause instanceof Error ? cause.stack : String(cause),
      )
      return user
    }
  }

  /* ── Endpoints ──────────────────────────────────────────────────────────── */

  /** `GET /auth/me` — the user and their settings. */
  async getMe(user: AuthenticatedUser): Promise<MeResponse> {
    return { user: toPublicUser(user), settings: toPublicSettings(await this.settingsFor(user)) }
  }

  /** `PATCH /auth/me` — the three fields `UpdateProfileInput` allows. */
  async updateProfile(user: AuthenticatedUser, input: UpdateProfileInput): Promise<MeResponse> {
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      /* ⚠️ Named fields, never `...input`. A spread here would let any key that
         survives validation reach the database — `role: 'ADMIN'` included. */
      data: {
        name: input.name,
        bio: input.bio === undefined || input.bio === '' ? null : input.bio,
        timezone: input.timezone,
      },
    })

    return { user: toPublicUser(updated), settings: toPublicSettings(await this.settingsFor(user)) }
  }

  /** `POST /auth/logout` — end every session this user has. */
  async logout(user: AuthenticatedUser, accessToken: string, actor: AuditActor): Promise<void> {
    await this.audit.record({ userId: user.id, action: 'LOGOUT', actor })

    try {
      await this.supabase.signOut(accessToken)
    } catch (cause) {
      /* ⚠️ Reported as success. The browser has already dropped its in-memory
         access token and its refresh cookie by the time it sees this response,
         so the session is over from the user's side whatever Supabase says. An
         error here would leave them staring at a "logout failed" toast while
         being, in every visible sense, logged out. */
      this.logger.error(
        `Supabase refused to revoke the refresh token for user ${user.id} — the browser session ended anyway`,
        cause instanceof Error ? cause.stack : String(cause),
      )
    }
  }

  /**
   * `DELETE /auth/me` — soft-delete the account and clear the PII on it.
   *
   * Acceptance test #14: "Row still exists but `deletedAt` is set and PII is
   * cleared". The row survives because the audit trail points at it, and an
   * audit trail whose subjects vanish is not evidence of anything.
   *
   * ⚠️ Not yet done here, and deliberately not faked: cancelling the
   * subscription (Slice 16 — there is no billing system to cancel with) and
   * deleting the avatar from storage (Step 3.8 — there is no storage adapter).
   * Both are recorded in `completion.md`.
   */
  async deleteAccount(user: AuthenticatedUser, actor: AuditActor): Promise<void> {
    /* Written first, while the row still says who this was. Nothing in it is
       PII — it is the fact that a deletion happened, not what was deleted. */
    await this.audit.record({ userId: user.id, action: 'ACCOUNT_DELETION', actor })

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        deletedAt: new Date(),
        /* The address has to stay unique and stop being a person's. Deriving it
           from the id keeps both true without a lookup. */
        email: `deleted+${user.id}@${TOMBSTONE_EMAIL_DOMAIN}`,
        name: null,
        bio: null,
        avatarUrl: null,
      },
    })

    /* Local state is already "deleted", so the guard refuses this user from here
       on regardless of what Supabase does next. Doing it in this order means a
       Supabase outage cannot leave an account that looks alive to us. */
    try {
      await this.supabase.deleteAuthUser(user.id)
    } catch (cause) {
      /* ⚠️ Reported as success, and this one needs following up: the credentials
         still exist at Supabase. They cannot be used against this API — every
         request is refused by the guard — but the identity lingers. Step 3.10's
         retry queue is where this becomes automatic; until then the log line is
         the mechanism. */
      this.logger.error(
        `Account ${user.id} is deleted locally but Supabase still holds the auth identity — delete it manually`,
        cause instanceof Error ? cause.stack : String(cause),
      )
    }

    this.logger.log(`Soft-deleted account ${user.id} and cleared its personal fields`)
  }

  /* ── Internals ──────────────────────────────────────────────────────────── */

  /**
   * Settings are created with the user, so a missing row means someone deleted
   * it by hand. Creating one silently would hide that; a 404 names it.
   */
  private async settingsFor(user: AuthenticatedUser): Promise<UserSettingsModel> {
    const settings = await this.prisma.userSettings.findUnique({ where: { userId: user.id } })

    if (settings === null) {
      throw new NotFoundException('This account has no settings. Please contact support.')
    }

    return settings
  }
}

/* ── Row → wire ─────────────────────────────────────────────────────────────
   ⚠️ The only place a `User` row becomes something a browser sees. Both
   functions list every field explicitly, so a column added to the schema is
   private until someone decides otherwise — the opposite of a spread, where a
   new column is published by default. */

function toPublicUser(user: AuthenticatedUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    role: user.role,
    onboardedAt: user.onboardedAt === null ? null : user.onboardedAt.toISOString(),
    timezone: user.timezone,
    createdAt: user.createdAt.toISOString(),
  }
}

function toPublicSettings(settings: UserSettingsModel): PublicUserSettings {
  return {
    theme: settings.theme,
    density: settings.density,
    reducedMotion: settings.reducedMotion,
    /* Flat columns in the database (Part 5.4 rule 5), nested on the wire because
       that is the shape `@lumora/types` already ships to the browser. */
    notifications: {
      emailDigest: settings.emailDigest,
      studyReminders: settings.studyReminders,
      streakAlerts: settings.streakAlerts,
      productUpdates: settings.productUpdates,
    },
  }
}
