/**
 * Health checks — planner.md Slice 3, Step 3.11.
 *
 * Only the liveness probe exists at Step 3.2, which is all the scaffold can
 * honestly answer: `/health/ready` needs the database, Redis, and Supabase
 * (Steps 3.4 and 3.8), and `/health/deep` needs queue depth (Step 3.10). A
 * readiness probe that reports "ready" without checking anything is worse than
 * no probe, because a load balancer would believe it.
 */

import { Injectable } from '@nestjs/common'

export interface LivenessReport {
  status: 'ok'
  uptimeSeconds: number
}

@Injectable()
export class HealthService {
  /** Is this process alive. Touches nothing external, so it cannot hang. */
  liveness(): LivenessReport {
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) }
  }
}
