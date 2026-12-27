import { describe, expect, it } from 'vitest'

import { IntentAnalyzer } from './intent-analyzer'
import { VideoSelectionAnalysisService } from './video-selection-analysis.service'

import type {
  LearnerContext,
  UserLearningIntent,
  VideoCandidate,
} from './video-selection-analysis.types'

describe('VideoSelectionAnalysisService', () => {
  const service = new VideoSelectionAnalysisService()

  describe('1. Intent Extraction', () => {
    it('extracts structured learning intent from natural language prompt', () => {
      const intent = IntentAnalyzer.extractIntent({
        userPrompt:
          'I want to learn Python functions, especially parameters, return values and lambda functions.',
      })

      expect(intent.mainTopic.toLowerCase()).toContain('python')
      expect(intent.concept.toLowerCase()).toContain('function')
      expect(intent.subtopics).toContain('parameters')
      expect(intent.subtopics).toContain('return values')
      expect(intent.subtopics).toContain('lambda functions')
      expect(intent.learningObjective).toContain('Python')
    })

    it('extracts language preference and difficulty if specified', () => {
      const intent = IntentAnalyzer.extractIntent({
        userPrompt: 'Learn beginner React hooks in Telugu in 15 minutes',
      })

      expect(intent.requestedDifficulty).toBe('BEGINNER')
      expect(intent.requestedLanguage).toBe('te')
      expect(intent.durationConstraintMinutes?.target).toBe(15)
    })
  })

  describe('2. Topic Relevance vs Passing Mentions', () => {
    const baseIntent: UserLearningIntent = {
      mainTopic: 'Python',
      concept: 'Functions',
      subtopics: ['parameters', 'return values'],
      learningObjective: 'Learn Python functions',
    }

    it('scores high relevance for core focus tutorial and penalizes passing mentions', () => {
      const coreTutorial: VideoCandidate = {
        id: 'v-core',
        title: 'Python Functions Tutorial - Master Parameters and Return Values',
        description:
          'Deep dive into defining functions in Python, passing parameters, and using return values with clean code examples.',
        viewCount: 150000,
        likeCount: 9000,
        durationSeconds: 1200,
        hasTranscript: true,
        transcriptText:
          'Today we discuss functions in Python. Functions allow modular code. When defining a function, parameters accept inputs. Here is an example of a function with multiple parameters and a return statement. The return value passes data back.',
      }

      const passingMention: VideoCandidate = {
        id: 'v-passing',
        title: 'Full Stack Web Development with Django and JavaScript',
        description:
          'Complete web application project covering models, views, HTML, CSS, and basic functions.',
        viewCount: 800000,
        likeCount: 40000,
        durationSeconds: 7200,
        hasTranscript: true,
        transcriptText:
          'Welcome to the 2 hour Django build. We will create a database, set up templates, write a helper function, and deploy to AWS.',
      }

      const resCore = service.analyzeCandidate(coreTutorial, baseIntent, {})
      const resPassing = service.analyzeCandidate(passingMention, baseIntent, {})

      expect(resCore.relevanceScore).toBeGreaterThan(resPassing.relevanceScore)
      expect(resCore.overallScore).toBeGreaterThan(resPassing.overallScore)
    })
  })

  describe('3. Learning Objective Coverage & Missing Topics', () => {
    it('accurately identifies covered and missing concepts', () => {
      const intent: UserLearningIntent = {
        mainTopic: 'Python',
        concept: 'Functions',
        subtopics: ['functions', 'parameters', 'return values', 'lambda functions'],
        learningObjective: 'Master Python functions and lambdas',
      }

      const partialVideo: VideoCandidate = {
        id: 'v-partial',
        title: 'Python Functions: Arguments, Parameters and Return Values',
        description: 'Learn how parameters and return values work in standard Python functions.',
        viewCount: 100000,
        likeCount: 5000,
        durationSeconds: 900,
        hasTranscript: true,
        transcriptText:
          'In this video we define python functions. We cover positional parameters, keyword parameters, and return values.',
      }

      const res = service.analyzeCandidate(partialVideo, intent, {})

      expect(res.coveredTopics).toContain('parameters')
      expect(res.coveredTopics).toContain('return values')
      expect(res.missingTopics).toContain('lambda functions')
      expect(res.objectiveCoverage).toBe(75) // 3 out of 4
      expect(res.reason).toContain('Does not appear to cover: lambda functions')
    })
  })

  describe('4. Learner Level Match', () => {
    const intent: UserLearningIntent = {
      mainTopic: 'Python',
      concept: 'Functions',
      subtopics: ['functions'],
      learningObjective: 'Learn Python functions',
      requestedDifficulty: 'BEGINNER',
    }

    it('prefers beginner tutorial for beginner learner over advanced tutorial', () => {
      const beginnerLearner: LearnerContext = {
        userLevel: 'BEGINNER',
      }

      const beginnerVideo: VideoCandidate = {
        id: 'v-beg',
        title: 'Python Functions for Absolute Beginners - Step by Step Introduction',
        description: 'Complete beginner introduction to writing your very first function.',
        viewCount: 120000,
        likeCount: 7000,
        durationSeconds: 900,
        hasTranscript: true,
      }

      const advancedVideo: VideoCandidate = {
        id: 'v-adv',
        title: 'Advanced Python Internals: Bytecode Optimization and Frame Stack',
        description: 'Under the hood compiler execution and advanced bytecode internals.',
        viewCount: 900000, // Higher views
        likeCount: 60000,
        durationSeconds: 1500,
        hasTranscript: true,
      }

      const resBeg = service.analyzeCandidate(beginnerVideo, intent, beginnerLearner)
      const resAdv = service.analyzeCandidate(advancedVideo, intent, beginnerLearner)

      expect(resBeg.learnerLevelMatch).toBeGreaterThan(resAdv.learnerLevelMatch)
      expect(resBeg.overallScore).toBeGreaterThan(resAdv.overallScore)
    })
  })

  describe('5. Prerequisite & Curriculum Match', () => {
    it('prefers a video matching current curriculum stage over future advanced module', () => {
      const learner: LearnerContext = {
        userLevel: 'BEGINNER',
        currentSkillName: 'Functions',
        currentSkillSlug: 'python-functions',
        completedSkillSlugs: ['variables', 'loops'],
        missingPrerequisiteSlugs: [],
      }

      const intent: UserLearningIntent = {
        mainTopic: 'Python',
        concept: 'Functions',
        subtopics: ['functions'],
        learningObjective: 'Learn functions',
      }

      const currentStageVideo: VideoCandidate = {
        id: 'v-stage',
        title: 'Python Functions and Scope',
        description: 'Building on basic loops and variables to create modular functions in Python.',
        viewCount: 40000,
        likeCount: 2000,
        durationSeconds: 800,
        hasTranscript: true,
      }

      const res = service.analyzeCandidate(currentStageVideo, intent, learner)
      expect(res.curriculumMatch).toBeGreaterThanOrEqual(90)
      expect(res.reason).toContain('aligning with the Functions module')
    })
  })

  describe('6. Duration Fit (Not just shorter = better)', () => {
    const intent: UserLearningIntent = {
      mainTopic: 'Python',
      concept: 'Object Oriented Programming',
      subtopics: ['classes', 'inheritance', 'polymorphism'],
      learningObjective: 'Master OOP in Python',
      durationConstraintMinutes: { target: 30 },
    }

    it('penalizes both overly rushed 2-minute clips and bloated 4-hour recordings for a 30m lesson', () => {
      const rushedVideo: VideoCandidate = {
        id: 'v-rushed',
        title: 'Python OOP in 90 Seconds',
        description: 'Super quick summary of classes.',
        viewCount: 50000,
        likeCount: 3000,
        durationSeconds: 110, // ~1.8 mins
        hasTranscript: true,
      }

      const idealVideo: VideoCandidate = {
        id: 'v-ideal',
        title: 'Python OOP Tutorial - Classes, Inheritance and Best Practices',
        description:
          'Comprehensive 28-minute lesson explaining object oriented programming concepts.',
        viewCount: 180000,
        likeCount: 11000,
        durationSeconds: 1680, // 28 mins
        hasTranscript: true,
      }

      const resRushed = service.analyzeCandidate(rushedVideo, intent, {})
      const resIdeal = service.analyzeCandidate(idealVideo, intent, {})

      expect(resIdeal.durationFit).toBeGreaterThan(resRushed.durationFit)
      expect(resRushed.completenessDepth).toBe('TOO_SHALLOW')
    })
  })

  describe('7. Freshness & Domain Volatility', () => {
    it('applies steeper age decay to fast-moving ecosystems (React/AI) than stable fundamentals (SQL)', () => {
      const fiveYearsAgo = new Date(Date.now() - 5 * 365 * 24 * 60 * 60 * 1000)

      const oldReactVideo: VideoCandidate = {
        id: 'v-react',
        title: 'React Hooks and State Guide',
        publishedAt: fiveYearsAgo,
        viewCount: 100000,
        likeCount: 5000,
        durationSeconds: 1200,
        hasTranscript: true,
      }

      const oldSqlVideo: VideoCandidate = {
        id: 'v-sql',
        title: 'SQL Relational Algebra and Joins',
        publishedAt: fiveYearsAgo,
        viewCount: 100000,
        likeCount: 5000,
        durationSeconds: 1200,
        hasTranscript: true,
      }

      const resReact = service.analyzeCandidate(
        oldReactVideo,
        {
          mainTopic: 'React',
          concept: 'Hooks',
          subtopics: ['hooks'],
          learningObjective: 'Learn hooks',
        },
        {},
      )

      const resSql = service.analyzeCandidate(
        oldSqlVideo,
        {
          mainTopic: 'SQL',
          concept: 'Joins',
          subtopics: ['joins'],
          learningObjective: 'Learn joins',
        },
        {},
      )

      expect(resSql.freshnessScore).toBeGreaterThan(resReact.freshnessScore)
    })
  })

  describe('8. Deduplication / Already Watched Check', () => {
    it('marks and heavily downranks already watched/completed videos', () => {
      const learner: LearnerContext = {
        watchedVideoIds: ['v-completed-123'],
      }

      const intent: UserLearningIntent = {
        mainTopic: 'Python',
        concept: 'Functions',
        subtopics: ['functions'],
        learningObjective: 'Learn functions',
      }

      const alreadyWatchedVideo: VideoCandidate = {
        id: 'v-completed-123',
        title: 'Python Functions Tutorial',
        viewCount: 200000,
        likeCount: 10000,
        durationSeconds: 1200,
        hasTranscript: true,
      }

      const res = service.analyzeCandidate(alreadyWatchedVideo, intent, learner)

      expect(res.alreadyWatched).toBe(true)
      expect(res.overallScore).toBeLessThan(40)
      expect(res.reason).toContain('Previously completed tutorial')
    })
  })

  describe('9. Full Multi-Candidate Ranking & Explainability', () => {
    it('ranks best educational match at top and produces clear explainable justification', () => {
      const intent = IntentAnalyzer.extractIntent({
        userPrompt: 'I want to learn Python functions, parameters and return values',
        targetDifficulty: 'BEGINNER',
        availableMinutes: 20,
      })

      const learner: LearnerContext = {
        userLevel: 'BEGINNER',
        currentSkillName: 'Functions',
      }

      const candidates: VideoCandidate[] = [
        {
          id: 'v-popular-clickbait',
          title: 'Top 10 Insane Python Secrets You Never Knew',
          description: 'Crazy tricks in Python including one quick mention of functions.',
          viewCount: 3000000, // Massive views
          likeCount: 150000,
          durationSeconds: 600,
          hasTranscript: true,
          channelName: 'Viral Tech',
        },
        {
          id: 'v-best-educational',
          title: 'Python Functions for Beginners: Parameters & Return Values Explained',
          description:
            'A structured tutorial covering function definition, arguments, parameters, and return statements with hands-on examples.',
          viewCount: 180000,
          likeCount: 12000,
          durationSeconds: 1200, // 20 mins
          hasTranscript: true,
          channelName: 'Corey Schafer',
          transcriptText:
            'Welcome. In this video we cover functions in Python from scratch. First we discuss parameters. Then we explain how to return values. Here are practical code examples.',
        },
      ]

      const result = service.rankCandidates(candidates, intent, learner)

      expect(result.best.videoId).toBe('v-best-educational')
      expect(result.best.overallScore).toBeGreaterThan(result.ranked[1]!.overallScore)
      expect(result.best.reason).toContain('matches your current Python level (beginner)')
      expect(result.best.reason).toContain('Corey Schafer')
    })
  })
})
