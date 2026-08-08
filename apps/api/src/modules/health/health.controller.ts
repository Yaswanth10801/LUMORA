import { Controller, Get, HttpStatus, Res } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'

import { Public } from '../../common/decorators/public.decorator'
import { Roles } from '../../common/decorators/roles.decorator'
import { Role } from '../../generated/prisma/enums'

import {
  type DeepReport,
  type LivenessReport,
  type ReadinessReport,
  HealthService,
} from './health.service'

import type { Response } from 'express'

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /* Excluded from the `api/v1` prefix in `main.ts`: Step 3.11 specifies the
     unversioned path because a load balancer is configured once and must not
     have to follow API versioning. */
  /* ⚠️ `@Public()`, because Step 3.5's auth guard is global. A load balancer has
     no bearer token, and a liveness probe that returns 401 reads as "this
     instance is down" — every instance, permanently. */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness probe — is the process alive' })
  check(): { data: LivenessReport } {
    return { data: this.health.liveness() }
  }

  /**
   * Readiness probe — checks DB, Redis, and Supabase.
   *
   * ⚠️ Returns 503 when any dependency is `'down'`. A load balancer that reads
   * 2xx as "send traffic here" would otherwise route to an instance that cannot
   * serve it, turning a partial outage into a total one. Kubernetes
   * `readinessProbe` and AWS ALB both honour 503 as "not ready".
   */
  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe — checks DB, Redis, and Supabase' })
  async ready(@Res({ passthrough: true }) res: Response): Promise<{ data: ReadinessReport }> {
    const report = await this.health.readiness()
    if (report.status === 'degraded') res.status(HttpStatus.SERVICE_UNAVAILABLE)
    return { data: report }
  }

  /**
   * Deep health check — readiness + queue depths.
   *
   * ⚠️ `@Roles(Role.ADMIN)` rather than `@Public()`. Queue depths and
   * dependency latencies are internal operational data; exposing them publicly
   * would let an attacker map the infrastructure before probing it.
   */
  @Roles(Role.ADMIN)
  @Get('deep')
  @ApiOperation({ summary: 'Deep check — readiness + queue depths (admin only)' })
  async deep(): Promise<{ data: DeepReport }> {
    return { data: await this.health.deepCheck() }
  }
}
