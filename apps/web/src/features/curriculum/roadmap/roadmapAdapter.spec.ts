import { describe, expect, it } from 'vitest'

import { CANONICAL_FULLSTACK_ROADMAP, roadmapService } from '../../../services/roadmap.service'

import { convertRoadmapToTrack, convertTrackToGraphPayload } from './roadmapAdapter'

describe('roadmapAdapter', () => {
  it('converts an ApiRoadmap into a visual RoadmapTrack with snake coordinates', () => {
    const track = convertRoadmapToTrack(CANONICAL_FULLSTACK_ROADMAP)

    expect(track.id).toBe(CANONICAL_FULLSTACK_ROADMAP.id)
    expect(track.title).toBe('Full Stack Web Development')
    expect(track.modules.length).toBe(11)

    // Check first 3 modules (Row 0: Left to Right)
    expect(track.modules[0]?.title).toBe('HTML')
    expect(track.modules[0]?.iconType).toBe('html')
    expect(track.modules[0]?.position.x).toBe(80)
    expect(track.modules[0]?.position.y).toBe(100)

    expect(track.modules[1]?.title).toBe('CSS')
    expect(track.modules[1]?.iconType).toBe('css')
    expect(track.modules[1]?.position.x).toBe(420)
    expect(track.modules[1]?.position.y).toBe(125)

    expect(track.modules[2]?.title).toBe('JavaScript')
    expect(track.modules[2]?.iconType).toBe('javascript')
    expect(track.modules[2]?.position.x).toBe(760)

    // Check module 4 (Row 1: Right to Left)
    expect(track.modules[3]?.title).toBe('Git & GitHub')
    expect(track.modules[3]?.iconType).toBe('git')
    expect(track.modules[3]?.position.x).toBe(760)

    // Check module 5 (Row 1: moving left)
    expect(track.modules[4]?.title).toBe('React')
    expect(track.modules[4]?.iconType).toBe('react')
    expect(track.modules[4]?.position.x).toBe(420)

    // Check module 6 (Row 1: moving left to end of row)
    expect(track.modules[5]?.title).toBe('Node.js')
    expect(track.modules[5]?.iconType).toBe('node')
    expect(track.modules[5]?.position.x).toBe(80)

    // Check full stack technologies are recognized
    expect(track.modules[6]?.iconType).toBe('express')
    expect(track.modules[7]?.iconType).toBe('database')
    expect(track.modules[8]?.iconType).toBe('auth')
    expect(track.modules[9]?.iconType).toBe('deployment')
    expect(track.modules[10]?.iconType).toBe('project')
  })

  it('connects sequential modules with prerequisites and nextModules', () => {
    const track = convertRoadmapToTrack(CANONICAL_FULLSTACK_ROADMAP)

    // Module 0 has no prerequisites, leads to module 1
    expect(track.modules[0]?.prerequisites).toEqual([])
    expect(track.modules[0]?.nextModules).toEqual([track.modules[1]?.id])

    // Module 1 depends on module 0, leads to module 2
    expect(track.modules[1]?.prerequisites).toEqual([track.modules[0]?.id])
    expect(track.modules[1]?.nextModules).toEqual([track.modules[2]?.id])

    // Last module has no nextModules
    const last = track.modules[track.modules.length - 1]
    expect(last?.nextModules).toEqual([])
  })

  it('converts a RoadmapTrack into a PersonalizedGraphPayload for DAG and Linked List views', () => {
    const track = convertRoadmapToTrack(CANONICAL_FULLSTACK_ROADMAP)
    const payload = convertTrackToGraphPayload(track)

    expect(payload.nodes.length).toBe(11)
    expect(payload.edges.length).toBe(10)
    expect(payload.domain).toBe(track.category)
    expect(payload.stats.totalSkills).toBe(11)

    // Verify first node properties
    const firstNode = payload.nodes[0]
    expect(firstNode?.name).toBe('HTML')
    expect(firstNode?.isUnlocked).toBe(true)
    expect(firstNode?.status).toBe('LEARNING')

    // Verify edge relationships
    expect(payload.edges[0]?.source).toBe('fswd-html')
    expect(payload.edges[0]?.target).toBe('fswd-css')
    expect(payload.edges[0]?.relationshipType).toBe('PREREQUISITE')
  })
})

