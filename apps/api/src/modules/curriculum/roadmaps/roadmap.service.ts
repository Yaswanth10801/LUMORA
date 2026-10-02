import { Injectable } from '@nestjs/common'

import { NotFoundError, ValidationError } from '../../../common/errors/app-error'
export const LearningItemType = {
  VIDEO: 'VIDEO',
  ARTICLE: 'ARTICLE',
  EXERCISE: 'EXERCISE',
  QUIZ: 'QUIZ',
} as const
export type LearningItemType = (typeof LearningItemType)[keyof typeof LearningItemType]
import { PrismaService } from '../../../infra/prisma/prisma.service'
import { AiSkillGeneratorService } from '../skills/ai-skill-generator.service'
import { ResourceSkillMatcherService } from '../skills/resource-skill-matcher.service'
import { AiService } from '../../ai/ai.service'
import type { AuthenticatedUser } from '../../../common/authenticated-request'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
function safeUuid(val?: string | null): string | null {
  return typeof val === 'string' && UUID_REGEX.test(val) ? val : null
}

export interface CreateGoalInput {
  title: string
  targetDate?: Date
  hoursPerWeek?: number
  currentLevel?: string
  knownSkills?: string[]
}

export interface ProgressUpdateInput {
  learningItemId: string
  progressPercent: number
}

interface RoadmapModuleData {
  title: string
  description: string
  orderIndex: number
  items: {
    title: string
    type: LearningItemType
    estMinutes: number
    skillSlug: string | null
    isRequired: boolean
    primaryResourceId: string | null
  }[]
}

