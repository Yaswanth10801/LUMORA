import { Module } from '@nestjs/common'

import { AiModule } from '../ai/ai.module'
import { GoalDomainAnalyzerService } from '../curriculum/skills/goal-domain-analyzer.service'

import { ContentController } from './content.controller'
import { ContentService } from './content.service'
import { ContentFetcherService } from './fetcher/content-fetcher.service'
import { AiTranscriptRankerService } from './ranking/ai-transcript-ranker.service'
import { ResourceRankingService } from './ranking/resource-ranking.service'
import { VideoSelectionAnalysisService } from './ranking/video-selection-analysis.service'
import { DynamicQueryPlannerService } from './retrieval/dynamic-query-planner.service'
import { GenericVideoRankerService } from './retrieval/generic-video-ranker.service'
import { GenericVideoRetrievalService } from './retrieval/generic-video-retrieval.service'
import { GoalRetrievalSpecBuilderService } from './retrieval/goal-retrieval-spec-builder.service'
import { TranscriptAnalyzerService } from './retrieval/transcript-analyzer.service'
import { TranscriptCompressorService } from './transcript/transcript-compressor.service'
import { TranscriptService } from './transcript/transcript.service'
import { YouTubeService } from './youtube/youtube.service'

@Module({
  imports: [AiModule],
  controllers: [ContentController],
  providers: [
    ContentService,
    YouTubeService,
    TranscriptService,
    TranscriptCompressorService,
    AiTranscriptRankerService,
    ResourceRankingService,
    VideoSelectionAnalysisService,
    ContentFetcherService,
    GoalDomainAnalyzerService,
    GoalRetrievalSpecBuilderService,
    DynamicQueryPlannerService,
    TranscriptAnalyzerService,
    GenericVideoRankerService,
    GenericVideoRetrievalService,
  ],
  exports: [
    ContentService,
    YouTubeService,
    TranscriptService,
    TranscriptCompressorService,
    AiTranscriptRankerService,
    ResourceRankingService,
    VideoSelectionAnalysisService,
    ContentFetcherService,
    GoalDomainAnalyzerService,
    GoalRetrievalSpecBuilderService,
    DynamicQueryPlannerService,
    TranscriptAnalyzerService,
    GenericVideoRankerService,
    GenericVideoRetrievalService,
  ],
})
export class ContentModule {}
