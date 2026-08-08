/**
 * Tests for AuditService — planner.md Slice 3, Step 3.12.
 *
 * The two contract guarantees are: (1) audit writes never throw, and (2) the
 * service correctly extracts IP and user-agent from requests. Every caller
 * depends on (1) — an action must succeed even if the audit row fails.
 */

import { Logger } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuditService } from './audit.service'

import type { AuthenticatedRequest } from '../../common/authenticated-request'
import type { PrismaService } from '../../infra/prisma/prisma.service'

/* ── Doubles ──────────────────────────────────────────────────────────────── */

function makePrisma(opts: { fail?: boolean } = {}): PrismaService {
  return {
    auditLog: {
      create: opts.fail
        ? vi.fn().mockRejectedValue(new Error('connection timeout'))
        : vi.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  } as unknown as PrismaService
}

function makeRequest(overrides: Partial<AuthenticatedRequest> = {}): AuthenticatedRequest {
  return {
    ip: '203.0.113.42',
    get: vi.fn((header: string) =>
      header === 'user-agent' ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' : undefined,
    ),
    ...overrides,
  } as unknown as AuthenticatedRequest
}

/* ── Tests ────────────────────────────────────────────────────────────────── */

describe('AuditService', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
  })

  describe('actorFrom()', () => {
    it('extracts IP address from request.ip', () => {
      const svc = new AuditService(makePrisma())
      const req = makeRequest({ ip: '192.0.2.100' })

      const actor = svc.actorFrom(req)

      expect(actor.ipAddress).toBe('192.0.2.100')
    })

    it('extracts user-agent from the header', () => {
      const svc = new AuditService(makePrisma())
      const req = makeRequest()

      const actor = svc.actorFrom(req)

      expect(actor.userAgent).toBe('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')
    })

    it('returns null for ipAddress when request.ip is undefined', () => {
      const svc = new AuditService(makePrisma())
      const req = makeRequest({ ip: undefined })

      const actor = svc.actorFrom(req)

      expect(actor.ipAddress).toBeNull()
    })

    it('returns null for userAgent when the header is absent', () => {
      const svc = new AuditService(makePrisma())
      const req = makeRequest({
        get: vi.fn(() => undefined),
      } as unknown as AuthenticatedRequest)

      const actor = svc.actorFrom(req)

      expect(actor.userAgent).toBeNull()
    })

    it('returns null for userAgent when the header is an empty string', () => {
      const svc = new AuditService(makePrisma())
      const req = makeRequest({
        get: vi.fn(() => ''),
      } as unknown as AuthenticatedRequest)

      const actor = svc.actorFrom(req)

      expect(actor.userAgent).toBeNull()
    })

    it('truncates user-agent to 512 characters', () => {
      const svc = new AuditService(makePrisma())
      const longUA = 'A'.repeat(1000)
      const req = makeRequest({
        get: vi.fn(() => longUA),
      } as unknown as AuthenticatedRequest)

      const actor = svc.actorFrom(req)

      expect(actor.userAgent).toHaveLength(512)
      expect(actor.userAgent).toBe('A'.repeat(512))
    })
  })

  describe('record()', () => {
    it('writes a row with all provided fields', async () => {
      const prisma = makePrisma()
      const svc = new AuditService(prisma)

      await svc.record({
        userId: 'user-123',
        action: 'LOGIN',
        actor: { ipAddress: '192.0.2.1', userAgent: 'test-agent' },
        targetType: 'User',
        targetId: 'user-456',
        metadata: { reason: 'test' },
      })

      // eslint-disable-next-line @typescript-eslint/unbound-method
      const createFn = prisma.auditLog.create as ReturnType<typeof vi.fn>
      expect(createFn).toHaveBeenCalledWith({
        data: {
          userId: 'user-123',
          action: 'LOGIN',
          ipAddress: '192.0.2.1',
          userAgent: 'test-agent',
          targetType: 'User',
          targetId: 'user-456',
          metadata: { reason: 'test' },
        },
      })
    })

    it('omits optional fields when undefined', async () => {
      const prisma = makePrisma()
      const svc = new AuditService(prisma)

      await svc.record({
        userId: 'user-123',
        action: 'LOGOUT',
        actor: { ipAddress: null, userAgent: null },
      })

      // eslint-disable-next-line @typescript-eslint/unbound-method
      const createFn = prisma.auditLog.create as ReturnType<typeof vi.fn>
      expect(createFn).toHaveBeenCalledWith({
        data: {
          userId: 'user-123',
          action: 'LOGOUT',
          ipAddress: null,
          userAgent: null,
        },
      })
    })

    it('accepts null userId for actions against deleted accounts', async () => {
      const prisma = makePrisma()
      const svc = new AuditService(prisma)

      await svc.record({
        userId: null,
        action: 'ADMIN_ACTION',
        actor: { ipAddress: '203.0.113.1', userAgent: 'admin-tool' },
      })

      // eslint-disable-next-line @typescript-eslint/unbound-method
      const createFn = prisma.auditLog.create as ReturnType<typeof vi.fn>
      expect(createFn).toHaveBeenCalledWith({
        data: {
          userId: null,
          action: 'ADMIN_ACTION',
          ipAddress: '203.0.113.1',
          userAgent: 'admin-tool',
        },
      })
    })

    it('resolves successfully even when Prisma throws', async () => {
      const svc = new AuditService(makePrisma({ fail: true }))

      await expect(
        svc.record({
          userId: 'user-123',
          action: 'LOGIN',
          actor: { ipAddress: '192.0.2.1', userAgent: null },
        }),
      ).resolves.toBeUndefined()
    })

    it('logs an error when Prisma throws', async () => {
      const svc = new AuditService(makePrisma({ fail: true }))

      await svc.record({
        userId: 'user-123',
        action: 'LOGOUT',
        actor: { ipAddress: '192.0.2.1', userAgent: null },
      })

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to write an audit row for LOGOUT'),
        expect.stringContaining('connection timeout'),
      )
    })

    it('logs the userId in the error message when present', async () => {
      const svc = new AuditService(makePrisma({ fail: true }))

      await svc.record({
        userId: 'user-789',
        action: 'EMAIL_CHANGE',
        actor: { ipAddress: null, userAgent: null },
      })

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('user user-789'),
        expect.anything(),
      )
    })

    it('logs "unknown" when userId is null and Prisma throws', async () => {
      const svc = new AuditService(makePrisma({ fail: true }))

      await svc.record({
        userId: null,
        action: 'ADMIN_ACTION',
        actor: { ipAddress: null, userAgent: null },
      })

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('user unknown'),
        expect.anything(),
      )
    })

    it('includes the action name in the error log', async () => {
      const svc = new AuditService(makePrisma({ fail: true }))

      await svc.record({
        userId: 'user-123',
        action: 'ACCOUNT_DELETION',
        actor: { ipAddress: null, userAgent: null },
      })

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('ACCOUNT_DELETION'),
        expect.anything(),
      )
    })
  })
})
