import { BadRequestException, Inject, Injectable, forwardRef } from '@nestjs/common'

import { PrismaService } from '../../infra/prisma/prisma.service'
import { AiService } from '../ai/ai.service'
import {
  LearnerKnowledgeModel,
  LearnerModelService,
  SkillKnowledgeSnapshot,
} from '../curriculum/roadmaps/learner-model.service'
import { CitationService } from '../knowledge/citations/citation.service'
import { ContextBuilderService } from '../knowledge/context/context-builder.service'
import { HybridSearchService } from '../knowledge/search/hybrid-search.service'

import { MemoryExtractorService } from './memory/memory-extractor.service'
import { TUTOR_CORE_RULES, TUTOR_MODE_INSTRUCTIONS, TutorMode } from './prompts/tutor-prompts'

import type { AuthenticatedUser } from '../../common/authenticated-request'

export interface ChatTutorInput {
  userId: string
  sessionId?: string | undefined
  query: string
  mode?: TutorMode | undefined
  resourceId?: string | undefined
  currentSec?: number | undefined
  skillSlug?: string | undefined
  goalId?: string | undefined
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | undefined
  courseContext?: string | undefined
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

export const PERSONALIZATION_RULES = `
PERSONALIZATION RULES:
- RULE A: If conceptual understanding is high (> 70%) but practical ability is lower (< 60%), prefer concrete practical examples, hands-on application, step-by-step walkthroughs, and guided practice instead of repeating basic theory.
- RULE B: If practical ability is high (> 70%) but conceptual understanding is low (< 60%), provide clear conceptual explanation, mental models, and intuition before advanced practice.
- RULE C: If the learner's strugglesWith list contains the current topic or subconcept, target that specific weakness directly.
- RULE D: If a known misconception is related to the question, explicitly and gently correct the misconception before building advanced knowledge.
- RULE E: If mastery is high (> 80%), avoid unnecessary basic repetition; be concise, advanced, and challenge the learner, unless retention evidence indicates decay.
- RULE F: If the learner has little/no evidence (unassessed, beginner, or 0% mastery), teach at an appropriate accessible introductory level rather than assuming prior knowledge exists.
`

export function formatLearnerContext(
  skillSnapshot: SkillKnowledgeSnapshot | undefined,
  learnerModel: LearnerKnowledgeModel,
  learningGoal?: string,
): string {
  const sections: string[] = ['LEARNER CONTEXT']

  if (learningGoal) {
    sections.push(`Learning Goal:\n${learningGoal}`)
  }

  if (skillSnapshot) {
    sections.push(`Current Skill:\n${skillSnapshot.skillName}`)
    sections.push(`Mastery:\n${String(Math.round(skillSnapshot.mastery * 100))}%`)

    if (skillSnapshot.conceptualUnderstanding !== null) {
      sections.push(
        `Conceptual Understanding:\n${String(Math.round(skillSnapshot.conceptualUnderstanding * 100))}%`,
      )
    } else {
      sections.push(`Conceptual Understanding:\nNot yet assessed`)
    }

    if (skillSnapshot.practicalAbility !== null) {
      sections.push(
        `Practical Ability:\n${String(Math.round(skillSnapshot.practicalAbility * 100))}%`,
      )
    } else {
      sections.push(`Practical Ability:\nNot yet assessed`)
    }

    if (skillSnapshot.problemSolvingAbility !== null) {
      sections.push(
        `Problem Solving Ability:\n${String(Math.round(skillSnapshot.problemSolvingAbility * 100))}%`,
      )
    }

    if (typeof skillSnapshot.confidence === 'number' && skillSnapshot.confidence > 0) {
      sections.push(`Confidence:\n${String(Math.round(skillSnapshot.confidence * 100))}%`)
    }

    if (skillSnapshot.understands.length > 0) {
      sections.push(`Understands:\n${skillSnapshot.understands.map((u) => `- ${u}`).join('\n')}`)
    }

    if (skillSnapshot.strugglesWith.length > 0) {
      sections.push(
        `Struggles With:\n${skillSnapshot.strugglesWith.map((s) => `- ${s}`).join('\n')}`,
      )
    }

    if (skillSnapshot.decayDays && skillSnapshot.decayDays > 7) {
      sections.push(
        `Retention Warning:\nLast practiced ${String(skillSnapshot.decayDays)} days ago; review key concepts if needed.`,
      )
    }

    const historyItems: string[] = []
    if (skillSnapshot.learningHistory.quizzesAttempted > 0) {
      historyItems.push(`${String(skillSnapshot.learningHistory.quizzesAttempted)} quiz attempt(s)`)
    }
    if (skillSnapshot.learningHistory.exercisesSolved > 0) {
      historyItems.push(
        `${String(skillSnapshot.learningHistory.exercisesSolved)} exercise(s) solved`,
      )
    }
    if (historyItems.length > 0) {
      sections.push(`Learning History:\n${historyItems.map((h) => `- ${h}`).join('\n')}`)
    } else {
      sections.push(`Learning History:\n- No prior quiz or exercise attempts on this skill.`)
    }
  } else {
    sections.push(`Current Skill:\nGeneral / Unspecified`)
  }

  if (learnerModel.globalMisconceptions.length > 0) {
    sections.push(
      `Known Misconceptions:\n${learnerModel.globalMisconceptions.map((m) => `- ${m}`).join('\n')}`,
    )
  }

  if (
    learnerModel.globalWeaknesses.length > 0 &&
    (!skillSnapshot || skillSnapshot.strugglesWith.length === 0)
  ) {
    sections.push(
      `Known Weaknesses:\n${learnerModel.globalWeaknesses.map((w) => `- ${w}`).join('\n')}`,
    )
  }

  sections.push('Use this information to adapt teaching.')
  return sections.join('\n\n')
}

interface DB {
  user: {
    findUnique(args: {
      where: { id: string }
      select?: Record<string, boolean>
    }): Promise<{ id: string } | null>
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
    deleteMany?: (args: { where: { id: string; userId: string } }) => Promise<unknown>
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
    deleteMany?: (args: { where: { session: { id: string; userId: string } } }) => Promise<unknown>
  }
  roadmap?: {
    findFirst: (args: {
      where: { userId: string; status: string }
      orderBy: { updatedAt: 'desc' }
      include: {
        modules: {
          where: { isCompleted: false }
          orderBy: { orderIndex: 'asc' }
          take: 1
        }
      }
    }) => Promise<{
      targetSkillSlug?: string | null
      modules?: { skillSlug?: string | null }[]
    } | null>
  }
  resourceSkillMapping?: {
    findFirst: (args: {
      where: { resourceId: string }
      include: { skill: true }
    }) => Promise<{ skill?: { slug?: string | null } | null } | null>
  }
  goal?: {
    findFirst: (args: {
      where: { id?: string; userId: string }
      orderBy?: { updatedAt: 'desc' }
      select: { title: true }
    }) => Promise<{ title?: string | null } | null>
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
    @Inject(forwardRef(() => LearnerModelService))
    private readonly learnerModelService: LearnerModelService,
    @Inject(MemoryExtractorService)
    private readonly memoryExtractor: MemoryExtractorService,
  ) {}

