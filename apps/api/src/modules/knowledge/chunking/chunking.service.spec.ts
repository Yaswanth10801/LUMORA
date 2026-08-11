import { beforeEach, describe, expect, it } from 'vitest'

import { ChunkingService } from './chunking.service'

describe('ChunkingService', () => {
  let service: ChunkingService

  beforeEach(() => {
    service = new ChunkingService()
  })

  it('should generate chunks from transcript segments with startSec and endSec', () => {
    const segments = [
      {
        start: 0,
        end: 10,
        text: 'Hello and welcome to HTTP fundamentals. In this comprehensive lesson, we cover all core principles of web protocols.',
      },
      {
        start: 10,
        end: 25,
        text: 'In this video we cover GET and POST methods in extreme detail including request headers, body payloads, and status codes.',
      },
      {
        start: 25,
        end: 40,
        text: 'GET is idempotent whereas POST creates resources. Idempotency guarantees safety when retrying network requests.',
      },
    ]

    const chunks = service.chunkTranscript({
      resourceId: 'res-1',
      title: 'HTTP Fundamentals',
      segments,
    })

    expect(chunks.length).toBeGreaterThan(0)
    const firstChunk = chunks[0]
    expect(firstChunk).toBeDefined()
    if (firstChunk) {
      expect(firstChunk.startSec).toBe(0)
      expect(firstChunk.endSec).toBe(40)
      expect(firstChunk.content).toContain('From "HTTP Fundamentals"')
      expect(firstChunk.content).toContain('GET is idempotent')
    }
  })

  it('should discard chunks under 50 tokens', () => {
    const segments = [{ start: 0, end: 2, text: 'Hi.' }]

    const chunks = service.chunkTranscript({
      resourceId: 'res-2',
      title: 'Short Intro',
      segments,
    })

    expect(chunks.length).toEqual(0)
  })

  it('should chunk plain text along sentence boundaries', () => {
    const fullText = `PostgreSQL is an advanced relational database. It supports JSONB and vector search. 

Vectors allow similarity search. pgvector is the extension used by Lumora for RAG knowledge retrieval.`

    const chunks = service.chunkText({
      resourceId: 'res-3',
      title: 'PostgreSQL Overview',
      fullText,
    })

    expect(chunks.length).toBeGreaterThan(0)
    const firstChunk = chunks[0]
    expect(firstChunk).toBeDefined()
    if (firstChunk) {
      expect(firstChunk.content).toContain('From "PostgreSQL Overview"')
      expect(firstChunk.content).toContain('Lumora for RAG')
    }
  })
})
