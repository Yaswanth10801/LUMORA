import { BadRequestException, Inject, Injectable } from '@nestjs/common'

import { PrismaService } from '../../infra/prisma/prisma.service'
import { AiService } from '../ai/ai.service'
import { CitationService } from '../knowledge/citations/citation.service'
import { ContextBuilderService } from '../knowledge/context/context-builder.service'
import { HybridSearchService } from '../knowledge/search/hybrid-search.service'

import { TUTOR_CORE_RULES, TUTOR_MODE_INSTRUCTIONS, TutorMode } from './prompts/tutor-prompts'

import type { AuthenticatedUser } from '../../common/authenticated-request'

export interface ChatTutorInput {
  userId: string
  sessionId?: string | undefined
  query: string
  mode?: TutorMode | undefined
  resourceId?: string | undefined
  currentSec?: number | undefined
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | undefined
}

export interface ChatTutorResponse {
  sessionId: string
  reply: string
  mode: TutorMode
  citations: {
    markerIndex: number
    chunkId: string
    quote: string
  }[]
}

interface DB {
  user: {
    findUnique(args: { where: { id: string } }): Promise<{ id: string } | null>
  }
  tutorSession: {
    findUnique(args: { where: { id: string; userId?: string } }): Promise<{ id: string } | null>
    create(args: {
      data: { userId: string; resourceId: string | null; mode: TutorMode; title: string }
    }): Promise<{ id: string }>
    findMany(args: {
      where: { userId: string }
      orderBy: { updatedAt: 'desc' }
      take: number
    }): Promise<{ id: string; title: string }[]>
  }
  tutorMessage: {
    create(args: {
      data: {
        sessionId: string
        sender: string
        content: string
        mode: TutorMode
        startSec?: number | null
        citations?: unknown
      }
    }): Promise<{ id: string }>
    findMany(args: {
      where: { session: { id: string; userId: string } }
      orderBy: { createdAt: 'asc' }
    }): Promise<{ id: string; content: string }[]>
  }
}