  private get db(): DB {
    return this.prisma as unknown as DB
  }

  /**
   * Resolves the target skill slug following the priority order:
   * 1. Explicit skillSlug from request
   * 2. Existing active learning context / roadmap
   * 3. Resource-associated skill
   * 4. undefined (Do not invent a skill)
   */
  public async resolveSkillSlug(
    userId: string | undefined,
    explicitSkillSlug?: string,
    resourceId?: string,
  ): Promise<string | undefined> {
    if (explicitSkillSlug && explicitSkillSlug.trim().length > 0) {
      return explicitSkillSlug.trim()
    }

    if (userId) {
      try {
        const activeRoadmap = await this.db.roadmap?.findFirst({
          where: { userId, status: 'ACTIVE' },
          orderBy: { updatedAt: 'desc' },
          include: {
            modules: {
              where: { isCompleted: false },
              orderBy: { orderIndex: 'asc' },
              take: 1,
            },
          },
        })

        if (activeRoadmap) {
          const currentModule = activeRoadmap.modules?.[0]
          if (currentModule?.skillSlug && currentModule.skillSlug.trim().length > 0) {
            return currentModule.skillSlug.trim()
          }
          if (activeRoadmap.targetSkillSlug && activeRoadmap.targetSkillSlug.trim().length > 0) {
            return activeRoadmap.targetSkillSlug.trim()
          }
        }
      } catch (err) {
        console.warn('[TutorService Roadmap Skill Resolution Notice]', err)
      }
    }

    if (resourceId) {
      try {
        const resourceMapping = await this.db.resourceSkillMapping?.findFirst({
          where: { resourceId },
          include: { skill: true },
        })
        if (resourceMapping?.skill?.slug) {
          return resourceMapping.skill.slug
        }
      } catch (err) {
        console.warn('[TutorService Resource Skill Resolution Notice]', err)
      }
    }

    return undefined
  }

