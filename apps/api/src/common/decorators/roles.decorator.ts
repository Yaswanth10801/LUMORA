/**
 * `@Roles(...)` — planner.md Slice 3, Step 3.5.
 *
 * Names the roles allowed to reach a handler. `RolesGuard` reads it; a route
 * without it is open to every *authenticated* user, which is the common case.
 *
 * The values are the `Role` enum from `schema.prisma`, so a typo is a compile
 * error rather than a permission check that silently never matches.
 */

import { SetMetadata, type CustomDecorator } from '@nestjs/common'

import type { Role } from '../../generated/prisma/enums'

export const ROLES_KEY = 'lumora:roles'

export const Roles = (...roles: readonly Role[]): CustomDecorator => SetMetadata(ROLES_KEY, roles)