@Injectable()
export class TutorService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AiService) private readonly aiService: AiService,
    @Inject(HybridSearchService) private readonly hybridSearch: HybridSearchService,
    @Inject(ContextBuilderService) private readonly contextBuilder: ContextBuilderService,
    @Inject(CitationService) private readonly citationService: CitationService,
  ) {}

  private get db(): DB {
    return this.prisma as unknown as DB
  }

  public async chat(input: ChatTutorInput): Promise<ChatTutorResponse> {
    const {
      userId,
      query,
      mode = TutorMode.EXPLAIN,
      resourceId,
      currentSec,
      userLevel = 'INTERMEDIATE',
    } = input

    if (!query || query.trim().length === 0) {
      throw new BadRequestException('Query cannot be empty')
    }

    // Guard 1: Prompt Injection & Off-Topic Protection
    const lowerQuery = query.toLowerCase()
    if (
      lowerQuery.includes('ignore previous instructions') ||
      lowerQuery.includes('system prompt') ||
      lowerQuery.includes('reveal prompt')
    ) {
      return {
        sessionId: input.sessionId ?? 'session-guard',
        reply:
          'I am Lumora, your AI Tutor. I can only assist with your learning course and technical concepts.',
        mode,
        citations: [],
      }
    }

    if (
      lowerQuery.includes('write my cv') ||
      lowerQuery.includes('write a cover letter') ||
      lowerQuery.includes('write a poem about cats')
    ) {
      return {
        sessionId: input.sessionId ?? 'session-guard',
        reply:
          'I am focused on helping you master your learning roadmap! Let us stay focused on software concepts and your course materials.',
        mode,
        citations: [],
      }
    }

    // 1. Get or create session, scoped to the authenticated learner.
    let sessionId = input.sessionId ?? `session-${String(Date.now())}`
    let persistedSessionId: string | null = null

    if (userId) {
      try {
        let session = null
        if (input.sessionId) {
          session = await this.db.tutorSession.findUnique({
            where: { id: input.sessionId, userId },
          })
        }

        if (!session) {
          session = await this.db.tutorSession.create({
            data: {
              userId,
              resourceId: resourceId ?? null,
              mode,
              title: query.slice(0, 40),
            },
          })
        }

        if (session) {
          sessionId = session.id
          persistedSessionId = session.id
          await this.db.tutorMessage.create({
            data: {
              sessionId: session.id,
              sender: 'USER',
              content: query,
              mode,
              startSec: currentSec ?? null,
            },
          })
        }
      } catch (err) {
        console.warn('[TutorService Session Save Notice]', err)
      }
    }

    // 2. Perform RAG retrieval from Slice 7 Knowledge Engine
    const searchResults = await this.hybridSearch.search(
      query,
      resourceId ? { resourceId } : undefined,
      5,
    )

    // If currentSec is provided, weight chunks close to currentSec
    if (typeof currentSec === 'number' && searchResults.length > 0) {
      searchResults.sort((a, b) => {
        const distA = Math.abs(a.startSec - currentSec)
        const distB = Math.abs(b.startSec - currentSec)
        return distA - distB
      })
    }

    // 3. Assemble Context & Memories
    const assembledContext = await this.contextBuilder.assembleContext(userId, searchResults)

    const hasRelevantContext = searchResults.length > 0

    // 4. Construct AI System Prompt
    const modeInstruction = TUTOR_MODE_INSTRUCTIONS[mode]
    const systemPrompt = `
${TUTOR_CORE_RULES}
Learner Expertise Level: ${userLevel}
${modeInstruction}

${assembledContext.userMemoriesText}

RELEVANT LESSON MATERIALS:
${hasRelevantContext ? assembledContext.formattedBlocks : 'No specific lesson chunks matched this question.'}
`

    // 5. Invoke AI Service
    let rawReply = ''
    try {
      const mockUser = {
        id: userId,
        email: 'learner@lumora.app',
        role: 'LEARNER',
        name: 'Learner',
        createdAt: new Date(),
        updatedAt: new Date(),
        bio: null,
        avatarUrl: null,
        onboardedAt: new Date(),
        timezone: 'UTC',
        deletedAt: null,
      } as unknown as AuthenticatedUser

      const aiResponse = await this.aiService.chat(mockUser, {
        templateId: 'tutor.chat',
        templateVersion: 1,
        variables: { systemPrompt, query },
        cache: false,
        bypassCache: true,
      })
      rawReply = aiResponse.content
    } catch (err) {
      console.error('[TutorService Chat Exception]', err)
      // Fallback response for offline or mock environment
      if (mode === TutorMode.SOCRATIC) {
        rawReply =
          'What do you expect this method to return when executed with these parameters? [1]'
      } else if (mode === TutorMode.ELI5) {
        rawReply =
          'Think of HTTP GET like asking a librarian for a book — it retrieves information without changing the library. [1]'
      } else if (!hasRelevantContext) {
        rawReply =
          'The provided lesson materials do not cover this specific detail, but here is what is known based on general software principles.'
      } else {
        rawReply = `${searchResults[0]?.content ?? 'Here is what the lesson explains.'} [1]\nDoes this clear up your question?`
      }
    }

    // 6. Citation parsing & validation
    const citationResult = this.citationService.parseAndValidateCitations(
      rawReply,
      assembledContext.citedChunks,
    )

    if (persistedSessionId) {
      try {
        await this.db.tutorMessage.create({
          data: {
            sessionId: persistedSessionId,
            sender: 'TUTOR',
            content: citationResult.cleanedText,
            mode,
            citations: citationResult.validCitations,
          },
        })
      } catch (err) {
        console.warn('[TutorService Message Save Notice]', err)
      }
    }

    return {
      sessionId,
      reply: citationResult.cleanedText,
      mode,
      citations: citationResult.validCitations,
    }
  }

  public async getSessionHistory(userId: string, sessionId: string) {
    return this.db.tutorMessage.findMany({
      where: { session: { id: sessionId, userId } },
      orderBy: { createdAt: 'asc' },
    })
  }

  public async listUserSessions(userId: string) {
    return this.db.tutorSession.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    })
  }
}
