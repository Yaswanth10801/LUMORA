import { Controller, Get } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'

import { Public } from '../../common/decorators/public.decorator'

import { type LivenessReport, HealthService } from './health.service'

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /* Excluded from the `api/v1` prefix in `main.ts`: Step 3.11 specifies the
     unversioned path because a load balancer is configured once and must not
     have to follow API versioning. */
  /* ⚠️ `@Public()`, because Step 3.5's auth guard is global. A load balancer has
     no bearer token, and a liveness probe that returns 401 reads as "this
     instance is down" — every instance, permanently. Note the answer is a fixed
     `{ status: 'ok', uptimeSeconds }`: nothing here is worth authenticating for.
     `/health/deep` is admin-only when Step 3.11 builds it. */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness probe — is the process alive' })
  check(): { data: LivenessReport } {
    return { data: this.health.liveness() }
  }
}
