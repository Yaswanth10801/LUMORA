import { describe, expect, it } from 'vitest'
import { convertRoadmapToTrack, convertTrackToGraphPayload } from './roadmapAdapter'
import { CANONICAL_FULLSTACK_ROADMAP, roadmapService } from '../../../services/roadmap.service'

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
})
