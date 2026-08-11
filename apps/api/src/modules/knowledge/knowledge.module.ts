import { Module } from '@nestjs/common'

import { AuthModule } from '../auth/auth.module'

import { ChunkingService } from './chunking/chunking.service'
import { CitationService } from './citations/citation.service'
import { ContextBuilderService } from './context/context-builder.service'
import { EmbeddingsService } from './embeddings/embeddings.service'
import { KnowledgeController } from './knowledge.controller'
import { KnowledgeService } from './knowledge.service'
import { HybridSearchService } from './search/hybrid-search.service'

@Module({
  imports: [AuthModule],
  controllers: [KnowledgeController],
  providers: [
    KnowledgeService,
    ChunkingService,
    EmbeddingsService,
    HybridSearchService,
    ContextBuilderService,
    CitationService,
  ],
  exports: [
    KnowledgeService,
    ChunkingService,
    EmbeddingsService,
    HybridSearchService,
    ContextBuilderService,
    CitationService,
  ],
})
export class KnowledgeModule {}