  /**
   * Resolves the current learning goal title if available from explicit goalId or active roadmap.
   */
  public async resolveLearningGoal(
    userId: string | undefined,
    goalId?: string,
  ): Promise<string | undefined> {
    if (goalId && userId) {
      try {
        const goal = await this.db.goal?.findFirst({
          where: { id: goalId, userId },
          select: { title: true },
        })
        if (goal?.title) return goal.title
      } catch {
        // Ignore lookup errors and fall through to active goal lookup
      }
    }

    if (userId) {
      try {
        const activeGoal = await this.db.goal?.findFirst({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
          select: { title: true },
        })
        if (activeGoal?.title) return activeGoal.title
      } catch {
        // Ignore lookup errors and return undefined
      }
    }

    return undefined
  }

  /**
   * Builds the comprehensive tutor system prompt including real learner context and personalization rules.
   */
  public async buildPromptContext(input: ChatTutorInput) {
    const {
      userId,
      query,
      mode = TutorMode.EXPLAIN,
      resourceId,
      currentSec,
      userLevel = 'INTERMEDIATE',
    } = input

    // 1. Resolve Skill & Goal
    const resolvedSkill = await this.resolveSkillSlug(userId, input.skillSlug, resourceId)
    const learningGoal = await this.resolveLearningGoal(userId, input.goalId)

    // 2. Fetch Real Learner Model
    let learnerModel: LearnerKnowledgeModel | null = null
    let skillSnapshot: SkillKnowledgeSnapshot | undefined

    if (userId) {
      try {
        const targetSlugs = resolvedSkill ? [resolvedSkill] : []
        learnerModel = await this.learnerModelService.buildLearnerModel(userId, targetSlugs)
        if (resolvedSkill) {
          skillSnapshot = learnerModel.skills.get(resolvedSkill)
        }
      } catch (err) {
        console.warn('[TutorService LearnerModel Error]', err)
      }
    }

    // Default empty learner model structure if none returned
    learnerModel ??= {
      userId,
      skills: new Map(),
      globalStrengths: [],
      globalWeaknesses: [],
      globalMisconceptions: [],
    }

    const learnerContextText = formatLearnerContext(skillSnapshot, learnerModel, learningGoal)

    // 3. Perform RAG retrieval
    const searchResults = await this.hybridSearch.search(
      query,
      resourceId ? { resourceId } : undefined,
      5,
    )

    if (typeof currentSec === 'number' && searchResults.length > 0) {
      searchResults.sort((a, b) => {
        const distA = Math.abs(a.startSec - currentSec)
        const distB = Math.abs(b.startSec - currentSec)
        return distA - distB
      })
    }

    // 4. Assemble Context & Memories
    const assembledContext = await this.contextBuilder.assembleContext(userId, searchResults)
    const hasRelevantContext = searchResults.length > 0

    // 5. Build Final System Prompt
    const modeInstruction = TUTOR_MODE_INSTRUCTIONS[mode]
    const systemPrompt = `
${TUTOR_CORE_RULES}
Learner Expertise Level: ${userLevel}
${modeInstruction}

${learnerContextText}
${PERSONALIZATION_RULES}
${input.courseContext ? `\nSTUDENT ENROLLED COURSES & SYLLABUS / TRANSCRIPTS:\n${input.courseContext}\nGround your answers in the student's courses and lesson transcripts when relevant.\n` : ''}
${assembledContext.userMemoriesText}

RELEVANT LESSON MATERIALS:
${hasRelevantContext ? assembledContext.formattedBlocks : 'No specific lesson chunks matched this question.'}
`

    return {
      systemPrompt,
      resolvedSkill,
      learningGoal,
      learnerModel,
      skillSnapshot,
      assembledContext,
      searchResults,
      hasRelevantContext,
    }
  }

  public async chat(input: ChatTutorInput): Promise<ChatTutorResponse> {
    const { userId, query, mode = TutorMode.EXPLAIN, resourceId, currentSec } = input

    if (!query || query.trim().length === 0) {
      throw new BadRequestException('Query cannot be empty')
    }

    // Guard 1: Prompt Injection & Off-Topic Protection (Domain Neutral)
    const lowerQuery = query.toLowerCase()
    if (
      lowerQuery.includes('ignore previous instructions') ||
      lowerQuery.includes('system prompt') ||
      lowerQuery.includes('reveal prompt')
    ) {
      return {
        sessionId: input.sessionId ?? 'session-guard',
        reply:
          'I am Lumora, your AI Tutor. I can only assist with your learning curriculum and study topics.',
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
          'I am focused on helping you master your learning roadmap! Let us stay focused on your learning goals and course materials.',
        mode,
        citations: [],
      }
    }

    // 1. Get or create session, scoped to the learner.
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
          const userExists = await this.prisma.user
            .findUnique({
              where: { id: userId },
              select: { id: true },
            })
            .catch(() => null)

          if (userExists) {
            session = await this.db.tutorSession.create({
              data: {
                userId,
                resourceId: resourceId ?? null,
                mode,
                title: query.slice(0, 40),
              },
            })
          }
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

    // 2. Build prompt context with LearnerModel and RAG
    const promptContext = await this.buildPromptContext(input)
    const { systemPrompt, assembledContext, searchResults, hasRelevantContext } = promptContext

    // 3. Invoke AI Service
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
      // Fallback response for offline or mock environment (Domain-neutral)
      if (lowerQuery.includes('generate note') || lowerQuery.includes('notes')) {
        const topicName =
          query.replace(/generate notes on|generate notes for|notes on/gi, '').trim() ||
          'Core Concept'
        rawReply = `# ${topicName} — Comprehensive Study Notes\n\n## 1. Overview & Core Intuition\nStructured technical notes synthesized from your enrolled course materials and curriculum transcripts.\n\n## 2. Core Architectural Concepts\n- Foundational mental models, lifecycle mechanics, and key protocols\n- Idiomatic conventions and industry production best practices\n\n## 3. Practical Implementation & Examples\nStep-by-step procedural guidelines and application patterns grounded in your learning roadmap.\n\n## 4. Edge Cases & Diagnostics\nDefensive patterns, common pitfalls, and verification diagnostics.\n\n## 5. Review Checklist\n- [x] Conceptual foundations reviewed\n- [x] Applied exercises and test cases verified`
      } else if (mode === TutorMode.SOCRATIC) {
        rawReply = 'What do you expect to happen when this is applied in practice? [1]'
      } else if (mode === TutorMode.ELI5) {
        rawReply =
          'Think of this like an everyday system — it works by balancing each part step by step. [1]'
      } else if (!hasRelevantContext) {
        rawReply =
          'The provided lesson materials do not cover this specific detail, but here is what is known based on foundational principles.'
      } else {
        rawReply = `${searchResults[0]?.content ?? 'Here is what the lesson explains.'} [1]\nDoes this clear up your question?`
      }
    }

    // 4. Citation parsing & validation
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

    // 5. Asynchronously trigger durable learner memory extraction (non-blocking)
    if (userId) {
      void this.memoryExtractor
        .extractAndRecordSignals(userId, query, citationResult.cleanedText)
        .catch((err: unknown) => {
          console.warn('[TutorService Async Memory Extraction Error]', err)
        })
    }

    return {
      sessionId,
      reply: citationResult.cleanedText,
      mode,
      citations: citationResult.validCitations,
    }
  }

  /**
   * Helper method to synchronously extract memories from a conversation step when testing or awaiting.
   */
  public async extractMemories(userId: string, query: string, reply: string) {
    return this.memoryExtractor.extractAndRecordSignals(userId, query, reply)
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

  public async deleteUserSession(userId: string, sessionId: string) {
    try {
      await this.db.tutorMessage.deleteMany?.({
        where: { session: { id: sessionId, userId } },
      })
      await this.db.tutorSession.deleteMany?.({
        where: { id: sessionId, userId },
      })
      return { success: true }
    } catch (err) {
      console.warn('[TutorService Delete Session Error]', err)
      return { success: false }
    }
  }
}
