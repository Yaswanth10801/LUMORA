import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  Connection,
  Edge,
  MarkerType,
  BackgroundVariant,
  NodeTypes,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import {
  GitFork,
  Sparkles,
  Search,
  CheckCircle2,
  Map as MapIcon,
  Trash2,
  AlertCircle,
  ArrowRight,
  ChevronRight,
} from 'lucide-react'
import {
  PersonalizedSkillNode,
  PersonalizedGraphPayload,
  skillGraphService,
} from '../../services/skill-graph.service'
import { SkillCustomNode, SkillNodeType } from './SkillCustomNode'
import { RecommendationWidget } from './RecommendationWidget'
import { WeakTopicsWidget } from './WeakTopicsWidget'
import { SkillNodeModal } from './SkillNodeModal'
import { GenerateGraphModal } from './GenerateGraphModal'
import {
  RoadmapInteractiveCanvas,
  convertRoadmapToTrack,
  convertTrackToGraphPayload,
  RoadmapTrack,
} from './roadmap'
import { roadmapService } from '../../services/roadmap.service'

const nodeTypes: NodeTypes = {
  skillNode: SkillCustomNode,
}

type ViewMode = 'JOURNEY' | 'LINKED_LIST' | 'GRAPH' | 'ROADMAP'

export function SkillGraphPage() {
  const navigate = useNavigate()
  const { roadmapId: paramRoadmapId } = useParams<{ roadmapId?: string }>()
  const [searchParams] = useSearchParams()
  const queryRoadmapId = searchParams.get('roadmapId')
  const effectiveRoadmapId = paramRoadmapId || queryRoadmapId || roadmapService.getActiveRoadmapId()

  const [currentTrack, setCurrentTrack] = useState<RoadmapTrack | null>(null)
  const [data, setData] = useState<PersonalizedGraphPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'MASTERED' | 'LOCKED'>(
    'ALL',
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('JOURNEY')
  const [selectedSkill, setSelectedSkill] = useState<PersonalizedSkillNode | null>(null)
  const [isAiModalOpen, setIsAiModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<{
    text: string
    type: 'success' | 'error'
  } | null>(null)

  // Edge to delete modal
  const [edgeToDelete, setEdgeToDelete] = useState<Edge | null>(null)

  // ReactFlow Nodes & Edges State
  const [nodes, setNodes, onNodesChange] = useNodesState<SkillNodeType>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type })
    setTimeout(() => {
      setToastMessage(null)
    }, 4000)
  }

  const handleTrackChange = useCallback((track: RoadmapTrack) => {
    setCurrentTrack(track)
    const payload = convertTrackToGraphPayload(track)
    setData(payload)
  }, [])

  const fetchGraph = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const targetId = effectiveRoadmapId || roadmapService.getActiveRoadmapId()
      if (targetId) {
        const rm = await roadmapService.getRoadmap(targetId)
        if (rm && rm.modules && rm.modules.length > 0) {
          const track = convertRoadmapToTrack(rm)
          setCurrentTrack(track)
          const payload = convertTrackToGraphPayload(track)
          setData(payload)
          setLoading(false)
          return
        }
      }

      const domainParam = selectedDomain === 'ALL' ? undefined : selectedDomain
      const res = await skillGraphService.getPersonalizedGraph(domainParam)
      setData(res)
    } catch (err) {
      console.error('Failed to load skill graph:', err)
      setError(err instanceof Error ? err.message : 'Failed to load graph')
    } finally {
      setLoading(false)
    }
  }, [effectiveRoadmapId, selectedDomain])

  useEffect(() => {
    void fetchGraph()
  }, [fetchGraph])

  // Extract distinct domains
  const domains = useMemo(() => {
    if (!data) return []
    const set = new Set<string>()
    data.nodes.forEach((n) => {
      if (n.domain) set.add(n.domain)
    })
    return Array.from(set)
  }, [data])

  // Compute Topological & Linked List Layout for ReactFlow Nodes
  useEffect(() => {
    if (!data) return

    const nodeMap = new Map<string, PersonalizedSkillNode>()
    data.nodes.forEach((n) => nodeMap.set(n.slug, n))

    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()
    data.nodes.forEach((n) => {
      inDegree.set(n.slug, 0)
      adj.set(n.slug, [])
    })

    data.edges.forEach((e) => {
      if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
        adj.get(e.source)?.push(e.target)
        inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1)
      }
    })

    // Topological sort queue
    const rankMap = new Map<string, number>()
    const topologicalOrder: string[] = []
    const queue: string[] = []

    inDegree.forEach((deg, slug) => {
      if (deg === 0) {
        rankMap.set(slug, 0)
        queue.push(slug)
      }
    })

    while (queue.length > 0) {
      const curr = queue.shift()!
      topologicalOrder.push(curr)
      const currRank = rankMap.get(curr) ?? 0
      const neighbors = adj.get(curr) ?? []
      for (const nxt of neighbors) {
        const nxtRank = Math.max(rankMap.get(nxt) ?? 0, currRank + 1)
        rankMap.set(nxt, nxtRank)
        const updatedIn = (inDegree.get(nxt) ?? 1) - 1
        inDegree.set(nxt, updatedIn)
        if (updatedIn === 0) {
          queue.push(nxt)
        }
      }
    }

    // Append any isolated nodes
    data.nodes.forEach((n) => {
      if (!topologicalOrder.includes(n.slug)) {
        topologicalOrder.push(n.slug)
        rankMap.set(n.slug, 0)
      }
    })

    // Filter by search and status
    const q = searchQuery.toLowerCase().trim()
    const rfNodes: SkillNodeType[] = []

    if (viewMode === 'LINKED_LIST') {
      // LINKED LIST CHAIN LAYOUT:
      // Form a clean, readable snake/linear pipeline of linked concept boxes (3 columns per row)
      const COLS_PER_ROW = 3
      topologicalOrder.forEach((slug, idx) => {
        const skill = nodeMap.get(slug)
        if (!skill) return

        const matchesQuery =
          !q ||
          skill.name.toLowerCase().includes(q) ||
          skill.slug.toLowerCase().includes(q) ||
          skill.subject.toLowerCase().includes(q)

        const matchesStatus =
          statusFilter === 'ALL' ||
          (statusFilter === 'AVAILABLE' && skill.isUnlocked && skill.status !== 'MASTERED') ||
          (statusFilter === 'MASTERED' &&
            (skill.status === 'MASTERED' || skill.status === 'PROFICIENT')) ||
          (statusFilter === 'LOCKED' && !skill.isUnlocked)

        if (!matchesQuery || !matchesStatus) return

        const row = Math.floor(idx / COLS_PER_ROW)
        const colInRow = idx % COLS_PER_ROW
        // Alternating snake direction for neat connected flow
        const col = row % 2 === 0 ? colInRow : COLS_PER_ROW - 1 - colInRow

        const x = 80 + col * 360
        const y = 80 + row * 260

        rfNodes.push({
          id: skill.slug,
          type: 'skillNode',
          position: { x, y },
          data: {
            skill: {
              ...skill,
              nodeIndex: idx,
              isHead: idx === 0,
              isTail: idx === topologicalOrder.length - 1,
              isCurrentRecommendation: data.nextRecommendedSkill?.slug === skill.slug,
            },
          },
        })
      })
    } else {
      // DAG CANVAS NETWORK LAYOUT: Group by rank
      const rankBuckets = new Map<number, PersonalizedSkillNode[]>()
      data.nodes.forEach((node) => {
        const rank = rankMap.get(node.slug) ?? 0
        if (!rankBuckets.has(rank)) rankBuckets.set(rank, [])
        rankBuckets.get(rank)?.push(node)
      })

      let globalIdx = 0
      rankBuckets.forEach((bucket, rank) => {
        bucket.forEach((skill, rowIdx) => {
          const matchesQuery =
            !q ||
            skill.name.toLowerCase().includes(q) ||
            skill.slug.toLowerCase().includes(q) ||
            skill.subject.toLowerCase().includes(q)

          const matchesStatus =
            statusFilter === 'ALL' ||
            (statusFilter === 'AVAILABLE' && skill.isUnlocked && skill.status !== 'MASTERED') ||
            (statusFilter === 'MASTERED' &&
              (skill.status === 'MASTERED' || skill.status === 'PROFICIENT')) ||
            (statusFilter === 'LOCKED' && !skill.isUnlocked)

          if (!matchesQuery || !matchesStatus) return

          const x = 80 + rank * 350
          const y = 80 + rowIdx * 250

          rfNodes.push({
            id: skill.slug,
            type: 'skillNode',
            position: { x, y },
            data: {
              skill: {
                ...skill,
                nodeIndex: globalIdx++,
                isCurrentRecommendation: data.nextRecommendedSkill?.slug === skill.slug,
              },
            },
          })
        })
      })
    }

    // Build Distinctive Linked-List Connecting Edges with Bold Animated Arrows
    const existingNodeIds = new Set(rfNodes.map((n) => n.id))
    let rfEdges: Edge[] = []

    if (viewMode === 'LINKED_LIST') {
      const createdPairs = new Set<string>()

      // 1. Explicit prerequisite edges
      data.edges.forEach((e) => {
        if (existingNodeIds.has(e.source) && existingNodeIds.has(e.target)) {
          const pairKey = `${e.source}->${e.target}`
          createdPairs.add(pairKey)
          rfEdges.push({
            id: e.id || pairKey,
            source: e.source,
            target: e.target,
            type: 'smoothstep',
            animated: true,
            style: {
              stroke: 'rgb(var(--bg-brand-primary))',
              strokeWidth: 2.5,
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: 'rgb(var(--bg-brand-primary))',
              width: 18,
              height: 18,
            },
          })
        }
      })

      // 2. Sequential Linked List Pointers between consecutive nodes if not already connected
      for (let i = 0; i < topologicalOrder.length - 1; i++) {
        const curr = topologicalOrder[i]
        const nxt = topologicalOrder[i + 1]
        if (!curr || !nxt) continue
        const pairKey = `${curr}->${nxt}`
        if (existingNodeIds.has(curr) && existingNodeIds.has(nxt) && !createdPairs.has(pairKey)) {
          rfEdges.push({
            id: `ll-pointer-${curr}->${nxt}`,
            source: curr,
            target: nxt,
            type: 'smoothstep',
            animated: true,
            style: {
              stroke: 'rgb(var(--border-strong))',
              strokeWidth: 2,
              strokeDasharray: '5,5',
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: 'rgb(var(--border-strong))',
              width: 16,
              height: 16,
            },
          })
        }
      }
    } else {
      // Standard DAG Network edges
      rfEdges = data.edges
        .filter((e) => existingNodeIds.has(e.source) && existingNodeIds.has(e.target))
        .map((e) => ({
          id: e.id || `${e.source}->${e.target}`,
          source: e.source,
          target: e.target,
          type: 'smoothstep',
          animated: true,
          style: {
            stroke: 'rgb(var(--bg-brand-primary))',
            strokeWidth: 2.5,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: 'rgb(var(--bg-brand-primary))',
            width: 18,
            height: 18,
          },
        }))
    }

    setNodes(rfNodes)
    setEdges(rfEdges)
  }, [data, searchQuery, statusFilter, viewMode, setNodes, setEdges])

  // Handle Drag-and-Drop Node Connection (Prerequisite creation)
  const onConnect = useCallback(
    async (params: Connection) => {
      if (!params.source || !params.target) return
      if (params.source === params.target) {
        showToast('Cannot link a skill to itself', 'error')
        return
      }

      try {
        await skillGraphService.createRelationship(params.source, params.target)
        showToast(`Linked prerequisite: ${params.source} → ${params.target}`)
        await fetchGraph()
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to connect skills', 'error')
      }
    },
    [fetchGraph],
  )

  // Handle Edge Click (Delete Dependency)
  const onEdgeClick = useCallback((_: React.MouseEvent, edge: Edge) => {
    setEdgeToDelete(edge)
  }, [])

  const confirmDeleteEdge = async () => {
    if (!edgeToDelete || !edgeToDelete.source || !edgeToDelete.target) return
    try {
      const deletePayload: { id?: string; source?: string; target?: string } = {
        source: edgeToDelete.source,
        target: edgeToDelete.target,
      }
      if (!edgeToDelete.id.includes('->') && !edgeToDelete.id.includes('ll-pointer')) {
        deletePayload.id = edgeToDelete.id
      }

      await skillGraphService.deleteRelationship(deletePayload)
      showToast('Prerequisite connection removed')
      setEdgeToDelete(null)
      await fetchGraph()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete connection', 'error')
    }
  }

  // Handle Node Click
  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: SkillNodeType) => {
      const found = data?.nodes.find((n) => n.slug === node.id)
      if (found) setSelectedSkill(found)
    },
    [data],
  )

  const handleStartLearning = (_skill?: PersonalizedSkillNode) => {
    const targetId = currentTrack?.id || effectiveRoadmapId || 'demo-roadmap-1'
    navigate(`/learn/${targetId}`)
  }

  if (viewMode === 'JOURNEY') {
    return (
      <RoadmapInteractiveCanvas
        currentViewMode={viewMode}
        onSwitchViewMode={(mode) => setViewMode(mode)}
        roadmapId={effectiveRoadmapId || undefined}
        onTrackChange={handleTrackChange}
      />
    )
  }

  return (
    <div
      className="flex flex-col h-full min-h-[calc(100vh-4rem)] relative"
      style={{ backgroundColor: 'rgb(var(--bg-canvas))' }}
    >
      {/* Toast notification */}
      {toastMessage && (
        <div
          className="fixed top-6 right-6 z-50 p-4 rounded-xl shadow-xl flex items-center gap-3 animate-in slide-in-from-top duration-300"
          style={{
            backgroundColor:
              toastMessage.type === 'success'
                ? 'rgb(var(--bg-surface))'
                : 'rgb(var(--bg-danger-subtle))',
            color:
              toastMessage.type === 'success'
                ? 'rgb(var(--text-primary))'
                : 'rgb(var(--text-danger))',
            border: `1px solid ${
              toastMessage.type === 'success'
                ? 'rgb(var(--border-subtle))'
                : 'rgb(var(--border-danger))'
            }`,
          }}
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5" style={{ color: 'rgb(var(--text-success))' }} />
          ) : (
            <AlertCircle className="w-5 h-5" style={{ color: 'rgb(var(--text-danger))' }} />
          )}
          <span className="text-xs font-semibold">{toastMessage.text}</span>
        </div>
      )}

      {/* Top Header & Analytics Toolbar */}
      <header
        className="p-5 border-b space-y-4"
        style={{
          backgroundColor: 'rgb(var(--bg-surface))',
          borderColor: 'rgb(var(--border-subtle))',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'rgb(var(--bg-brand-subtle))',
                  color: 'rgb(var(--text-brand))',
                  border: '1px solid rgb(var(--border-subtle))',
                }}
              >
                Linked List Concept Flow
              </span>
              <span
                className="text-xs font-semibold"
                style={{ color: 'rgb(var(--text-secondary))' }}
              >
                Visual Boxes & Directional Pointer Arrows
              </span>
            </div>
            <h1
              className="text-2xl font-black tracking-tight"
              style={{ color: 'rgb(var(--text-primary))' }}
            >
              Interactive Skill Tree & Linked List Chain
            </h1>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setIsAiModalOpen(true)}
              className="py-2 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all hover:scale-105"
              style={{
                backgroundColor: 'rgb(var(--bg-brand-primary))',
                color: 'rgb(var(--text-on-brand))',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generate AI Graph
            </button>

            {/* View Mode Switcher */}
            <div
              className="p-1 rounded-xl flex items-center gap-1"
              style={{
                backgroundColor: 'rgb(var(--bg-sunken))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <button
                onClick={() => setViewMode('JOURNEY')}
                className="py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all"
                style={{
                  backgroundColor: 'transparent',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Journey
              </button>

              <button
                onClick={() => setViewMode('GRAPH')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  viewMode === 'GRAPH' ? 'shadow-sm' : ''
                }`}
                style={{
                  backgroundColor: viewMode === 'GRAPH' ? 'rgb(var(--bg-surface))' : 'transparent',
                  color:
                    viewMode === 'GRAPH'
                      ? 'rgb(var(--text-primary))'
                      : 'rgb(var(--text-secondary))',
                }}
              >
                <GitFork className="w-3.5 h-3.5" />
                Network DAG
              </button>

              <button
                onClick={() => setViewMode('ROADMAP')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  viewMode === 'ROADMAP' ? 'shadow-sm' : ''
                }`}
                style={{
                  backgroundColor:
                    viewMode === 'ROADMAP' ? 'rgb(var(--bg-surface))' : 'transparent',
                  color:
                    viewMode === 'ROADMAP'
                      ? 'rgb(var(--text-primary))'
                      : 'rgb(var(--text-secondary))',
                }}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Linear Roadmap
              </button>
            </div>
          </div>
        </div>

        {/* Global Progress Indicators */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
            <div
              className="p-3 rounded-xl flex items-center justify-between"
              style={{
                backgroundColor: 'rgb(var(--bg-elevated))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <span className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
                Linked Nodes
              </span>
              <span className="text-sm font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
                {data.stats.totalSkills}
              </span>
            </div>
            <div
              className="p-3 rounded-xl flex items-center justify-between"
              style={{
                backgroundColor: 'rgb(var(--bg-success-subtle))',
                border: '1px solid rgb(var(--border-success))',
              }}
            >
              <span className="text-xs font-medium" style={{ color: 'rgb(var(--text-success))' }}>
                Mastered
              </span>
              <span className="text-sm font-bold" style={{ color: 'rgb(var(--text-success))' }}>
                {data.stats.masteredCount}
              </span>
            </div>
            <div
              className="p-3 rounded-xl flex items-center justify-between"
              style={{
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <span className="text-xs font-medium" style={{ color: 'rgb(var(--text-brand))' }}>
                Ready to Learn
              </span>
              <span className="text-sm font-bold" style={{ color: 'rgb(var(--text-brand))' }}>
                {data.stats.availableCount}
              </span>
            </div>
            <div
              className="p-3 rounded-xl flex items-center justify-between"
              style={{
                backgroundColor: 'rgb(var(--bg-warning-subtle))',
                border: '1px solid rgb(var(--border-warning))',
              }}
            >
              <span className="text-xs font-medium" style={{ color: 'rgb(var(--text-warning))' }}>
                In Progress
              </span>
              <span className="text-sm font-bold" style={{ color: 'rgb(var(--text-warning))' }}>
                {data.stats.learningCount}
              </span>
            </div>
            <div
              className="p-3 rounded-xl flex items-center justify-between"
              style={{
                backgroundColor: 'rgb(var(--bg-elevated))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <span className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
                Mastery Score
              </span>
              <span className="text-sm font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
                {data.stats.overallMasteryPct}%
              </span>
            </div>
          </div>
        )}

        {/* Filter Controls & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          {/* Domain Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setSelectedDomain('ALL')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all"
              style={{
                backgroundColor:
                  selectedDomain === 'ALL'
                    ? 'rgb(var(--bg-brand-primary))'
                    : 'rgb(var(--bg-sunken))',
                color:
                  selectedDomain === 'ALL'
                    ? 'rgb(var(--text-on-brand))'
                    : 'rgb(var(--text-secondary))',
              }}
            >
              All Domains
            </button>
            {domains.map((dom) => (
              <button
                key={dom}
                onClick={() => setSelectedDomain(dom)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all"
                style={{
                  backgroundColor:
                    selectedDomain === dom
                      ? 'rgb(var(--bg-brand-primary))'
                      : 'rgb(var(--bg-sunken))',
                  color:
                    selectedDomain === dom
                      ? 'rgb(var(--text-on-brand))'
                      : 'rgb(var(--text-secondary))',
                }}
              >
                {dom}
              </button>
            ))}
          </div>

          {/* Search bar & status filter */}
          <div className="flex items-center gap-2">
            <div
              className="relative flex-1 sm:w-60 flex items-center px-2.5 py-1.5 rounded-lg"
              style={{
                backgroundColor: 'rgb(var(--bg-sunken))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <Search
                className="w-3.5 h-3.5 mr-2 shrink-0"
                style={{ color: 'rgb(var(--text-tertiary))' }}
              />
              <input
                type="text"
                placeholder="Search concept boxes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border-none outline-none text-xs w-full"
                style={{ color: 'rgb(var(--text-primary))' }}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold outline-none cursor-pointer"
              style={{
                backgroundColor: 'rgb(var(--bg-sunken))',
                color: 'rgb(var(--text-primary))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="AVAILABLE">Ready to Learn</option>
              <option value="MASTERED">Mastered</option>
              <option value="LOCKED">Locked</option>
            </select>
          </div>
        </div>
      </header>

      {/* Visual Linked List Interactive Pointer Chain Strip */}
      {data && (
        <div
          className="px-5 py-3 border-b flex items-center gap-2 overflow-x-auto custom-scrollbar"
          style={{
            backgroundColor: 'rgb(var(--bg-sunken))',
            borderColor: 'rgb(var(--border-subtle))',
          }}
        >
          <span
            className="text-[10px] font-mono uppercase font-bold tracking-wider shrink-0 px-2 py-1 rounded"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              color: 'rgb(var(--text-brand))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            CHAIN_PTR:
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {data.nodes.map((node, idx) => {
              const isFirst = idx === 0
              const isLast = idx === data.nodes.length - 1
              const isMastered = node.status === 'MASTERED' || node.status === 'PROFICIENT'
              const isLocked = !node.isUnlocked || node.status === 'LOCKED'

              return (
                <React.Fragment key={node.slug}>
                  <button
                    onClick={() => setSelectedSkill(node)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono font-medium transition-all hover:scale-105 border shadow-xs"
                    style={{
                      backgroundColor: isMastered
                        ? 'rgb(var(--bg-success-subtle))'
                        : isLocked
                          ? 'rgb(var(--bg-canvas))'
                          : 'rgb(var(--bg-surface))',
                      borderColor: isMastered
                        ? 'rgb(var(--border-success))'
                        : 'rgb(var(--border-subtle))',
                      color: isMastered
                        ? 'rgb(var(--text-success))'
                        : isLocked
                          ? 'rgb(var(--text-tertiary))'
                          : 'rgb(var(--text-primary))',
                    }}
                    title={`Click to inspect ${node.name}`}
                  >
                    <span className="font-bold">
                      {isFirst ? 'HEAD' : isLast ? 'TAIL' : `[${String(idx + 1).padStart(2, '0')}]`}
                    </span>
                    <span className="max-w-[110px] truncate font-sans">{node.name}</span>
                  </button>

                  {!isLast && (
                    <ArrowRight
                      className="w-3.5 h-3.5 shrink-0 animate-pulse"
                      style={{ color: 'rgb(var(--text-brand))' }}
                    />
                  )}
                </React.Fragment>
              )
            })}
          </div>
        </div>
      )}

      {/* Learnify Recommendation & Weak Topics Widgets */}
      {data && (
        <div className="px-5 pt-4 space-y-3">
          <RecommendationWidget
            nodes={data.nodes}
            onSelectSkill={(skill) => setSelectedSkill(skill)}
            onStartLearning={handleStartLearning}
          />
          <WeakTopicsWidget
            nodes={data.nodes}
            onSelectSkill={(skill) => setSelectedSkill(skill)}
            onReviewSkill={handleStartLearning}
          />
        </div>
      )}

      {/* Main Canvas Area */}
      <main className="flex-1 relative overflow-hidden min-h-[580px]">
        {loading && !data ? (
          <div className="h-full flex items-center justify-center p-12">
            <div className="text-center space-y-3">
              <div
                className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin mx-auto"
                style={{ borderColor: 'rgb(var(--bg-brand-primary))' }}
              />
              <p className="text-xs font-semibold" style={{ color: 'rgb(var(--text-secondary))' }}>
                Building Linked List concept boxes and arrow flow...
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="h-full flex items-center justify-center p-12">
            <div className="text-center space-y-3 max-w-sm">
              <AlertCircle
                className="w-8 h-8 mx-auto"
                style={{ color: 'rgb(var(--text-danger))' }}
              />
              <p className="text-xs font-semibold" style={{ color: 'rgb(var(--text-danger))' }}>
                {error}
              </p>
              <button
                onClick={() => void fetchGraph()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: 'rgb(var(--bg-surface))',
                  border: '1px solid rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-primary))',
                }}
              >
                Retry
              </button>
            </div>
          </div>
        ) : viewMode === 'ROADMAP' ? (
          /* LINEAR ROADMAP LIST VIEW */
          <div className="p-6 max-w-4xl mx-auto space-y-4">
            {data?.nodes.map((skill, idx) => (
              <div
                key={skill.slug}
                onClick={() => setSelectedSkill(skill)}
                className="p-4 rounded-2xl border transition-all hover:scale-[1.01] cursor-pointer flex items-center justify-between"
                style={{
                  backgroundColor: 'rgb(var(--bg-surface))',
                  borderColor: 'rgb(var(--border-subtle))',
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs font-mono"
                    style={{
                      backgroundColor: 'rgb(var(--bg-brand-subtle))',
                      color: 'rgb(var(--text-brand))',
                    }}
                  >
                    {idx + 1}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
                      {skill.name}
                    </h3>
                    <p
                      className="text-xs line-clamp-1"
                      style={{ color: 'rgb(var(--text-secondary))' }}
                    >
                      {skill.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg"
                    style={{
                      backgroundColor: 'rgb(var(--bg-sunken))',
                      color: 'rgb(var(--text-brand))',
                    }}
                  >
                    {Math.round(skill.mastery * 100)}%
                  </span>
                  <ChevronRight className="w-4 h-4 text-secondary" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* REACTFLOW LINKED LIST / DAG CANVAS */
          <div className="w-full h-full min-h-[620px]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={onNodeClick}
              onEdgeClick={onEdgeClick}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              minZoom={0.2}
              maxZoom={1.5}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={24}
                size={1.5}
                color="rgb(var(--border-strong))"
              />
              <Controls
                showInteractive={false}
                style={{
                  backgroundColor: 'rgb(var(--bg-surface))',
                  borderColor: 'rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-primary))',
                  borderRadius: '12px',
                  overflow: 'hidden',
                }}
              />
              <MiniMap
                nodeStrokeWidth={3}
                zoomable
                pannable
                style={{
                  backgroundColor: 'rgb(var(--bg-surface))',
                  borderColor: 'rgb(var(--border-subtle))',
                  borderRadius: '12px',
                }}
              />
            </ReactFlow>
          </div>
        )}
      </main>

      {/* Delete Edge Confirmation Dialog */}
      {edgeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div
            className="p-5 rounded-2xl max-w-sm w-full border space-y-4 shadow-2xl animate-in zoom-in-95 duration-150"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
            }}
          >
            <div className="flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-danger" />
              <h3 className="text-sm font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
                Remove Connection?
              </h3>
            </div>
            <p className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
              Remove prerequisite connection from <strong>{edgeToDelete.source}</strong> to{' '}
              <strong>{edgeToDelete.target}</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setEdgeToDelete(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => void confirmDeleteEdge()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: 'rgb(var(--bg-danger-primary))',
                  color: 'rgb(var(--text-inverse))',
                }}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Skill Node Inspection & Learning Modal */}
      {selectedSkill && (
        <SkillNodeModal
          skill={selectedSkill}
          onClose={() => setSelectedSkill(null)}
          onMasteryUpdated={fetchGraph}
          onSelectSkill={(slug) => {
            const found = data?.nodes.find((n) => n.slug === slug)
            if (found) setSelectedSkill(found)
          }}
        />
      )}

      {/* AI Graph Generator Modal */}
      <GenerateGraphModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onGraphGenerated={() => void fetchGraph()}
      />
    </div>
  )
}
