import { Injectable } from '@nestjs/common'
import { z } from 'zod'

import { ValidationError } from '../../../common/errors/app-error'

export interface ToolContext {
  userId: string
  tenantId: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ToolDefinition<TArgs = any> {
  name: string
  description: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parameters: z.ZodType<any>
  handler: (args: TArgs, ctx: ToolContext) => Promise<unknown>
}

export function defineTool<T extends z.ZodRawShape, TArgs = z.infer<z.ZodObject<T>>>(tool: {
  name: string
  description: string
  parameters: z.ZodObject<T>
  handler: (args: TArgs, ctx: ToolContext) => unknown
}): ToolDefinition<TArgs> {
  return {
    ...tool,
    handler: (args: TArgs, ctx: ToolContext) => Promise.resolve(tool.handler(args, ctx)),
  }
}

export const MAX_TOOL_ROUNDS = 5

@Injectable()
export class ToolRegistryService {
  private readonly tools = new Map<string, ToolDefinition>()

  constructor() {
    this.registerBuiltins()
  }

  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool)
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name)
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()]
  }

  async execute(name: string, rawArgs: unknown, ctx: ToolContext): Promise<unknown> {
    const tool = this.tools.get(name)
    if (!tool) {
      throw new ValidationError({ tool: `Tool '${name}' is not registered.` })
    }

    const parsed = tool.parameters.safeParse(rawArgs)
    if (!parsed.success) {
      throw new ValidationError({
        tool: `Invalid arguments for tool '${name}': ${parsed.error.message}`,
      })
    }

    return tool.handler(parsed.data, ctx)
  }

  private registerBuiltins(): void {
    this.register(
      defineTool({
        name: 'get_learner_progress',
        description: "Get the current learner's progress on a specific skill.",
        parameters: z.object({ skillSlug: z.string() }),
        handler: ({ skillSlug }: { skillSlug: string }, ctx) => ({
          userId: ctx.userId,
          skillSlug,
          masteryLevel: 2,
          completedModules: 3,
        }),
      }),
    )

    this.register(
      defineTool({
        name: 'search_knowledge',
        description: 'Search Lumora verified knowledge base for relevant concept documentation.',
        parameters: z.object({ query: z.string(), limit: z.number().optional().default(3) }),
        handler: ({ query, limit }: { query: string; limit?: number }) => ({
          query,
          results: [
            {
              id: 'chunk-1',
              title: 'HTTP Basics',
              snippet: 'HTTP is an application layer protocol...',
              score: 0.92,
            },
          ].slice(0, limit ?? 3),
        }),
      }),
    )

    this.register(
      defineTool({
        name: 'create_quiz',
        description: 'Create a quiz question set for testing learner understanding.',
        parameters: z.object({ topic: z.string(), questionCount: z.number().default(3) }),
        handler: ({ topic, questionCount }: { topic: string; questionCount?: number }) => ({
          quizId: `quiz-${String(Date.now())}`,
          topic,
          questionCount: questionCount ?? 3,
          status: 'created',
        }),
      }),
    )

    this.register(
      defineTool({
        name: 'create_flashcards',
        description: 'Generate spaced repetition flashcards for a topic.',
        parameters: z.object({ topic: z.string(), cardCount: z.number().default(5) }),
        handler: ({ topic, cardCount }: { topic: string; cardCount?: number }) => ({
          deckId: `deck-${String(Date.now())}`,
          topic,
          cardCount: cardCount ?? 5,
          status: 'created',
        }),
      }),
    )

    this.register(
      defineTool({
        name: 'save_note',
        description: 'Save a study note for the learner.',
        parameters: z.object({ title: z.string(), content: z.string() }),
        handler: ({ title, content }: { title: string; content: string }, ctx) => ({
          noteId: `note-${String(Date.now())}`,
          userId: ctx.userId,
          title,
          content,
          savedAt: new Date().toISOString(),
        }),
      }),
    )

    this.register(
      defineTool({
        name: 'update_roadmap',
        description: 'Update progression status on a roadmap module.',
        parameters: z.object({
          moduleSlug: z.string(),
          status: z.enum(['IN_PROGRESS', 'COMPLETED']),
        }),
        handler: (
          { moduleSlug, status }: { moduleSlug: string; status: 'IN_PROGRESS' | 'COMPLETED' },
          ctx,
        ) => ({
          userId: ctx.userId,
          moduleSlug,
          status,
          updatedAt: new Date().toISOString(),
        }),
      }),
    )

    this.register(
      defineTool({
        name: 'get_learning_history',
        description: 'Get recent study activity history for the learner.',
        parameters: z.object({ days: z.number().default(7) }),
        handler: ({ days }: { days?: number }, ctx) => ({
          userId: ctx.userId,
          days: days ?? 7,
          sessionsCount: 5,
          totalMinutes: 140,
        }),
      }),
    )
  }
}
