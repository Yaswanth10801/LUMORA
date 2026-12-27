import { Injectable } from '@nestjs/common'

import type {
  LearnerProficiencyLevel,
  RetrievalSpecification,
  TranscriptAnalysisResult,
} from './retrieval-specification.types'

@Injectable()
export class TranscriptAnalyzerService {
  /**
   * Analyzes an educational video transcript dynamically against a
   * RetrievalSpecification.
   *
   * ZERO hardcoded domain keywords. Everything is extracted by comparing
   * natural-language tokens, structural cues, and pedagogical markers.
   *
   * IMPORTANT: When transcriptText is empty, this method returns neutral
   * zero-scores with transcriptWasReal=false. Title and description are
   * used ONLY to read difficulty/pacing cues, NOT as substitute transcript content.
   */
  analyzeTranscript(
    transcriptText: string,
    spec: RetrievalSpecification,
    videoTitle?: string,
    videoDescription?: string,
  ): TranscriptAnalysisResult {
    const hasRealTranscript = transcriptText.trim().length > 0

    // When no real transcript is available, return a neutral result.
    // Do NOT use title/description to manufacture transcript coverage scores.
    if (!hasRealTranscript) {
      // Still infer difficulty from title/description (legitimate metadata signal)
      const metaText = `${videoTitle ?? ''} ${videoDescription ?? ''}`.toLowerCase()
      const estimatedDifficulty = this.estimateDifficulty(metaText, spec.learnerLevel)
      return {
        conceptsCovered: [],
        conceptsMissing: this.extractTargetConcepts(spec), // All concepts are unknown
        prerequisiteConcepts: spec.prerequisiteSkills,
        examplesCovered: [],
        practicalCoverage: 0,
        conceptualCoverage: 0,
        estimatedDifficulty,
        learningObjectiveCoverage: 0,
        pedagogicalSummary: `No transcript available for analysis. Difficulty estimated from video metadata as ${estimatedDifficulty.toLowerCase()}.`,
        transcriptWasReal: false,
      }
    }

    // Transcript is real — analyze against the full text
    const text = `${videoTitle ?? ''} ${videoDescription ?? ''} ${transcriptText}`.toLowerCase()

    // 1. Identify Target Concepts from Skill Description & Objective
    const targetConcepts = this.extractTargetConcepts(spec)

    // 2. Identify Covered Concepts vs Missing Concepts
    const conceptsCovered: string[] = []
    const conceptsMissing: string[] = []

    for (const concept of targetConcepts) {
      if (this.isConceptDiscussed(concept, text)) {
        conceptsCovered.push(concept)
      } else {
        conceptsMissing.push(concept)
      }
    }

    // 3. Extract Practical Hands-on Coverage vs Conceptual Coverage
    const practicalCoverage = this.calculatePracticalCoverage(text)
    const conceptualCoverage = this.calculateConceptualCoverage(text)

    // 4. Identify Demonstrated Examples or Exercises
    const examplesCovered = this.extractExamples(text, targetConcepts)

    // 5. Identify Assumed Prerequisite Concepts
    const prerequisiteConcepts = this.extractPrerequisites(text, spec.prerequisiteSkills)

    // 6. Estimate Difficulty Level from Vocabulary Density & Progression Cues
    const estimatedDifficulty = this.estimateDifficulty(text, spec.learnerLevel)

    // 7. Calculate Objective Coverage Ratio
    const learningObjectiveTokens = this.tokenize(spec.learningObjective)
    const matchedObjectiveTokens = learningObjectiveTokens.filter((token) => text.includes(token))
    const tokenCoverage =
      learningObjectiveTokens.length > 0
        ? matchedObjectiveTokens.length / learningObjectiveTokens.length
        : 0.5

    const conceptCoverage =
      targetConcepts.length > 0 ? conceptsCovered.length / targetConcepts.length : 0.8

    const learningObjectiveCoverage = Math.min(
      1.0,
      Number((conceptCoverage * 0.6 + tokenCoverage * 0.4).toFixed(2)),
    )

    // 8. Generate Natural Language Pedagogical Summary
    const pedagogicalSummary = this.generateSummary({
      skillName: spec.currentSkill.name,
      conceptsCovered,
      conceptsMissing,
      practicalCoverage,
      estimatedDifficulty,
      learningObjectiveCoverage,
    })

    return {
      conceptsCovered,
      conceptsMissing,
      prerequisiteConcepts,
      examplesCovered,
      practicalCoverage,
      conceptualCoverage,
      estimatedDifficulty,
      learningObjectiveCoverage,
      pedagogicalSummary,
      transcriptWasReal: true,
    }
  }

  /**
   * Extracts constituent key terms and concepts from specification.
   */
  private extractTargetConcepts(spec: RetrievalSpecification): string[] {
    const pool = new Set<string>()

    // 1. Skill name itself & sub-parts
    pool.add(spec.currentSkill.name.toLowerCase())
    const skillWords = spec.currentSkill.name
      .split(/[:&,–-]/)
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w.length > 3)
    skillWords.forEach((w) => pool.add(w))

