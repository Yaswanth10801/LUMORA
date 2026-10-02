import { Module } from '@nestjs/common'

import { AiModule } from '../ai/ai.module'
import { AuthModule } from '../auth/auth.module'

import { BookmarksService } from './bookmarks/bookmarks.service'
import { HighlightsService } from './highlights/highlights.service'
import { NotesService } from './notes/notes.service'
import { SnippetsService } from './snippets/snippets.service'
import { WorkspaceController } from './workspace.controller'

@Module({
  imports: [AuthModule, AiModule],
  controllers: [WorkspaceController],
  providers: [NotesService, HighlightsService, BookmarksService, SnippetsService],
  exports: [NotesService, HighlightsService, BookmarksService, SnippetsService],
})
export class WorkspaceModule {}
