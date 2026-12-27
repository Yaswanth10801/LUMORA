import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common'

import { NotFoundError } from '../../../common/errors/app-error'
import { PrismaService } from '../../../infra/prisma/prisma.service'

import { VERIFIED_CURRICULUM_TEMPLATES } from './verified-templates.seed'

export interface TemplateFilter {
  domain?: string
  status?: 'DRAFT' | 'REVIEW' | 'PUBLISHED' | 'ARCHIVED'
}

export interface CreateTemplateInput {
  slug: string
  title: string
  domain: string
  level: string
  modules: unknown[]
  sources: unknown[]
}

@Injectable()
export class CurriculumTemplateService implements OnModuleInit {
  private readonly logger = new Logger(CurriculumTemplateService.name)

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.seedTemplatesIfEmpty()
    } catch (err) {
      this.logger.warn(
        `Skipped template seed on startup due to database connection issue: ${
          err instanceof Error ? err.message : String(err)
        }`,
      )
    }
  }

  async seedTemplatesIfEmpty(): Promise<void> {
    const count = await this.prisma.curriculumTemplate.count()
    if (count > 0) return

    for (const t of VERIFIED_CURRICULUM_TEMPLATES) {
      await this.prisma.curriculumTemplate.upsert({
        where: {
          slug_version: {
            slug: t.slug,
            version: t.version,
          },
        },
        update: {
          title: t.title,
          domain: t.domain,
          level: t.level,
          status: t.status,
          modules: JSON.stringify(t.modules),
          sources: JSON.stringify(t.sources),
        },
        create: {
          slug: t.slug,
          version: t.version,
          title: t.title,
          domain: t.domain,
          level: t.level,
          status: t.status,
          modules: JSON.stringify(t.modules),
          sources: JSON.stringify(t.sources),
        },
      })
    }
  }

  async listTemplates(filter: TemplateFilter = {}, isAdmin = false) {
    const status = isAdmin ? filter.status : 'PUBLISHED'

    const records = await this.prisma.curriculumTemplate.findMany({
      where: {
        ...(filter.domain ? { domain: filter.domain } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: [{ slug: 'asc' }, { version: 'desc' }],
    })

    return records.map((r) => {
      const parsedModules: unknown = JSON.parse(r.modules as string)
      const parsedSources: unknown = JSON.parse(r.sources as string)
      return {
        ...r,
        modules: parsedModules,
        sources: parsedSources,
      }
    })
  }

  async getTemplateBySlug(slug: string, version?: number) {
    let record
    if (version !== undefined) {
      record = await this.prisma.curriculumTemplate.findUnique({
        where: { slug_version: { slug, version } },
      })
    } else {
      record = await this.prisma.curriculumTemplate.findFirst({
        where: { slug, status: 'PUBLISHED' },
        orderBy: { version: 'desc' },
      })
    }

    if (!record) {
      throw new NotFoundError('curriculum template')
    }

    const parsedModules: unknown = JSON.parse(record.modules as string)
    const parsedSources: unknown = JSON.parse(record.sources as string)

    return {
      ...record,
      modules: parsedModules,
      sources: parsedSources,
    }
  }

  async createTemplate(input: CreateTemplateInput) {
    const existing = await this.prisma.curriculumTemplate.findFirst({
      where: { slug: input.slug },
      orderBy: { version: 'desc' },
    })

    const version = existing ? existing.version + 1 : 1

    const created = await this.prisma.curriculumTemplate.create({
      data: {
        slug: input.slug,
        version,
        title: input.title,
        domain: input.domain,
        level: input.level,
        status: 'DRAFT',
        modules: JSON.stringify(input.modules),
        sources: JSON.stringify(input.sources),
      },
    })

    return {
      ...created,
      modules: input.modules,
      sources: input.sources,
    }
  }

  async updateStatus(
    slug: string,
    version: number,
    status: 'DRAFT' | 'REVIEW' | 'PUBLISHED' | 'ARCHIVED',
  ) {
    const record = await this.prisma.curriculumTemplate.findUnique({
      where: { slug_version: { slug, version } },
    })

    if (!record) {
      throw new NotFoundError('curriculum template')
    }

    const updated = await this.prisma.curriculumTemplate.update({
      where: { slug_version: { slug, version } },
      data: { status },
    })

    const parsedModules: unknown = JSON.parse(updated.modules as string)
    const parsedSources: unknown = JSON.parse(updated.sources as string)

    return {
      ...updated,
      modules: parsedModules,
      sources: parsedSources,
    }
  }
}