    // 2. Goal sub-clauses relevant to target skill
    if (spec.goal) {
      const goalTokens = spec.goal
        .replace(/^(?:i want to|i'd like to|help me|how to|learn|master|study)\s+/i, '')
        .split(/[,;]|\bincluding\b|\bespecially\b|\band\b/i)
        .map((p) => p.trim().toLowerCase())
        .filter((p) => p.length > 3 && p.split(/\s+/).length <= 4)
      goalTokens.forEach((p) => pool.add(p))
    }

    // 3. Tokens from description
    if (spec.currentSkill.description) {
      const phrases = spec.currentSkill.description
        .split(/[.;,]/)
        .map((p) =>
          p
            .replace(/^(?:learn|understand|master|core|principles of)\s+/i, '')
            .trim()
            .toLowerCase(),
        )
        .filter((p) => p.length > 3 && p.length < 35)
      phrases.slice(0, 4).forEach((p) => pool.add(p))
    }

    // Filter out generic noise words
    const cleanPool = Array.from(pool).filter(
      (c) =>
        ![
          'understand',
          'learning',
          'concepts',
          'tutorial',
          'basics',
          'principles',
          'workflow',
        ].includes(c),
    )

    return cleanPool.slice(0, 8)
  }

  private isConceptDiscussed(concept: string, text: string): boolean {
    if (text.includes(concept)) return true
    const words = concept.split(/\s+/).filter((w) => w.length > 2)
    if (words.length >= 2) {
      const matchCount = words.filter((w) => {
        if (text.includes(w)) return true
        const stem = w.length > 4 ? w.slice(0, 4) : w
        return text.includes(stem)
      }).length
      return matchCount >= Math.ceil(words.length * 0.6)
    }
    const firstWord = words[0]
    if (words.length === 1 && firstWord && firstWord.length > 4) {
      const stem = firstWord.slice(0, 4)
      return text.includes(stem)
    }
    return false
  }

  private calculatePracticalCoverage(text: string): number {
    // Domain-agnostic practical indicators across arts, sciences, business, music, tech
    const practicalCues = [
      'step 1',
      'step 2',
      'step-by-step',
      'demonstration',
      'example',
      'practice',
      'hands-on',
      'exercise',
      'how to apply',
      'tutorial',
      'let us try',
      'follow along',
      'walkthrough',
      'in action',
      'technique',
      'workflow',
    ]

    let hits = 0
    for (const cue of practicalCues) {
      if (text.includes(cue)) hits++
    }
    return Math.min(1.0, Number((hits / 6).toFixed(2)))
  }

  private calculateConceptualCoverage(text: string): number {
    // Domain-agnostic conceptual indicators
    const conceptualCues = [
      'concept',
      'why does',
      'principles',
      'theory',
      'foundation',
      'mental model',
      'architecture',
      'mechanism',
      'definition',
      'core idea',
      'understanding',
      'background',
      'tradeoff',
      'perspective',
    ]

    let hits = 0
    for (const cue of conceptualCues) {
      if (text.includes(cue)) hits++
    }
    return Math.min(1.0, Number((hits / 6).toFixed(2)))
  }

  private extractExamples(text: string, targetConcepts: string[]): string[] {
    const examples: string[] = []
    const examplePatterns = [
      /(?:for example|such as|let us take|demonstration of)\s+([a-zA-Z0-9\s-]{4,30})/gi,
      /(?:case study|sample)\s+([a-zA-Z0-9\s-]{4,30})/gi,
    ]

    for (const pat of examplePatterns) {
      let m: RegExpExecArray | null
      while ((m = pat.exec(text)) !== null) {
        if (m[1]) {
          const clean = m[1].trim()
          if (!examples.includes(clean) && clean.length > 3) {
            examples.push(clean)
          }
        }
        if (examples.length >= 3) break
      }
    }

    if (examples.length === 0 && targetConcepts[0]) {
      examples.push(`Practical walkthrough of ${targetConcepts[0]}`)
    }

    return examples
  }

  private extractPrerequisites(text: string, prerequisitesInDag: string[]): string[] {
    if (prerequisitesInDag.length > 0) {
      return prerequisitesInDag
    }
    const assumed: string[] = []
    if (
      text.includes('assumes you know') ||
      text.includes('before watching') ||
      text.includes('prerequisite')
    ) {
      const match =
        /(?:assumes you know|prerequisite(?:s)?|before watching|prior knowledge of)\s+([a-zA-Z0-9\s,-]{4,40})/i.exec(
          text,
        )
      if (match?.[1]) {
        assumed.push(match[1].trim())
      }
    }
    return assumed
  }

  private estimateDifficulty(
    text: string,
    learnerLevel: LearnerProficiencyLevel,
  ): LearnerProficiencyLevel {
    const advancedMarkers = [
      'advanced',
      'expert',
      'deep dive',
      'internals',
      'complex',
      'optimization',
      'mastery',
    ]
    const beginnerMarkers = [
      'beginner',
      'intro',
      'basics',
      'start here',
      'fundamentals',
      '101',
      'elementary',
    ]

    let advHits = 0
    let begHits = 0

    for (const m of advancedMarkers) if (text.includes(m)) advHits++
    for (const m of beginnerMarkers) if (text.includes(m)) begHits++

    if (advHits > begHits) return 'ADVANCED'
    if (begHits > advHits) return 'BEGINNER'
    return learnerLevel
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(
        (w) =>
          w.length > 3 && !['with', 'from', 'that', 'this', 'have', 'more', 'about'].includes(w),
      )
  }

  private generateSummary(params: {
    skillName: string
    conceptsCovered: string[]
    conceptsMissing: string[]
    practicalCoverage: number
    estimatedDifficulty: LearnerProficiencyLevel
    learningObjectiveCoverage: number
  }): string {
    const practicalDesc =
      params.practicalCoverage > 0.6
        ? 'strong hands-on demonstration'
        : params.practicalCoverage > 0.3
          ? 'balanced conceptual and practical coverage'
          : 'predominantly conceptual instruction'

    const coveragePct = Math.round(params.learningObjectiveCoverage * 100)
    return `Covers ${params.skillName} with ${practicalDesc} (${String(coveragePct)}% target objective alignment, ${params.estimatedDifficulty.toLowerCase()} pacing).`
  }
}
