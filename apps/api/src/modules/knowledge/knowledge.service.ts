import { Injectable, NotFoundException } from '@nestjs/common'

import { PrismaService } from '../../infra/prisma/prisma.service'

import { ChunkingService, TranscriptSegment } from './chunking/chunking.service'
import { CitationService } from './citations/citation.service'
import { ContextBuilderService } from './context/context-builder.service'
import { EmbeddingsService } from './embeddings/embeddings.service'
import { HybridSearchService, SearchScope } from './search/hybrid-search.service'

@Injectable()
export class KnowledgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chunkingService: ChunkingService,
    private readonly embeddingsService: EmbeddingsService,
    private readonly hybridSearchService: HybridSearchService,
    private readonly contextBuilderService: ContextBuilderService,
    public readonly citationService: CitationService,
  ) {}

  /**
   * Index a resource transcript into vector chunks.
   */
  public async indexResourceTranscript(
    resourceId: string,
    title: string,
    segments: TranscriptSegment[],
  ) {
    const chunks = this.chunkingService.chunkTranscript({
      resourceId,
      title,
      segments,
    })

    return this.embeddingsService.processResourceEmbeddings(resourceId, chunks)
  }

  /**
   * Hybrid search across knowledge base.
   */
  public async search(query: string, scope?: SearchScope, limit = 5) {
    return this.hybridSearchService.search(query, scope, limit)
  }

  /**
   * Checks resource indexing status.
   */
  public async getIndexingStatus(resourceId: string) {
    const chunkCount = await this.prisma.chunk.count({
      where: { resourceId },
    })

    return {
      resourceId,
      isIndexed: chunkCount > 0,
      chunkCount,
    }
  }

  /**
   * Re-indexes a resource.
   */
  public async reindexResource(resourceId: string, adminOverride = true) {
    const resource = await this.prisma.resource.findUnique({
      where: { id: resourceId },
      include: { transcripts: true },
    })

    if (!resource) {
      throw new NotFoundException(`Resource ${resourceId} not found.`)
    }

    const transcript = resource.transcripts[0]
    if (!transcript?.segments) {
      return { message: 'Resource has no transcript segments to index.' }
    }

    const segments = transcript.segments as unknown as TranscriptSegment[]
    const chunks = this.chunkingService.chunkTranscript({
      resourceId: resource.id,
      title: resource.title,
      segments,
    })

    return this.embeddingsService.processResourceEmbeddings(resource.id, chunks, adminOverride)
  }

  /**
   * Builds context for LLM prompts.
   */
  public async buildContext(userId: string | undefined, query: string, scope?: SearchScope) {
    const searchResults = await this.hybridSearchService.search(query, scope, 5)
    return this.contextBuilderService.assembleContext(userId, searchResults)
  }
}
