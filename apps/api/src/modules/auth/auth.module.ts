/**
 * Authentication wiring — planner.md Slice 3, Step 3.5.
 *
 * ⚠️ The two `APP_GUARD` providers below are the security posture of the entire
 * application, and their **order is load-bearing**: Nest runs global guards in
 * registration order, so `SupabaseAuthGuard` populates `request.user` before
 * `RolesGuard` reads it. Swapped, every `@Roles()` route would see no user and
 * refuse everyone — which fails closed, but for the wrong reason and at the
 * wrong time.
 *
 * ⚠️ `APP_GUARD` applies to routes in *every* module, not just this one. That is
 * the point: no future controller can accidentally be unprotected, because
 * protection is not something its author has to opt into.
 */

import { Global, Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'

import { SupabaseModule } from '../../infra/supabase/supabase.module'
import { AuditModule } from '../audit/audit.module'

import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { RolesGuard } from './roles.guard'
import { SupabaseAuthGuard } from './supabase-auth.guard'
import { SupabaseTokenService } from './supabase-token.service'

@Global()
@Module({
  imports: [SupabaseModule, AuditModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SupabaseTokenService,
    { provide: APP_GUARD, useClass: SupabaseAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService, SupabaseTokenService, AuditModule, SupabaseModule],
})
export class AuthModule {}
