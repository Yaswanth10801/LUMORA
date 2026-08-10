import { Module } from '@nestjs/common'

import { AiModule } from '../ai/ai.module'

import { ContentController } from './content.controller'
import { ContentService } from './content.service'
import { ContentFetcherService } from './fetcher/content-fetcher.service'
import { ResourceRankingService } from './ranking/resource-ranking.service'
import { TranscriptService } from './transcript/transcript.service'
import { YouTubeService } from './youtube/youtube.service'

@Module({
  imports: [AiModule],
  controllers: [ContentController],
  providers: [
    ContentService,
    YouTubeService,
    TranscriptService,
    ResourceRankingService,
    ContentFetcherService,
  ],
  exports: [
    ContentService,
    YouTubeService,
    TranscriptService,
    ResourceRankingService,
    ContentFetcherService,
  ],
})
export class ContentModule {}