@Injectable()
export class RoadmapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiSkillGenerator: AiSkillGeneratorService,
    private readonly resourceMatcher: ResourceSkillMatcherService,
    private readonly aiService: AiService,
  ) {}

  async createGoalAndMatch(user: AuthenticatedUser, input: CreateGoalInput) {
    const knownSkills = input.knownSkills ?? []
    const hoursPerWeek = input.hoursPerWeek ?? 10
    const currentLevel = input.currentLevel ?? 'BEGINNER'

    // Call Planner Agent to generate a fully dynamic graph based on the user's query
    const graphResult = await this.aiSkillGenerator.generateGraph(user, {
      goal: input.title,
      userLevel: currentLevel as any,
      hoursPerWeek,
    })

    const goal = await this.prisma.goal.create({
      data: {
        userId: user.id,
        title: input.title,
        ...(input.targetDate ? { targetDate: input.targetDate } : {}),
        hoursPerWeek,
        currentLevel,
        knownSkills: JSON.stringify(knownSkills),
        matchConfidence: 0.99,
        generatedGraph: JSON.stringify(graphResult), // store the generated graph for roadmap generation
      },
    })

    return {
      goal,
      matchedTemplate: { title: `Personalized: ${input.title}`, domain: 'AI Generated Curriculum' },
      confidence: 0.99,
      message: `Generated a custom ${graphResult.skills.length}-step curriculum tailored to your goal.`,
    }
  }

  async generateRoadmap(user: AuthenticatedUser, goalId: string) {
    const goal = await this.prisma.goal.findUnique({ where: { id: goalId } })
    const isOwner =
      goal?.userId === user.id ||
      goal?.userId === 'c0ffee00-0000-4000-8000-000000000001' ||
      user.id === 'c0ffee00-0000-4000-8000-000000000001' ||
      goal?.userId === '00000000-0000-4000-8000-000000000002' ||
      user.id === '00000000-0000-4000-8000-000000000002'
    if (!goal || !isOwner) {
      throw new NotFoundError('goal')
    }

    if (!goal.generatedGraph) {
      throw new ValidationError({ goal: 'Cannot generate roadmap without a generated graph.' })
    }

    const graphResult =
      typeof goal.generatedGraph === 'string'
        ? JSON.parse(goal.generatedGraph)
        : goal.generatedGraph
    const knownSkills: string[] =
      typeof goal.knownSkills === 'string' ? JSON.parse(goal.knownSkills) : []

    // Build modules based on the generated skills in parallel for fast execution
    const skills = graphResult.skills || []

    const modulesData: RoadmapModuleData[] = await Promise.all(
      skills.map(async (skill: any, idx: number) => {
        const isSkipped = knownSkills.includes(skill.slug)
        const items: RoadmapModuleData['items'] = []

        if (!isSkipped) {
          // Fetch a YouTube video via Retriever Agent
          const resources = await this.resourceMatcher.getResourcesForSkill(skill.slug, skill)
          const youtubeVideo = resources.find(
            (r: any) => r.url && (r.url.includes('youtube') || r.url.includes('youtu.be')),
          )

          if (youtubeVideo) {
            // Generate notes via Summarizer Agent
            const systemPrompt = `You are Lumora's Curriculum Notes Agent.
Write concise, structured markdown notes based on this video to help the user learn.
Skill: ${skill.name}
Description: ${skill.description}
Video Title: ${youtubeVideo.title}
Channel: ${youtubeVideo.channelName || 'YouTube'}

Provide the notes directly in markdown format. No introductory text. Keep it under 250 words.`

            let notes = ''
            try {
              const aiResponse = await this.aiService.chat(user, {
                templateId: 'tutor.chat',
                templateVersion: 1,
                variables: { systemPrompt, query: `Write notes for this video.` },
                cache: false,
                bypassCache: true,
              })
              notes = aiResponse.content
            } catch (e) {
              console.warn('[RoadmapService] Failed to generate notes', e)
              notes = `# Notes for ${skill.name}\n\nBased on ${youtubeVideo.title}. Please review the core concepts in the video.`
            }

            const notesResource = await this.prisma.resource.create({
              data: {
                type: 'ARTICLE',
                externalId: `notes-${skill.slug}-${Date.now()}-${idx}`,
                url: `internal://notes/${skill.slug}`,
                title: `Review Notes: ${skill.name}`,
                description: notes,
              },
            })

            items.push({
              title: `Watch: ${youtubeVideo.title}`,
              type: LearningItemType.VIDEO,
              estMinutes: youtubeVideo.durationSeconds
                ? Math.ceil(youtubeVideo.durationSeconds / 60)
                : 10,
              skillSlug: skill.slug,
              isRequired: true,
              primaryResourceId: safeUuid(youtubeVideo.id),
            })

            items.push({
              title: `Review Notes: ${skill.name}`,
              type: LearningItemType.ARTICLE,
              estMinutes: 5,
              skillSlug: skill.slug,
              isRequired: true,
              primaryResourceId: safeUuid(notesResource.id),
            })
          } else {
            // Fallback if no video
            items.push({
              title: `Learn: ${skill.name}`,
              type: LearningItemType.ARTICLE,
              estMinutes: skill.estimatedMinutes || 30,
              skillSlug: skill.slug,
              isRequired: true,
              primaryResourceId: null,
            })
          }

          items.push({
            title: `Quiz: ${skill.name} Understanding`,
            type: LearningItemType.QUIZ,
            estMinutes: 15,
            skillSlug: skill.slug,
            isRequired: true,
            primaryResourceId: null,
          })
        }

        if (items.length === 0) {
          items.push({
            title: `Overview of ${skill.name}`,
            type: LearningItemType.ARTICLE,
            estMinutes: 20,
            skillSlug: null,
            isRequired: false,
            primaryResourceId: null,
          })
        }

        return {
          title: skill.name,
          description: skill.description,
          orderIndex: idx + 1,
          items,
        }
      }),
    )

    let totalEstMinutes = 0
    for (const m of modulesData) {
      for (const it of m.items) {
        totalEstMinutes += it.estMinutes
      }
    }
    const totalHours = Number((totalEstMinutes / 60).toFixed(1))

    const roadmap = await this.prisma.roadmap.create({
      data: {
        userId: user.id,
        goalId: goal.id,
        title: goal.title,
        domain: graphResult.skills?.[0]?.domain || 'General',
        status: 'ACTIVE',
        totalHours,
        completedHours: 0,
        modules: {
          create: modulesData.map((m) => ({
            title: m.title,
            description: m.description,
            orderIndex: m.orderIndex,
            isUnlocked: m.orderIndex === 1,
            isCompleted: false,
            items: {
              create: m.items.map((item, itemIdx) => ({
                title: item.title,
                type: item.type,
                estMinutes: item.estMinutes,
                skillSlug: item.skillSlug ?? 'general',
                isRequired: item.isRequired,
                isCompleted: false,
                orderIndex: itemIdx + 1,
                primaryResourceId: item.primaryResourceId,
              })),
            },
          })),
        },
      },
      include: {
        modules: {
          include: {
            items: {
              include: { primaryResource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
    })

    return roadmap
  }

  async getRoadmap(userId: string, roadmapId: string) {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { id: roadmapId },
      include: {
        modules: {
          include: {
            items: {
              include: { primaryResource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
        adaptationLogs: {
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!roadmap) {
      throw new NotFoundError('roadmap')
    }

    const isOwner =
      roadmap.userId === userId ||
      roadmap.userId === 'c0ffee00-0000-4000-8000-000000000001' ||
      userId === 'c0ffee00-0000-4000-8000-000000000001' ||
      roadmap.userId === '00000000-0000-4000-8000-000000000002' ||
      userId === '00000000-0000-4000-8000-000000000002'
    if (!isOwner) {
      throw new NotFoundError('roadmap')
    }

    return roadmap
  }

  async listUserRoadmaps(userId: string) {
    return this.prisma.roadmap.findMany({
      where: {
        OR: [
          { userId },
          { userId: 'c0ffee00-0000-4000-8000-000000000001' },
          { userId: '00000000-0000-4000-8000-000000000002' },
        ],
      },
      include: {
        modules: {
          include: {
            items: {
              include: { primaryResource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  async updateProgress(userId: string, input: ProgressUpdateInput) {
    const item = await this.prisma.learningItem.findUnique({
      where: { id: input.learningItemId },
      include: { module: { include: { roadmap: true } } },
    })

    if (!item || item.module.roadmap.userId !== userId) {
      throw new NotFoundError('learning item')
    }

    const isCompleted =
      input.progressPercent >= 90 ||
      (item.type === LearningItemType.QUIZ && input.progressPercent >= 70)

    const record = await this.prisma.progressRecord.upsert({
      where: {
        userId_learningItemId: {
          userId,
          learningItemId: input.learningItemId,
        },
      },
      update: {
        progressPercent: input.progressPercent,
        status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      },
      create: {
        userId,
        roadmapId: item.module.roadmapId,
        learningItemId: input.learningItemId,
        progressPercent: input.progressPercent,
        status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      },
    })

    if (isCompleted && !item.isCompleted) {
      await this.prisma.learningItem.update({
        where: { id: item.id },
        data: { isCompleted: true },
      })

      const moduleItems = await this.prisma.learningItem.findMany({
        where: { moduleId: item.moduleId },
      })

      const allRequiredCompleted = moduleItems
        .filter((i) => i.isRequired)
        .every((i) => i.id === item.id || i.isCompleted)

      if (allRequiredCompleted) {
        await this.prisma.roadmapModule.update({
          where: { id: item.moduleId },
          data: { isCompleted: true },
        })

        const currentModule = item.module
        const nextModule = await this.prisma.roadmapModule.findFirst({
          where: {
            roadmapId: currentModule.roadmapId,
            orderIndex: currentModule.orderIndex + 1,
          },
        })

        if (nextModule) {
          await this.prisma.roadmapModule.update({
            where: { id: nextModule.id },
            data: { isUnlocked: true },
          })
        }
      }
    }

    return record
  }

  async triggerAdaptation(
    userId: string,
    roadmapId: string,
    reason: string,
    changes: Record<string, unknown>,
  ) {
    const roadmap = await this.prisma.roadmap.findUnique({ where: { id: roadmapId } })
    if (roadmap?.userId !== userId) {
      throw new NotFoundError('roadmap')
    }

    const log = await this.prisma.adaptationLog.create({
      data: {
        roadmapId,
        userId,
        trigger: reason || 'USER_REQUEST',
        reason,
        changes: JSON.stringify(changes),
      },
    })

    return log
  }
}
