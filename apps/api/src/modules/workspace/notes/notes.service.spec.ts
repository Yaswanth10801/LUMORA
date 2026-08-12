import { describe, it, expect, beforeEach, vi } from 'vitest'

import { NotesService } from './notes.service'

import type { PrismaService } from '../../../infra/prisma/prisma.service'

describe('NotesService', () => {
  let service: NotesService
  let noteMock: {
    create: ReturnType<typeof vi.fn>
    updateMany: ReturnType<typeof vi.fn>
    deleteMany: ReturnType<typeof vi.fn>
    findFirst: ReturnType<typeof vi.fn>
    findMany: ReturnType<typeof vi.fn>
  }
  let prismaMock: { note: typeof noteMock }

  beforeEach(() => {
    noteMock = {
      create: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
    }
    prismaMock = { note: noteMock }
    service = new NotesService(prismaMock as unknown as PrismaService)
  })

  it('creates a note with default folder', async () => {
    noteMock.create.mockResolvedValue({ id: 'note-1', title: 'My Note' })
    const res = await service.createNote({
      userId: 'u1',
      title: 'My Note',
      content: 'Some notes text',
    })
    expect(res).toEqual({ id: 'note-1', title: 'My Note' })
    expect(noteMock.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'u1',
        title: 'My Note',
        folder: 'General',
      }),
    })
  })

  it('lists notes filtered by query', async () => {
    noteMock.findMany.mockResolvedValue([{ id: 'n1', title: 'HTTP Methods' }])
    const res = await service.listNotes('u1', undefined, 'HTTP')
    expect(res).toHaveLength(1)
    expect(noteMock.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        userId: 'u1',
        OR: [
          { title: { contains: 'HTTP', mode: 'insensitive' } },
          { content: { contains: 'HTTP', mode: 'insensitive' } },
        ],
      }),
      orderBy: { updatedAt: 'desc' },
    })
  })

  it('generates AI summarize action without overwriting original content', () => {
    const res = service.generateAiAction('summarize', 'Lesson content about HTTP GET and POST')
    expect(res.action).toBe('summarize')
    expect(res.output).toContain('AI Summary')
  })
})
