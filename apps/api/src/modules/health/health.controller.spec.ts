/**
 * Health controller tests — planner.md Slice 3, Step 3.11 (expanded from 3.2).
 *
 * Two levels:
 *  1. NestJS `Test.createTestingModule` — the toolchain canary. This only works
 *     if `emitDecoratorMetadata` + the swc plugin is active; if DI ever breaks
 *     silently this test surfaces it.
 *  2. Direct constructor tests — faster, simpler, no DI overhead.
 */

import { HttpStatus } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '../../infra/prisma/prisma.service'
import { QueueService } from '../../infra/queue/queue.service'
import { RedisService } from '../../infra/redis/redis.service'

import { HealthController } from './health.controller'
import { HealthService } from './health.service'

import type { DeepReport, ReadinessReport } from './health.service'

vi.mock('../../config/env.config', () => ({
  getEnv: () => ({
    SUPABASE_URL: 'https://test.supabase.co',
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test',
    REDIS_URL: 'redis://localhost:6379',
  }),
}))

/* ── Shared mock providers for the NestJS module ─────────────────────────── */
const mockPrisma = { $queryRaw: vi.fn().mockResolvedValue([]) }
const mockRedis = { ping: vi.fn().mockResolvedValue(true) }
const mockQueue = { depth: vi.fn().mockResolvedValue({ waiting: 0, delayed: 0, failed: 0 }) }

async function createController(): Promise<HealthController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [
      HealthService,
      { provide: PrismaService, useValue: mockPrisma },
      { provide: RedisService, useValue: mockRedis },
      { provide: QueueService, useValue: mockQueue },
    ],
  }).compile()

  return moduleRef.get(HealthController)
}

/* ── Minimal direct-instantiation helpers ────────────────────────────────── */
const okReadiness: ReadinessReport = {
  status: 'ok',
  checks: {
    db: { status: 'ok', latencyMs: 1 },
    redis: { status: 'ok', latencyMs: 1 },
    supabase: { status: 'ok', latencyMs: 1 },
  },
}

const degradedReadiness: ReadinessReport = {
  status: 'degraded',
  checks: {
    db: { status: 'down', latencyMs: 1 },
    redis: { status: 'ok', latencyMs: 1 },
    supabase: { status: 'ok', latencyMs: 1 },
  },
}

const deepReport: DeepReport = {
  ...okReadiness,
  queues: {
    transcript: { waiting: 0, delayed: 0, failed: 0 },
    embedding: { waiting: 2, delayed: 1, failed: 0 },
    analytics: { waiting: 0, delayed: 0, failed: 0 },
    email: { waiting: 0, delayed: 0, failed: 0 },
    report: { waiting: 0, delayed: 0, failed: 0 },
  },
}

function makeController(
  opts: {
    readinessResult?: ReadinessReport
    deepResult?: DeepReport
  } = {},
): HealthController {
  const svc = {
    liveness: vi.fn().mockReturnValue({ status: 'ok', uptimeSeconds: 42 }),
    readiness: vi.fn().mockResolvedValue(opts.readinessResult ?? okReadiness),
    deepCheck: vi.fn().mockResolvedValue(opts.deepResult ?? deepReport),
  }
  return new HealthController(svc as never)
}

function makeRes() {
  return { status: vi.fn().mockReturnThis() }
}

/* ── Tests ────────────────────────────────────────────────────────────────── */
describe('HealthController', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // ── NestJS DI canary ──────────────────────────────────────────────────────
  describe('DI canary — Test.createTestingModule', () => {
    it('resolves its injected service', async () => {
      const controller = await createController()
      expect(controller).toBeInstanceOf(HealthController)
      /* `check()` calls straight through to the service. Had the parameter type
         metadata been lost, `this.health` would be `undefined` and this would
         throw. */
      expect(() => controller.check()).not.toThrow()
    })

    it('reports the process as alive in the success envelope', async () => {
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

  // ── check() ───────────────────────────────────────────────────────────────
  describe('check() — GET /health', () => {
    it('returns liveness status ok', () => {
      expect(makeController().check().data.status).toBe('ok')
    })
  })

  // ── ready() ───────────────────────────────────────────────────────────────
  describe('ready() — GET /health/ready', () => {
    it('returns the readiness report in data', async () => {
      const result = await makeController().ready(makeRes() as never)
      expect(result.data.status).toBe('ok')
    })

    it('does not touch res.status when all checks pass', async () => {
      const res = makeRes()
      await makeController().ready(res as never)
      expect(res.status).not.toHaveBeenCalled()
    })

    it('calls res.status(503) when any dependency is down', async () => {
      const res = makeRes()
      await makeController({ readinessResult: degradedReadiness }).ready(res as never)
      expect(res.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE)
    })

    it('still returns the degraded report body alongside the 503', async () => {
      const result = await makeController({ readinessResult: degradedReadiness }).ready(
        makeRes() as never,
      )
      expect(result.data.status).toBe('degraded')
      expect(result.data.checks.db.status).toBe('down')
    })
  })

  // ── deep() ────────────────────────────────────────────────────────────────
  describe('deep() — GET /health/deep', () => {
    it('returns queue depths in the report', async () => {
      const result = await makeController().deep()
      expect(result.data.queues).toBeDefined()
      expect(result.data.queues.embedding).toEqual({ waiting: 2, delayed: 1, failed: 0 })
    })

    it('includes the readiness checks', async () => {
      const result = await makeController().deep()
      expect(result.data.checks).toHaveProperty('db')
      expect(result.data.checks).toHaveProperty('redis')
      expect(result.data.checks).toHaveProperty('supabase')
    })
  })
})
