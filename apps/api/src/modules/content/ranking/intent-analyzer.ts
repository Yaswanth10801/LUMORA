import type {
  DepthLevel,
  DifficultyLevel,
  ResourceTypeEnum,
  UserLearningIntent,
} from './video-selection-analysis.types'

export interface IntentExtractionInput {
  userPrompt?: string
  skillName?: string
  skillSubject?: string
  skillDescription?: string
  learningObjectives?: string[]
  domain?: string
  targetDifficulty?: string
  preferredLanguage?: string
  availableMinutes?: number
}

export class IntentAnalyzer {
  /**
   * Extracts structured learning intent from a natural language user request
   * or from a curriculum skill definition.
   */
  static extractIntent(input: IntentExtractionInput): UserLearningIntent {
    const prompt = (input.userPrompt ?? '').trim()
    const skillName = (input.skillName ?? '').trim()
    const skillDesc = (input.skillDescription ?? '').trim()
    const textCorpus = `${prompt} ${skillName} ${skillDesc}`.trim()

    // 1. Extract Difficulty Level
    const requestedDifficulty = this.extractDifficulty(textCorpus, input.targetDifficulty)

    // 2. Extract Requested Language
    const requestedLanguage = this.extractLanguage(textCorpus, input.preferredLanguage)

    // 3. Extract Main Topic & Specific Concept
    const { mainTopic, concept } = this.extractTopicAndConcept(
      prompt,
      skillName,
      input.skillSubject,
      input.domain,
    )

    // 4. Extract Subtopics
    const subtopics = this.extractSubtopics(textCorpus, concept, input.learningObjectives)

    // 5. Extract Learning Objective & Expected Outcome
    const { learningObjective, expectedOutcome } = this.formulateObjectives(
      prompt,
      mainTopic,
      concept,
      subtopics,
      input.learningObjectives,
    )

    // 6. Extract Duration Constraints
    const durationConstraintMinutes = this.extractDurationConstraint(prompt, input.availableMinutes)

    // 7. Extract Depth and Resource Type Preference
    const requiredDepth = this.extractDepth(textCorpus, durationConstraintMinutes.target)
    const resourceTypePreference = this.extractResourceTypePreference(textCorpus)

    return {
      mainTopic,
      concept,
      subtopics,
      learningObjective,
      expectedOutcome,
      requiredDepth,
      requestedDifficulty,
      requestedLanguage,
      durationConstraintMinutes,
      resourceTypePreference,
    }
  }

  private static extractDifficulty(text: string, fallback?: string): DifficultyLevel {
    const lower = text.toLowerCase()
    if (
      lower.includes('beginner') ||
      lower.includes('novice') ||
      lower.includes('starter') ||
      lower.includes('basics') ||
      lower.includes('101')
    ) {
      return 'BEGINNER'
    }
    if (
      lower.includes('advanced') ||
      lower.includes('expert') ||
      lower.includes('deep dive') ||
      lower.includes('internals') ||
      lower.includes('under the hood')
    ) {
      return 'ADVANCED'
    }
    if (
      lower.includes('intermediate') ||
      lower.includes('moderate') ||
      lower.includes('practical') ||
      lower.includes('hands-on')
    ) {
      return 'INTERMEDIATE'
    }

    if (fallback) {
      const fbUpper = fallback.toUpperCase()
      if (fbUpper === 'BEGINNER' || fbUpper === 'INTERMEDIATE' || fbUpper === 'ADVANCED') {
        return fbUpper as DifficultyLevel
      }
    }
    return 'INTERMEDIATE'
  }

  private static extractLanguage(text: string, fallback?: string): string {
    const lower = text.toLowerCase()
    if (lower.includes('in telugu') || lower.includes('telugu')) return 'te'
    if (lower.includes('in hindi') || lower.includes('hindi')) return 'hi'
    if (lower.includes('in spanish') || lower.includes('spanish')) return 'es'
    if (lower.includes('in french') || lower.includes('french')) return 'fr'
    if (lower.includes('in german') || lower.includes('german')) return 'de'
    if (lower.includes('in english') || lower.includes('english')) return 'en'
    return fallback ? fallback.toLowerCase() : 'en'
  }

