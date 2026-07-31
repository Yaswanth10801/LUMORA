/**
 * Health controller tests — planner.md Slice 3, Step 3.2.
 *
 * These are also the toolchain's canary. `HealthController` takes its service
 * through constructor injection, which only works because `emitDecoratorMetadata`
 * wrote the parameter's *type* into the compiled output. Vitest transforms with
 * esbuild by default, which silently drops that metadata — so if the swc plugin
 * in `vitest.config.ts` ever stops being applied, `.compile()` below fails with
 * "Nest can't resolve dependencies" rather than everything quietly resolving to
 * `undefined` at runtime in production.
 */

import { Test } from '@nestjs/testing'
import { describe, expect, it } from 'vitest'

import { HealthController } from './health.controller'
import { HealthService } from './health.service'

async function createController(): Promise<HealthController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [HealthService],
  }).compile()

  return moduleRef.get(HealthController)
}

describe('HealthController', () => {
  it('resolves its injected service', async () => {
    const controller = await createController()

    expect(controller).toBeInstanceOf(HealthController)
    /* `check()` calls straight through to the service. Had the parameter type
       metadata been lost, `this.health` would be `undefined` and this would
       throw. */
    expect(() => controller.check()).not.toThrow()
  })

  it('reports the process as alive in the Part 4.2 success envelope', async () => {
    const controller = await createController()

    expect(controller.check()).toEqual({
      data: { status: 'ok', uptimeSeconds: expect.any(Number) },
    })
  })

  it('reports a non-negative uptime', async () => {
    const controller = await createController()

    expect(controller.check().data.uptimeSeconds).toBeGreaterThanOrEqual(0)
  })
})
