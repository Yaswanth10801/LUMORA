import { describe, expect, it, vi } from 'vitest'

import { VectorStoreService } from './vector-store.service'

import type { PrismaService } from '../../../infra/prisma/prisma.service'

describe('VectorStoreService', () => {
  it('isolates similarity search by tenant and namespace', async () => {
    const prisma = {
      aiVector: {
        findMany: vi.fn().mockResolvedValue([
          { externalId: 'near', embedding: [1, 0], metadata: { title: 'near' } },
          { externalId: 'far', embedding: [0, 1], metadata: null },
        ]),
        upsert: vi.fn(),
      },
    }
    const service = new VectorStoreService(prisma as unknown as PrismaService)

    const results = await service.search({
      tenantId: 'tenant-a',
      namespace: 'notes',
      embedding: [1, 0],
      limit: 1,
    })

    expect(prisma.aiVector.findMany).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-a', namespace: 'notes' },
      take: 500,
    })
    expect(results).toEqual([{ externalId: 'near', score: 1, metadata: { title: 'near' } }])
  })
})
