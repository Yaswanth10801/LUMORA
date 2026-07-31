/**
 * `/api/v1/auth/*` — planner.md Slice 3, Step 3.5.
 *
 * Four endpoints, all of them about the caller's own account. There is no route
 * here that takes a user id: "which user" is decided by the token, never by the
 * URL, so there is nothing to enumerate and no id to tamper with.
 *
 * ⚠️ No `@Public()` anywhere in this file. Every route below requires a valid
 * token, including logout — a logout that anyone can call for anyone else is a
 * denial-of-service button.
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'

import { AccessToken } from '../../common/decorators/access-token.decorator'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { AuditService } from '../audit/audit.service'

import { UpdateProfileDto } from './auth.contract'
import { AuthService } from './auth.service'

import type { MeResponse } from './auth.contract'
import type { AuthenticatedRequest, AuthenticatedUser } from '../../common/authenticated-request'

@ApiTags('auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'The signed-in user and their settings' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<{ data: MeResponse }> {
    return { data: await this.auth.getMe(user) }
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the signed-in user’s profile' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    /* ⚠️ Typed as the DTO *class*, not the inferred input type. The global
       `ZodValidationPipe` finds the schema through the parameter's runtime
       metatype, and a type alias leaves nothing behind at runtime to find. What
       actually arrives is Zod's parsed object; the DTO's `declare`d fields are
       what make that a true description rather than a cast. Step 3.6 replaces
       this whole mechanism. */
    @Body() body: UpdateProfileDto,
  ): Promise<{ data: MeResponse }> {
    return { data: await this.auth.updateProfile(user, body) }
  }

  /**
   * ⚠️ 204, with no body. The response to "end my session" must not contain
   * anything about the session that just ended.
   */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke every refresh token for this user' })
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @AccessToken() token: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.auth.logout(user, token, this.audit.actorFrom(request))
  }

  /**
   * ⚠️ Irreversible, and deliberately not given a confirmation parameter here.
   * The typed-confirmation step (Slice 2 acceptance #13) belongs in the browser,
   * where the user can read what they are agreeing to; a `?confirm=true` on the
   * API would be security theatre — anything calling this endpoint can set it.
   */
  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete the account and clear its personal data' })
  async deleteMe(
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.auth.deleteAccount(user, this.audit.actorFrom(request))
  }
}
