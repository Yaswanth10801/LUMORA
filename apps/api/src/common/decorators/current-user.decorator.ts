import { createParamDecorator, InternalServerErrorException } from '@nestjs/common'

import type { AuthenticatedRequest, AuthenticatedUser } from '../authenticated-request'
import type { ExecutionContext } from '@nestjs/common'

export const CurrentUser = createParamDecorator(
  (field: keyof AuthenticatedUser | undefined, context: ExecutionContext): unknown => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()

    if (request.user === undefined) {
      throw new InternalServerErrorException(
        '@CurrentUser() was used on a route that SupabaseAuthGuard did not protect — remove @Public() or read request.user directly',
      )
    }

    return field === undefined ? request.user : request.user[field]
  },
)
