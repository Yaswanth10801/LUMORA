import { Injectable } from '@nestjs/common'

import type { RetrievalSpecification } from './retrieval-specification.types'

export interface PlannedQueryItem {
  query: string
  intentCategory:
    | 'CORE_SKILL'
    | 'OBJECTIVE_APPLICATION'
    | 'PEDAGOGICAL_LEVEL'
    | 'REMEDIAL_FOUNDATION'
    | 'DEEP_DIVE'
  expectedDurationType: 'short' | 'medium' | 'long'
  priority: number
}

@Injectable()
export class DynamicQueryPlannerService {
  /**
   * Generates a diverse set of search queries derived strictly from the
   * RetrievalSpecification.
   *
   * ABSOLUTE RULE: ZERO domain templates (No SQL, No Java, No Photography templates).
   * Algorithms rely exclusively on abstract properties of the specification.
   */
  planQueries(spec: RetrievalSpecification): PlannedQueryItem[] {
    const planned: PlannedQueryItem[] = []
    const conciseSubject = this.extractConciseSubject(spec.subject)
    const [mainSkill, subSkills] = spec.currentSkill.name.split(/—|–/)
    const cleanMainSkill = this.cleanTerm(mainSkill ?? spec.currentSkill.name)
    const cleanFullSkill = this.cleanTerm(spec.currentSkill.name)
    const intentConcepts = this.extractIntentConcepts(spec)

    // Anchor: If the skill name already contains the subject, don't repeat the subject
    const subjectAnchor = cleanFullSkill.toLowerCase().includes(conciseSubject.toLowerCase())
      ? ''
      : `${conciseSubject} `

    // 1. Core Skill Query — Authoritative topic & skill query
    // If skill had an em-dash (e.g. S17-S20), use mainSkill to avoid 50 words; otherwise use cleanFullSkill
    const coreSkillPart = subSkills ? cleanMainSkill : cleanFullSkill
    planned.push({
      query: `${subjectAnchor}${coreSkillPart} tutorial`.trim(),
      intentCategory: 'CORE_SKILL',
      expectedDurationType: 'medium',
      priority: 1,
    })

    // 2. Objective / Applied Query — Derived from learning objective & content type
    const applicationDescriptor =
      spec.contentType === 'PRACTICAL_DEMO'
        ? 'step by step demonstration'
        : spec.contentType === 'CONCEPTUAL'
          ? 'mental models and concepts'
          : spec.contentType === 'EXERCISE_WALKTHROUGH'
            ? 'practice exercises solved'
            : 'practical guide'

    const appConcept = intentConcepts[0] ? ` ${this.trimWords(intentConcepts[0], 3)}` : ''
    planned.push({
      query: `${subjectAnchor}${coreSkillPart} ${applicationDescriptor}${appConcept}`.trim(),
      intentCategory: 'OBJECTIVE_APPLICATION',
      expectedDurationType: 'medium',
      priority: 2,
    })

    // 3. Pedagogical Level Query — Learner proficiency adaptation
    const levelConcept = intentConcepts[1] ? ` ${this.trimWords(intentConcepts[1], 3)}` : ''
    let levelQuery: string
    if (spec.learnerLevel === 'BEGINNER') {
      levelQuery = `${subjectAnchor}${coreSkillPart} for beginners step by step${levelConcept}`
    } else if (spec.learnerLevel === 'ADVANCED') {
      levelQuery = `${subjectAnchor}${coreSkillPart} advanced deep dive${levelConcept}`
    } else {
      levelQuery = `${subjectAnchor}${coreSkillPart} intermediate tutorial${levelConcept}`
    }

    planned.push({
      query: levelQuery.trim(),
      intentCategory: 'PEDAGOGICAL_LEVEL',
      expectedDurationType: spec.learnerLevel === 'BEGINNER' ? 'short' : 'long',
      priority: 3,
    })

    // 4. Remedial / Prerequisite Query if learner has weak skills or is in Foundation phase
    if (
      spec.weakSkills.length > 0 ||
      spec.curriculumContext.moduleIndex <= 2 ||
      spec.learnerLevel === 'BEGINNER'
    ) {
      const weakConcept = spec.weakSkills[0]
        ? this.trimWords(this.cleanTerm(spec.weakSkills[0]), 4)
        : intentConcepts[0]
          ? this.trimWords(intentConcepts[0], 3)
          : 'fundamentals'
      planned.push({
        query: `${subjectAnchor}${coreSkillPart} ${weakConcept} beginner foundation`.trim(),
        intentCategory: 'REMEDIAL_FOUNDATION',
        expectedDurationType: 'short',
        priority: 4,
      })
    } else {
      // 5. Deep-Dive / Synthesis Query for advanced or later curriculum modules
      const deepConcept = intentConcepts[0]
        ? this.trimWords(intentConcepts[0], 3)
        : 'advanced patterns'
      planned.push({
        query: `${subjectAnchor}${coreSkillPart} ${deepConcept} comprehensive deep dive`.trim(),
        intentCategory: 'DEEP_DIVE',
        expectedDurationType: 'long',
        priority: 4,
      })
    }

    return planned
  }

