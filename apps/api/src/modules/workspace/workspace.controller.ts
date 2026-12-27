import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'

import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard'

import {
  BookmarksService,
  type CreateBookmarkDto,
  type CreateCollectionDto,
} from './bookmarks/bookmarks.service'
import { CodeRunnerService, type ExecuteCodeDto } from './code-runner.service'
import { HighlightsService, type CreateHighlightDto } from './highlights/highlights.service'
import { NotesService, type CreateNoteDto, type UpdateNoteDto } from './notes/notes.service'
import { SnippetsService, type CreateSnippetDto } from './snippets/snippets.service'

@Controller('workspace')
@UseGuards(SupabaseAuthGuard)
export class WorkspaceController {
  constructor(
    private readonly notesService: NotesService,
    private readonly highlightsService: HighlightsService,
    private readonly bookmarksService: BookmarksService,
    private readonly snippetsService: SnippetsService,
    private readonly codeRunnerService: CodeRunnerService,
  ) {}

  // ─── NOTES ────────────────────────────────────────────────────────
  @Get('notes')
  async listNotes(
    @CurrentUser('id') userId: string,
    @Query('folder') folder?: string,
    @Query('q') query?: string,
  ) {
    return await this.notesService.listNotes(userId, folder, query)
  }

  @Post('notes')
  async createNote(@CurrentUser('id') userId: string, @Body() body: Omit<CreateNoteDto, 'userId'>) {
    return await this.notesService.createNote({ ...body, userId })
  }

  @Put('notes/:id')
  async updateNote(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() body: UpdateNoteDto,
  ) {
    return await this.notesService.updateNote(id, userId, body)
  }

  @Delete('notes/:id')
  async deleteNote(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return await this.notesService.deleteNote(id, userId)
  }

  @Post('notes/ai-action')
  aiNoteAction(@Body() body: { action: 'summarize' | 'cleanup' | 'flashcards'; content: string }) {
    return this.notesService.generateAiAction(body.action, body.content)
  }

  // ─── HIGHLIGHTS ──────────────────────────────────────────────────
  @Get('highlights')
  async listHighlights(
    @CurrentUser('id') userId: string,
    @Query('resourceId') resourceId?: string,
  ) {
    return await this.highlightsService.listHighlights(userId, resourceId)
  }

  @Post('highlights')
  async createHighlight(
    @CurrentUser('id') userId: string,
    @Body() body: Omit<CreateHighlightDto, 'userId'>,
  ) {
    return await this.highlightsService.createHighlight({ ...body, userId })
  }

  @Delete('highlights/:id')
  async deleteHighlight(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return await this.highlightsService.deleteHighlight(id, userId)
  }

  // ─── BOOKMARKS & COLLECTIONS ──────────────────────────────────────
  @Get('bookmarks')
  async listBookmarks(
    @CurrentUser('id') userId: string,
    @Query('collectionId') collectionId?: string,
  ) {
    return await this.bookmarksService.listBookmarks(userId, collectionId)
  }

  @Post('bookmarks')
  async createBookmark(
    @CurrentUser('id') userId: string,
    @Body() body: Omit<CreateBookmarkDto, 'userId'>,
  ) {
    return await this.bookmarksService.createBookmark({ ...body, userId })
  }

  @Delete('bookmarks/:id')
  async deleteBookmark(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return await this.bookmarksService.deleteBookmark(id, userId)
  }

  @Get('collections')
  async listCollections(@CurrentUser('id') userId: string) {
    return await this.bookmarksService.listCollections(userId)
  }

  @Post('collections')
  async createCollection(
    @CurrentUser('id') userId: string,
    @Body() body: Omit<CreateCollectionDto, 'userId'>,
  ) {
    return await this.bookmarksService.createCollection({ ...body, userId })
  }

  // ─── SNIPPETS ─────────────────────────────────────────────────────
  @Get('snippets')
  async listSnippets(@CurrentUser('id') userId: string) {
    return await this.snippetsService.listSnippets(userId)
  }

  @Post('snippets')
  async createSnippet(
    @CurrentUser('id') userId: string,
    @Body() body: Omit<CreateSnippetDto, 'userId'>,
  ) {
    return await this.snippetsService.createSnippet({ ...body, userId })
  }

  @Delete('snippets/:id')
  async deleteSnippet(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return await this.snippetsService.deleteSnippet(id, userId)
  }

  // ─── CODE EXECUTION (PYTHON, JAVA, C++, JS) ───────────────────────
  @Post('run-code')
  async runCode(@Body() body: ExecuteCodeDto) {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException(
        'Server-side code execution is disabled in production for security.',
      )
    }
    return await this.codeRunnerService.executeCode(body)
  }
}
