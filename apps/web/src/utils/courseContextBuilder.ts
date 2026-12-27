import { roadmapService } from '../services/roadmap.service'

import type { ApiRoadmap } from '../features/curriculum/roadmap/roadmapAdapter'

export interface CourseContextInfo {
  id: string
  title: string
  domain: string
  totalModules: number
  completedModules: number
  progressPct: number
  currentModuleTitle: string
  topics: string[]
}

/**
 * Compiles a structured, comprehensive curriculum and transcript summary
 * across all courses the learner is enrolled in.
 */
export async function buildEnrolledCoursesTranscriptContext(): Promise<{
  contextText: string
  courses: CourseContextInfo[]
  activeCourse: CourseContextInfo | null
}> {
  try {
    const roadmaps: ApiRoadmap[] = await roadmapService.listUserRoadmaps()
    const activeId = roadmapService.getActiveRoadmapId()

    const courseInfos: CourseContextInfo[] = []
    const summarySections: string[] = []

    for (const rm of roadmaps) {
      const totalMods = rm.modules.length
      const completedMods = rm.modules.filter((m) => m.isCompleted).length
      const pct = totalMods > 0 ? Math.round((completedMods / totalMods) * 100) : 0

      // Find first incomplete module as current, or the last one
      const currentMod = rm.modules.find((m) => !m.isCompleted) ?? rm.modules[0]
      const currentModTitle = currentMod?.title ?? 'Overview'

      // Collect topics from modules
      const topics: string[] = []
      const moduleSummaries: string[] = []

      for (const mod of rm.modules) {
        topics.push(mod.title)
        const itemTitles =
          mod.items?.map((it) => `${it.title} (${it.type ?? 'LESSON'})`).join(', ') ?? 'Foundations'

        moduleSummaries.push(
          `- Module: ${mod.title}\n  Summary & Syllabus: ${mod.description ?? 'Core domain mechanisms'}\n  Lessons & Labs: ${itemTitles}`,
        )
      }

      const info: CourseContextInfo = {
        id: rm.id,
        title: rm.title,
        domain: rm.domain ?? 'Engineering',
        totalModules: totalMods,
        completedModules: completedMods,
        progressPct: pct,
        currentModuleTitle: currentModTitle,
        topics: topics.slice(0, 10),
      }
      courseInfos.push(info)

      summarySections.push(
        `### Course: ${rm.title} (${rm.domain ?? 'Engineering'})\nStatus: ${String(pct)}% complete (${String(completedMods)}/${String(totalMods)} modules completed)\nCurrent Active Focus: ${currentModTitle}\nKey Curriculum Modules & Transcripts:\n${moduleSummaries.join('\n')}`,
      )
    }

    const activeCourse = courseInfos.find((c) => c.id === activeId) ?? courseInfos[0] ?? null

    const contextText =
      summarySections.length > 0
        ? summarySections.join('\n\n')
        : 'Student is beginning foundational curriculum modules across web and systems engineering.'

    return {
      contextText,
      courses: courseInfos,
      activeCourse,
    }
  } catch (err) {
    console.warn('[CourseContextBuilder] Error loading enrolled course transcripts:', err)
    return {
      contextText: 'Full Stack Web Development & System Architecture fundamentals.',
      courses: [],
      activeCourse: null,
    }
  }
}