  /**
   * Extracts a concise subject representation (2-5 words) to prevent run-on query strings
   * while strictly preserving primary domain and topic terminology.
   */
  private extractConciseSubject(subject: string): string {
    let clean = subject.trim()

    // 1. Strip conversational intent prefixes iteratively
    clean = clean
      .replace(
        /^(?:i\s+want\s+to\s+prepare\s+for(?:\s+a|\s+an)?|i\s+want\s+to\s+learn|i\s+would\s+like\s+to\s+learn|i'd\s+like\s+to\s+learn|i\s+want\s+to|i\s+would\s+like\s+to|i'd\s+like\s+to|prepare\s+for(?:\s+a|\s+an)?|how\s+to\s+learn|how\s+to|help\s+me\s+learn|help\s+me|learn\s+how\s+to|learn|master|study|understand)\s+/i,
        '',
      )
      .trim()

    // 2. Strip common goal context suffixes (e.g. exams, level ranges)
    clean = clean
      .replace(
        /\s+(?:university\s+exam|certification\s+exam|exam|from\s+beginner\s+to\s+intermediate|for\s+beginners?|step\s+by\s+step).*$/i,
        '',
      )
      .trim()

    // 3. Keep the primary head clause before descriptive commas, 'including', or 'from the basics'
    clean = (
      clean.split(/[,;]|\bincluding\b|\bespecially\b|\bfrom the basics\b/i)[0] ?? clean
    ).trim()

    const cleanTokens = this.cleanTerm(clean).split(/\s+/).filter(Boolean)
    if (cleanTokens.length <= 6) {
      return cleanTokens.join(' ')
    }

    return cleanTokens.slice(0, 5).join(' ')
  }

  /**
   * Extracts fine-grained learning concepts and intent keywords from the specification.
   */
  private extractIntentConcepts(spec: RetrievalSpecification): string[] {
    const concepts: string[] = []

    // 1. Weak skills
    for (const ws of spec.weakSkills) {
      const parts = ws
        .split(/[,;&]|\band\b/i)
        .map((p) => this.cleanTerm(p))
        .filter((p) => p.length > 2 && p.split(/\s+/).length <= 4)
      concepts.push(...parts)
    }

    // 2. Sub-clause after dash or colon in skill name
    const afterDash = spec.currentSkill.name.split(/—|–|:/)[1]
    if (afterDash) {
      const parts = afterDash
        .split(/[,;&]|\band\b/i)
        .map((p) => this.cleanTerm(p))
        .filter((p) => p.length > 2 && p.split(/\s+/).length <= 4)
      concepts.push(...parts)
    }

    // 3. Goal sub-clauses
    if (spec.goal) {
      const goalParts = spec.goal
        .replace(/^(?:i want to|i'd like to|help me|how to|learn|master|study)\s+/i, '')
        .split(/[,;]|\bincluding\b|\bespecially\b|\band\b/i)
        .map((p) => this.cleanTerm(p))
        .filter((p) => p.length > 2 && p.split(/\s+/).length <= 4)
      concepts.push(...goalParts)
    }

    return Array.from(new Set(concepts)).filter((c) => c.length > 2)
  }

  private trimWords(text: string, maxWords: number): string {
    const words = text.split(/\s+/).filter(Boolean)
    return words.length > maxWords ? words.slice(0, maxWords).join(' ') : text
  }

  private cleanTerm(term: string): string {
    return term
      .replace(/[-_]/g, ' ')
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  }
}