describe('roadmapService', () => {
  it('manages active roadmap ID in storage', () => {
    roadmapService.setActiveRoadmapId('test-roadmap-123')
    expect(roadmapService.getActiveRoadmapId()).toBe('test-roadmap-123')
  })

  it('creates full stack curriculum dynamically when requested', () => {
    const custom = roadmapService.createCurriculumForGoal('Full Stack Web Development')
    expect(custom.title).toBe('Full Stack Web Development')
    expect(custom.modules.length).toBe(11)

    const saved = roadmapService.getSavedCustomRoadmaps()
    expect(saved.some((r) => r.id === custom.id)).toBe(true)
    expect(roadmapService.getActiveRoadmapId()).toBe(custom.id)
  })

  it('creates comprehensive Android developer curriculum dynamically (not 6 generic modules)', () => {
    const custom = roadmapService.createCurriculumForGoal('how to become an android developer')
    expect(custom.title.toLowerCase()).toContain('android')
    expect(custom.domain).toContain('Android')
    // Must be 11 in-depth, production-ready modules, NOT the shallow 6-module fallback
    expect(custom.modules.length).toBe(11)

    const moduleTitles = custom.modules.map((m) => m.title)
    expect(moduleTitles).toContain('Kotlin Fundamentals, Null Safety & Idiomatic Syntax')
    expect(moduleTitles).toContain('Android Studio, Gradle & Jetpack Compose Fundamentals')
    expect(moduleTitles).toContain('Component Lifecycle, ViewModels & StateFlow Management')
    expect(moduleTitles).toContain('Jetpack Navigation, Backstack & Screen Transitions')
    expect(moduleTitles).toContain('Local Data Persistence with Room Database & DataStore')
    expect(moduleTitles).toContain('REST API Integration, Retrofit & Serialization')
    expect(moduleTitles).toContain('Kotlin Coroutines, Dispatchers & Structured Concurrency')
    expect(moduleTitles).toContain('Dependency Injection with Dagger Hilt')
    expect(moduleTitles).toContain('Background Work Processing with WorkManager')
    expect(moduleTitles).toContain('Unit Testing, MockK & Compose UI Testing')
    expect(moduleTitles).toContain('Production Architecture, Security & Play Store Release')

    // Verify each module contains multiple deep topics and items
    for (const mod of custom.modules) {
      expect(mod.items?.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('creates comprehensive RAG developer curriculum dynamically (not 6 generic modules)', () => {
    const custom = roadmapService.createCurriculumForGoal('RAG developer')
    expect(custom.title.toLowerCase()).toContain('rag')
    expect(custom.domain).toContain('RAG')
    // Must be 11 in-depth, production-ready modules, NOT the shallow 6-module fallback
    expect(custom.modules.length).toBe(11)

    const moduleTitles = custom.modules.map((m) => m.title)
    expect(moduleTitles).toContain('Python for AI Engineering, Typing & Async Pipelines')
    expect(moduleTitles).toContain('LLM Foundations, Prompt Engineering & Structured Outputs')
    expect(moduleTitles).toContain('Vector Embeddings & High-Dimensional Similarity Math')
    expect(moduleTitles).toContain('Vector Databases, Indexing Algorithms & pgvector')
    expect(moduleTitles).toContain('Document Ingestion, Parsing & Semantic Chunking')
    expect(moduleTitles).toContain('Advanced Retrieval, Multi-Query & HyDE Strategies')
    expect(moduleTitles).toContain('Re-Ranking Models & Hybrid Search (Dense + Sparse BM25)')
    expect(moduleTitles).toContain('RAG Orchestration Frameworks (LangChain & LlamaIndex)')
    expect(moduleTitles).toContain('Agentic RAG, Tool Calling & Self-Corrective Retrieval')
    expect(moduleTitles).toContain('RAG Evaluation, Hallucination Auditing & Tracing')
    expect(moduleTitles).toContain('Production Deployment, Semantic Caching & Streaming')

    // Verify each module has video, article, exercise, quiz
    for (const mod of custom.modules) {
      expect(mod.items?.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('ensures even novel/unseen goals produce at least 10 comprehensive modules (not just 6)', () => {
    const custom = roadmapService.createCurriculumForGoal('drone pilot navigation')
    // Must produce robust 10-module general progression
    expect(custom.modules.length).toBe(10)
  })
})
