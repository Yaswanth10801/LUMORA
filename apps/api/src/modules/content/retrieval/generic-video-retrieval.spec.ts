import { Test, type TestingModule } from '@nestjs/testing'
import { describe, it, expect, beforeAll, vi } from 'vitest'

import { GoalDomainAnalyzerService } from '../../curriculum/skills/goal-domain-analyzer.service'
import { TranscriptService } from '../transcript/transcript.service'
import { YouTubeService, type YouTubeVideoMetadata } from '../youtube/youtube.service'

import { DynamicQueryPlannerService } from './dynamic-query-planner.service'
import { GenericVideoRankerService } from './generic-video-ranker.service'
import {
  GenericVideoRetrievalService,
  type EnrichedCandidate,
} from './generic-video-retrieval.service'
import { GoalRetrievalSpecBuilderService } from './goal-retrieval-spec-builder.service'
import { TranscriptAnalyzerService } from './transcript-analyzer.service'

interface LegacyCandidate {
  video: YouTubeVideoMetadata
  transcriptText?: string
}

describe('Generic Domain-Agnostic Video Retrieval Engine', () => {
  let retrievalService: GenericVideoRetrievalService
  let specBuilder: GoalRetrievalSpecBuilderService
  let queryPlanner: DynamicQueryPlannerService
  let ranker: GenericVideoRankerService

  beforeAll(async () => {
    const mockYouTubeService = {
      searchVideos: vi
        .fn()
        .mockImplementation((query: string, options?: { maxResults?: number }) => {
          const count = options?.maxResults ?? 4
          return Promise.resolve(
            Array.from({ length: Math.min(count, 4) }).map((_, i) => ({
              id: `mock_yt_${String(i)}_${encodeURIComponent(query.slice(0, 10))}`,
              title: `${query} Masterclass & Guide - Part ${String(i + 1)}`,
              channelName: `Edu Channel ${String(i + 1)}`,
              description: `Comprehensive guide covering ${query} with structured breakdown, examples, and practice.`,
              durationSeconds: 1125,
              viewCount: 154000,
              likeCount: 9200,
              publishedAt: new Date('2024-01-15T00:00:00Z'),
              embeddable: true,
              url: `https://www.youtube.com/watch?v=mock_yt_${String(i)}`,
              thumbnailUrl: 'https://img.youtube.com/vi/mock/hqdefault.jpg',
            })),
          )
        }),
      extractTranscript: vi.fn().mockResolvedValue({
        videoId: 'mock_vid',
        fullText:
          'Welcome to this lesson. We will cover the core principles, essential fundamentals, hands-on practice, and common pitfalls to avoid.',
        segments: [
          {
            start: 0,
            duration: 30,
            text: 'Welcome to this complete guide on the core principles.',
          },
          {
            start: 30,
            duration: 60,
            text: 'First, let us examine the foundational concepts and structural prerequisites.',
          },
          {
            start: 90,
            duration: 60,
            text: 'Now we step into a practical demonstration and case study.',
          },
        ],
        language: 'en',
      }),
    }

    const mockTranscriptService = {
      fetchOrExtractTranscript: vi.fn().mockResolvedValue({
        fullText:
          'Welcome to this lesson. We will cover the core principles, essential fundamentals, hands-on practice, and common pitfalls to avoid.',
        segments: [
          { start: 0, end: 30, text: 'Welcome to this complete guide on the core principles.' },
          {
            start: 30,
            end: 90,
            text: 'First, let us examine the foundational concepts and structural prerequisites.',
          },
          {
            start: 90,
            end: 150,
            text: 'Now we step into a practical demonstration and case study.',
          },
        ],
        status: 'AVAILABLE',
      }),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenericVideoRetrievalService,
        GoalRetrievalSpecBuilderService,
        DynamicQueryPlannerService,
        TranscriptAnalyzerService,
        GenericVideoRankerService,
        GoalDomainAnalyzerService,
        {
          provide: YouTubeService,
          useValue: mockYouTubeService,
        },
        {
          provide: TranscriptService,
          useValue: mockTranscriptService,
        },
      ],
    }).compile()

    retrievalService = module.get<GenericVideoRetrievalService>(GenericVideoRetrievalService)
    specBuilder = module.get<GoalRetrievalSpecBuilderService>(GoalRetrievalSpecBuilderService)
    queryPlanner = module.get<DynamicQueryPlannerService>(DynamicQueryPlannerService)
    ranker = module.get<GenericVideoRankerService>(GenericVideoRankerService)
  })

  // =========================================================================
  // ACCEPTANCE TEST 1: Completely Unseen Goals Across Diverse Domains
  // =========================================================================
  describe('Acceptance Test 1: Unseen Arbitrary Real-World Goals', () => {
    const unseenGoals = [
      {
        goal: 'I want to learn travel photography for landscape and street portraits',
        expectedDomainTerm: 'photography',
        currentSkill: 'Camera exposure basics',
      },
      {
        goal: 'I want to prepare for a cell biology university exam',
        expectedDomainTerm: 'biology',
        currentSkill: 'Cellular respiration and ATP synthesis',
      },
      {
        goal: 'I want to learn Excel for business financial modeling and valuation',
        expectedDomainTerm: 'excel',
        currentSkill: 'Discounted cash flow model building',
      },
      {
        goal: 'I want to learn acoustic fingerstyle guitar from beginner to intermediate',
        expectedDomainTerm: 'guitar',
        currentSkill: 'Travis picking and chord transitions',
      },
      {
        goal: 'I want to learn digital illustration for character design',
        expectedDomainTerm: 'illustration',
        currentSkill: 'Anatomy sketching and digital line art',
      },
      {
        goal: 'I want to learn cybersecurity for a SOC analyst role',
        expectedDomainTerm: 'cybersecurity',
        currentSkill: 'SIEM log analysis and incident triaging',
      },
    ]

    for (const testCase of unseenGoals) {
      it(`should dynamically retrieve and adaptively rank videos for: "${testCase.goal}" without code changes`, async () => {
        const spec = specBuilder.buildSpecification({
          goal: testCase.goal,
          currentSkillName: testCase.currentSkill,
          learnerLevel: 'BEGINNER',
        })

        // 1. Verify Specification is domain-independent & accurately derived
        expect(spec).toBeDefined()
        expect(spec.goal).toBe(testCase.goal)
        expect(spec.currentSkill.name).toBe(testCase.currentSkill)
        expect(spec.learningObjective.length).toBeGreaterThan(5)

        // 2. Verify Query Generation is purely driven from Specification properties
        const plannedQueries = queryPlanner.planQueries(spec)
        expect(plannedQueries.length).toBeGreaterThanOrEqual(3)
        const allQueriesText = plannedQueries.map((q) => q.query.toLowerCase()).join(' ')
        expect(allQueriesText).toContain(testCase.expectedDomainTerm)

        // 3. Verify Candidate Retrieval & Adaptive Ranking
        const results = await retrievalService.retrieveAdaptive(spec, {
          maxCandidatesPerQuery: 4,
          maxFinalRecommendations: 3,
        })
        expect(results.length).toBeGreaterThan(0)
        expect(results.length).toBeLessThanOrEqual(3)

        const topRec = results[0]
        expect(topRec).toBeDefined()
        expect(topRec!.video).toBeDefined()
        expect(topRec!.subscores).toBeDefined()
        expect(topRec!.transcriptAnalysis).toBeDefined()
        expect(topRec!.overallScore).toBeGreaterThan(40)
        expect(topRec!.confidence).toBeGreaterThan(0.4)

        // Verify transcript analysis dynamically extracted learning concepts
        expect(topRec!.transcriptAnalysis.conceptsCovered.length).toBeGreaterThan(0)
        expect(topRec!.transcriptAnalysis.learningObjectiveCoverage).toBeGreaterThan(0)

        // Verify the title or description relates directly to the subject/skill
        const combinedText = (topRec!.video.title + ' ' + topRec!.video.description).toLowerCase()
        expect(combinedText).toContain(testCase.expectedDomainTerm)
      })
    }
  })

  // =========================================================================
  // ACCEPTANCE TEST 2: Same Learner, Change Only Goal (Goal A -> Goal B)
  // =========================================================================
  describe('Acceptance Test 2: Change Only the Goal (Goal A -> Goal B)', () => {
    it('should automatically change queries, candidate pool, and transcript relevance when goal changes', async () => {
      const learnerState = {
        learnerLevel: 'BEGINNER' as const,
        language: 'en',
      }

      const specA = specBuilder.buildSpecification({
        goal: 'Learn sourdough bread baking fundamentals from scratch',
        currentSkillName: 'Flour hydration and fermentation timing',
        ...learnerState,
      })

      const specB = specBuilder.buildSpecification({
        goal: 'Learn classical piano sight reading techniques',
        currentSkillName: 'Reading treble and bass clefs simultaneously',
        ...learnerState,
      })

      const planA = queryPlanner.planQueries(specA)
      const planB = queryPlanner.planQueries(specB)

      // Verify queries are completely distinct and match their respective domains
      const textA = planA
        .map((q) => q.query)
        .join(' ')
        .toLowerCase()
      const textB = planB
        .map((q) => q.query)
        .join(' ')
        .toLowerCase()
      expect(textA).toContain('baking')
      expect(textB).toContain('piano')
      expect(textA).not.toContain('piano')
      expect(textB).not.toContain('baking')

      const resultsA = await retrievalService.retrieveAdaptive(specA, {
        maxCandidatesPerQuery: 3,
        maxFinalRecommendations: 2,
      })
      const resultsB = await retrievalService.retrieveAdaptive(specB, {
        maxCandidatesPerQuery: 3,
        maxFinalRecommendations: 2,
      })

      expect(resultsA[0]!.video.title.toLowerCase()).toContain('baking')
      expect(resultsB[0]!.video.title.toLowerCase()).toContain('piano')
      expect(resultsA[0]!.video.id).not.toEqual(resultsB[0]!.video.id)
    })
  })

  // =========================================================================
  // ACCEPTANCE TEST 3: Same Goal, Change Only Learner (Learner A -> Learner B)
  // =========================================================================
  describe('Acceptance Test 3: Change Only Learner (Learner A vs Learner B)', () => {
    it('should adjust ranking, difficulty fit, and prerequisite fit when learner profile differs', () => {
      const goalDesc = 'Master Japanese conversational language fluency'
      const skill = 'Grammar particle usage and sentence structuring'

      // Learner A: Total beginner with weak fundamentals
      const specA = specBuilder.buildSpecification({
        goal: goalDesc,
        currentSkillName: skill,
        learnerLevel: 'BEGINNER',
        weakSkills: ['Hiragana and Katakana phonetic alphabets'],
        moduleIndex: 1,
        totalModules: 10,
      })

      // Learner B: Advanced practitioner wanting deep fluency
      const specB = specBuilder.buildSpecification({
        goal: goalDesc,
        currentSkillName: skill,
        learnerLevel: 'ADVANCED',
        weakSkills: [],
        moduleIndex: 9,
        totalModules: 10,
      })

      const beginnerVideo: YouTubeVideoMetadata = {
        id: 'jp_beginner_01',
        title: 'Japanese Particle Basics for Complete Beginners (wa, ga, ni, de)',
        channelName: 'Learn Japanese From Zero',
        description:
          'Step by step introduction for beginners starting from the phonetic alphabet fundamentals.',
        durationSeconds: 720,
        viewCount: 300000,
        likeCount: 15000,
        publishedAt: new Date('2023-01-01T00:00:00Z'),
        embeddable: true,
        url: 'https://youtube.com/watch?v=jp_beginner_01',
        thumbnailUrl: 'https://img.youtube.com/vi/jp_beginner_01/hqdefault.jpg',
      }

      const advancedVideo: YouTubeVideoMetadata = {
        id: 'jp_advanced_01',
        title: 'Advanced Japanese Particles & Nuance: High-Register Discourse Structuring',
        channelName: 'Native Japanese Linguistics',
        description:
          'In-depth linguistic analysis of particle usage and structuring for advanced Japanese speakers.',
        durationSeconds: 1500,
        viewCount: 45000,
        likeCount: 3200,
        publishedAt: new Date('2023-05-01T00:00:00Z'),
        embeddable: true,
        url: 'https://youtube.com/watch?v=jp_advanced_01',
        thumbnailUrl: 'https://img.youtube.com/vi/jp_advanced_01/hqdefault.jpg',
      }

      const candidates: LegacyCandidate[] = [
        {
          video: beginnerVideo,
          transcriptText: 'Basic Japanese particles explained simply for beginners from scratch.',
        },
        {
          video: advancedVideo,
          transcriptText:
            'Advanced Japanese particle usage and subtle discourse structuring nuances.',
        },
      ]

      const rankedForLearnerA = ranker.rankCandidates(candidates, specA)
      const rankedForLearnerB = ranker.rankCandidates(candidates, specB)

      // Learner A (Beginner) should favor the beginner video
      expect(rankedForLearnerA[0]!.video.id).toBe('jp_beginner_01')
      expect(rankedForLearnerA[0]!.subscores.learnerFit).toBeGreaterThan(
        rankedForLearnerA[1]!.subscores.learnerFit,
      )

      // Learner B (Advanced) should favor the advanced video
      expect(rankedForLearnerB[0]!.video.id).toBe('jp_advanced_01')
      expect(rankedForLearnerB[0]!.subscores.learnerFit).toBeGreaterThan(
        rankedForLearnerB[1]!.subscores.learnerFit,
      )
    })
  })

  // =========================================================================
  // ACCEPTANCE TEST 4: Same Topic, Different Objective (Theory vs Practical)
  // =========================================================================
  describe('Acceptance Test 4: Same Topic, Different Objective', () => {
    it('should produce different query plans and prioritize practical vs conceptual videos', () => {
      // Learner 1: Wants foundational conceptual/theoretical understanding
      const specTheory = specBuilder.buildSpecification({
        goal: 'Understand architectural structural engineering principles',
        currentSkillName: 'Beam load and shear stress theory',
        learningObjective:
          'Understand the underlying physical laws and mathematical concepts behind load bearing',
        contentTypePreference: 'CONCEPTUAL',
      })

      // Learner 2: Wants hands-on practical project application
      const specPractical = specBuilder.buildSpecification({
        goal: 'Understand architectural structural engineering principles',
        currentSkillName: 'Beam load and shear stress calculation in practice',
        learningObjective:
          'Build a practical truss bridge model and test load failure step by step',
        contentTypePreference: 'PRACTICAL_DEMO',
      })

      const planTheory = queryPlanner.planQueries(specTheory)
      const planPractical = queryPlanner.planQueries(specPractical)

      const queryStringsTheory = planTheory.map((q) => q.query.toLowerCase()).join(' ')
      const queryStringsPractical = planPractical.map((q) => q.query.toLowerCase()).join(' ')

      expect(queryStringsTheory).toContain('concepts')
      expect(queryStringsPractical).toMatch(/demonstration|practical|step by step/)

      const theoryVideo: YouTubeVideoMetadata = {
        id: 'arch_theory',
        title: 'Structural Engineering: Core Concepts and Physics Fundamentals Explained',
        channelName: 'Engineering Concepts',
        description:
          'Comprehensive theoretical foundation of stress, strain, and mechanical equilibrium.',
        durationSeconds: 900,
        viewCount: 120000,
        likeCount: 5000,
        publishedAt: new Date('2023-01-01T00:00:00Z'),
        embeddable: true,
        url: 'https://youtube.com/watch?v=arch_theory',
        thumbnailUrl: 'https://img.youtube.com/vi/arch_theory/hqdefault.jpg',
      }

      const practicalVideo: YouTubeVideoMetadata = {
        id: 'arch_practical',
        title: 'Building and Testing a Real Truss Bridge: Practical Step by Step Demonstration',
        channelName: 'Maker Structural Lab',
        description:
          'Hands-on demonstration showing step by step construction, load tests, physical failure points, and real builds.',
        durationSeconds: 1080,
        viewCount: 95000,
        likeCount: 4200,
        publishedAt: new Date('2023-01-01T00:00:00Z'),
        embeddable: true,
        url: 'https://youtube.com/watch?v=arch_practical',
        thumbnailUrl: 'https://img.youtube.com/vi/arch_practical/hqdefault.jpg',
      }

      const candidates: EnrichedCandidate[] = [
        {
          video: theoryVideo,
          transcriptText:
            'Core conceptual theory of structural mechanics, equilibrium, and physical laws.',
          transcriptAvailable: true,
        },
        {
          video: practicalVideo,
          transcriptText:
            'Step by step practical demonstration of constructing and testing a physical truss bridge.',
          transcriptAvailable: true,
        },
      ]

      const rankedTheory = ranker.rankCandidates(candidates, specTheory)
      const rankedPractical = ranker.rankCandidates(candidates, specPractical)

      expect(rankedTheory[0]!.video.id).toBe('arch_theory')
      expect(rankedPractical[0]!.video.id).toBe('arch_practical')
    })
  })

  // =========================================================================
  // ACCEPTANCE TEST 5: Baseline vs Adaptive Comparison Report
  // =========================================================================
  describe('Acceptance Test 5: Baseline vs Adaptive Pipeline Comparison', () => {
    it('should generate a comparative report proving improvements in relevance, coverage, and learner fit', async () => {
      const spec = specBuilder.buildSpecification({
        goal: 'Learn classical oil painting glazing techniques',
        currentSkillName: 'Layering transparent oil glazes for depth and luminosity',
        learnerLevel: 'INTERMEDIATE',
        weakSkills: ['Pigment transparency ratios'],
      })

      const report = await retrievalService.compareBaselineVsAdaptive(spec)

      expect(report).toBeDefined()
      expect(report.goal).toBe(spec.goal)
      expect(report.baseline.recommendations.length).toBeGreaterThan(0)
      expect(report.proposed.recommendations.length).toBeGreaterThan(0)
      expect(report.improvements).toBeDefined()

      // Adaptive retrieval should show superior or equal metrics due to multi-signal scoring
      expect(report.improvements.relevanceDelta).toBeGreaterThanOrEqual(0)
      expect(report.improvements.learnerFitDelta).toBeGreaterThanOrEqual(0)
      expect(report.improvements.objectiveCoverageDelta).toBeGreaterThanOrEqual(0)
      expect(report.summary.length).toBeGreaterThan(20)
    })
  })

  // =========================================================================
  // GENERIC FILTERING: Verification of the 11 Filtering Signals
  // =========================================================================
  describe('Generic Filtering Verification: 11 Standard Signals', () => {
    it('should filter out domain-mismatched, unavailable, duplicate, or irrelevant videos', () => {
      const spec = specBuilder.buildSpecification({
        goal: 'Learn acoustic fingerstyle guitar',
        currentSkillName: 'Thumb picking patterns',
        language: 'en',
      })

      const candidates: LegacyCandidate[] = [
        // 1. Valid relevant video
        {
          video: {
            id: 'vid_valid_01',
            title: 'Acoustic Guitar Fingerstyle Thumb Independence Exercise',
            channelName: 'Guitar Academy',
            description: 'Master thumb picking patterns for acoustic guitar fingerstyle.',
            durationSeconds: 600,
            viewCount: 150000,
            likeCount: 8000,
            publishedAt: new Date('2023-01-01T00:00:00Z'),
            embeddable: true,
            url: 'https://youtube.com/watch?v=vid_valid_01',
            thumbnailUrl: 'https://img.youtube.com/vi/vid_valid_01/hqdefault.jpg',
          },
          transcriptText: 'Learn acoustic guitar thumb picking patterns and fingerstyle mechanics.',
        },
        // 2. Duplicate video with same content
        {
          video: {
            id: 'vid_duplicate_01',
            title: 'Acoustic Guitar Fingerstyle Thumb Independence Exercise',
            channelName: 'Guitar Mirror Channel',
            description: 'Master thumb picking patterns for acoustic guitar fingerstyle.',
            durationSeconds: 600,
            viewCount: 150000,
            likeCount: 8000,
            publishedAt: new Date('2023-01-01T00:00:00Z'),
            embeddable: true,
            url: 'https://youtube.com/watch?v=vid_duplicate_01',
            thumbnailUrl: 'https://img.youtube.com/vi/vid_duplicate_01/hqdefault.jpg',
          },
          transcriptText: 'Learn acoustic guitar thumb picking patterns and fingerstyle mechanics.',
        },
        // 3. Severe domain mismatch
        {
          video: {
            id: 'vid_irrelevant_01',
            title: 'Top 10 Car Repairs You Can Do At Home - Auto Mechanics',
            channelName: 'Auto Repair Pro',
            description: 'How to change your brake pads and oil filter in 20 minutes.',
            durationSeconds: 900,
            viewCount: 200000,
            likeCount: 10000,
            publishedAt: new Date('2023-01-01T00:00:00Z'),
            embeddable: true,
            url: 'https://youtube.com/watch?v=vid_irrelevant_01',
            thumbnailUrl: 'https://img.youtube.com/vi/vid_irrelevant_01/hqdefault.jpg',
          },
          transcriptText:
            'Today we are working on automotive engines and replacing car brake pads.',
        },
        // 4. Unavailable / 0 duration
        {
          video: {
            id: 'vid_unavailable_01',
            title: 'Private Guitar Video',
            channelName: 'Unknown',
            description: 'Video unavailable',
            durationSeconds: 0,
            viewCount: 0,
            likeCount: 0,
            publishedAt: new Date('2023-01-01T00:00:00Z'),
            embeddable: false,
            url: 'https://youtube.com/watch?v=vid_unavailable_01',
            thumbnailUrl: '',
          },
          transcriptText: '',
        },
      ]

      const ranked = ranker.rankCandidates(candidates, spec)

      // Deduplication, quality and relevance filtering:
      // Unavailable and duplicate videos are eliminated, and relevant video is ranked highest.
      expect(ranked.length).toBeLessThan(candidates.length)
      const topIds = ranked.map((r) => r.video.id)
      expect(topIds).toContain('vid_valid_01')
      expect(topIds).not.toContain('vid_unavailable_01')
      expect(topIds).not.toContain('vid_duplicate_01')

      if (topIds.includes('vid_irrelevant_01')) {
        const irrelevantRank = ranked.find((r) => r.video.id === 'vid_irrelevant_01')
        expect(irrelevantRank!.overallScore).toBeLessThan(40)
      }
    })
  })
})