  private static extractTopicAndConcept(
    prompt: string,
    skillName: string,
    subject?: string,
    domain?: string,
  ): { mainTopic: string; concept: string } {
    if (prompt) {
      // Check common patterns: "learn Python functions", "learn React hooks", "understand PyTorch autograd"
      const match =
        /(?:learn|understand|study|master|explore)\s+([A-Za-z0-9+#.]+)\s+([^,.;]+)/i.exec(prompt)
      if (match?.[1] && match[2]) {
        const topic = match[1].trim()
        const conceptPart = match[2]
          .replace(/(?:especially|specifically|including|focusing on).*$/i, '')
          .trim()
        return {
          mainTopic: topic.charAt(0).toUpperCase() + topic.slice(1),
          concept: conceptPart
            ? conceptPart.charAt(0).toUpperCase() + conceptPart.slice(1)
            : skillName || topic,
        }
      }
    }

    if (skillName) {
      const parts = skillName.split(/[:\-\–]/)
      if (parts.length > 1) {
        return {
          mainTopic: parts[0]?.trim() || (subject ?? 'Technology'),
          concept: parts.slice(1).join(' ').trim(),
        }
      }
      return {
        mainTopic: subject || domain || 'Technology',
        concept: skillName.trim(),
      }
    }

    return {
      mainTopic: subject || domain || 'General Programming',
      concept: prompt || 'Core Fundamentals',
    }
  }

  private static extractSubtopics(
    text: string,
    concept: string,
    existingObjectives?: string[],
  ): string[] {
    const subtopics = new Set<string>()

    // If explicit objectives exist, use them
    if (existingObjectives && existingObjectives.length > 0) {
      for (const obj of existingObjectives) {
        const clean = obj.replace(/^(?:master|understand|learn|build|explore)\s+/i, '').trim()
        if (clean.length > 2) subtopics.add(clean.toLowerCase())
      }
    }

    // Check "especially / specifically / including / such as" clauses
    const subclauseMatch =
      /(?:especially|specifically|including|such as|focusing on)\s+([^.]+)/i.exec(text)
    if (subclauseMatch?.[1]) {
      const items = subclauseMatch[1]
        .split(/,|\band\b/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 1 && !s.includes('learning') && !s.includes('video'))
      for (const item of items) {
        subtopics.add(item)
      }
    }

    // Always include the core concept itself as a baseline subtopic
    if (concept) {
      subtopics.add(concept.toLowerCase())
    }

    return Array.from(subtopics)
  }

  private static formulateObjectives(
    prompt: string,
    mainTopic: string,
    concept: string,
    subtopics: string[],
    existingObjectives?: string[],
  ): { learningObjective: string; expectedOutcome: string } {
    if (existingObjectives && existingObjectives.length > 0 && existingObjectives[0]) {
      return {
        learningObjective: existingObjectives[0],
        expectedOutcome: `Successfully understand and apply ${concept} in ${mainTopic} projects.`,
      }
    }

    const subtopicList = subtopics.filter((s) => s.toLowerCase() !== concept.toLowerCase())
    const subtopicStr = subtopicList.length > 0 ? ` (${subtopicList.join(', ')})` : ''

    const learningObjective = prompt
      ? `Understand and implement ${concept}${subtopicStr} in ${mainTopic}.`
      : `Master foundational principles and practical mechanics of ${concept} in ${mainTopic}.`

    const expectedOutcome = `Able to design, implement, and debug ${concept} with idiomatic patterns.`

    return { learningObjective, expectedOutcome }
  }

  private static extractDurationConstraint(
    prompt: string,
    availableMinutes?: number,
  ): { min?: number; max?: number; target?: number } {
    const lower = prompt.toLowerCase()

    // Match "under 15 mins", "in 10 minutes", "quick 5 min", "30 minutes"
    const match =
      /(?:in|under|around|within|about)?\s*(\d+)\s*(?:mins?|minutes?|hours?|hrs?)/i.exec(lower)
    if (match?.[1]) {
      let val = parseInt(match[1], 10)
      if (lower.includes('hour') || lower.includes('hr')) {
        val *= 60
      }
      return {
        min: Math.max(3, Math.round(val * 0.5)),
        max: Math.round(val * 1.5),
        target: val,
      }
    }

    if (availableMinutes && availableMinutes > 0) {
      return {
        min: Math.max(3, Math.round(availableMinutes * 0.6)),
        max: Math.round(availableMinutes * 1.4),
        target: availableMinutes,
      }
    }

    return { min: 8, max: 40, target: 20 }
  }

  private static extractDepth(text: string, targetMinutes = 20): DepthLevel {
    const lower = text.toLowerCase()
    if (
      lower.includes('quick overview') ||
      lower.includes('summary') ||
      lower.includes('tldr') ||
      lower.includes('cheat sheet')
    ) {
      return 'SHALLOW'
    }
    if (
      lower.includes('deep dive') ||
      lower.includes('in-depth') ||
      lower.includes('comprehensive') ||
      lower.includes('complete course')
    ) {
      return 'COMPREHENSIVE'
    }
    if (
      lower.includes('internals') ||
      lower.includes('under the hood') ||
      lower.includes('architecture')
    ) {
      return 'DEEP'
    }
    return targetMinutes <= 10 ? 'SHALLOW' : targetMinutes >= 45 ? 'COMPREHENSIVE' : 'MODERATE'
  }

  private static extractResourceTypePreference(text: string): ResourceTypeEnum {
    const lower = text.toLowerCase()
    if (
      lower.includes('build a project') ||
      lower.includes('project') ||
      lower.includes('portfolio')
    ) {
      return 'PROJECT'
    }
    if (lower.includes('crash course') || lower.includes('bootcamp')) {
      return 'CRASH_COURSE'
    }
    if (lower.includes('demo') || lower.includes('walkthrough') || lower.includes('hands-on')) {
      return 'PRACTICAL_DEMO'
    }
    if (lower.includes('lecture') || lower.includes('university') || lower.includes('theory')) {
      return 'LECTURE'
    }
    if (lower.includes('deep dive') || lower.includes('internals')) {
      return 'DEEP_DIVE'
    }
    if (lower.includes('what is') || lower.includes('explain') || lower.includes('mental model')) {
      return 'CONCEPT_EXPLANATION'
    }
    return 'TUTORIAL'
  }
}
