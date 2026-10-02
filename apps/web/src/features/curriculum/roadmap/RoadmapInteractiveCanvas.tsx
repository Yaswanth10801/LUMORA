import { useState, useCallback, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ReactFlow,
  Background,
  useNodesState,
  useEdgesState,
  Edge,
  MarkerType,
  BackgroundVariant,
  NodeTypes,
  EdgeTypes,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import './roadmap.css'

import {
  Compass,
  ChevronDown,
  Minus,
  Plus,
  Maximize2,
  Sparkles,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react'

import { RoadmapModule, RoadmapTrack } from './types'
import { AVAILABLE_TRACKS, AI_ENGINEER_TRACK } from './roadmapData'
import { RoadmapNodeCard, RoadmapNodeType } from './RoadmapNodeCard'
import { RoadmapPathEdge } from './RoadmapPathEdge'
import { RoadmapDetailsDrawer } from './RoadmapDetailsDrawer'
import { roadmapService } from '../../../services/roadmap.service'
import { convertRoadmapToTrack } from './roadmapAdapter'

const nodeTypes: NodeTypes = {
  roadmapNode: RoadmapNodeCard,
}

const edgeTypes: EdgeTypes = {
  roadmapEdge: RoadmapPathEdge,
}

export interface RoadmapInteractiveCanvasProps {
  currentViewMode?: 'JOURNEY' | 'GRAPH' | 'ROADMAP' | undefined
  onSwitchViewMode?: ((mode: 'JOURNEY' | 'GRAPH' | 'ROADMAP') => void) | undefined
  roadmapId?: string | undefined
  onTrackChange?: ((track: RoadmapTrack) => void) | undefined
}

function RoadmapCanvasContent({
  currentViewMode = 'JOURNEY',
  onSwitchViewMode,
  roadmapId,
  onTrackChange,
}: RoadmapInteractiveCanvasProps) {
  const navigate = useNavigate()
  const { zoomIn, zoomOut, fitView, getZoom } = useReactFlow()

  // Track selection & dynamic user roadmaps
  const [availableTracks, setAvailableTracks] = useState<RoadmapTrack[]>(AVAILABLE_TRACKS)
  const [selectedTrack, setSelectedTrack] = useState<RoadmapTrack>(AI_ENGINEER_TRACK)
  const [isPathDropdownOpen, setIsPathDropdownOpen] = useState(false)

  // Modules state
  const [modules, setModules] = useState<RoadmapModule[]>(AI_ENGINEER_TRACK.modules)
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>('functions')

  // Light passing animation state: which edge is currently animating
  const [activePassingEdgeId, setActivePassingEdgeId] = useState<string | null>(null)

  // Zoom display percentage
  const [zoomLevel, setZoomLevel] = useState<number>(100)

  // Mount fitView effect
  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.18, duration: 400 })
    }, 150)
    return () => clearTimeout(timer)
  }, [fitView])

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // React Flow state
  const [nodes, setNodes, onNodesChange] = useNodesState<RoadmapNodeType>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  // Calculate overall progress percentage
  const overallProgress = useMemo(() => {
    if (modules.length === 0) return 0
    const total = modules.reduce((acc, m) => acc + m.progress, 0)
    return Math.round(total / modules.length)
  }, [modules])

  // Get currently selected module
  const selectedModule = useMemo(() => {
    return modules.find((m) => m.id === selectedModuleId) || null
  }, [modules, selectedModuleId])

  // Update zoom indicator periodically or on interaction
  const handleUpdateZoom = useCallback(() => {
    try {
      const z = getZoom()
      setZoomLevel(Math.round(z * 100))
    } catch {
      // safe fallback
    }
  }, [getZoom])

  // Build edges based on directed graph prerequisites and natural snake path
  const graphEdges = useMemo(() => {
    const list: Edge[] = []

    modules.forEach((mod) => {
      // Connect to its nextModules
      mod.nextModules.forEach((nextId) => {
        const targetMod = modules.find((m) => m.id === nextId)
        if (!targetMod) return

        const edgeId = `edge-${mod.id}->${nextId}`
        const isCompleted = mod.status === 'COMPLETED'
        const isConnectedToSelected = mod.id === selectedModuleId || nextId === selectedModuleId
        const isPassingLight = activePassingEdgeId === edgeId

        // Determine handles based on layout direction:
        // If moving right: source-right -> target-left
        // If moving down: source-bottom -> target-top
        const isMovingDown = targetMod.position.y > mod.position.y + 100
        const sourceHandle = isMovingDown ? 'source-bottom' : 'source-right'
        const targetHandle = isMovingDown ? 'target-top' : 'target-left'

        list.push({
          id: edgeId,
          source: mod.id,
          target: nextId,
          sourceHandle,
          targetHandle,
          type: 'roadmapEdge',
          data: {
            isCompleted,
            isActive: mod.status === 'CURRENT',
            isHighlighted: isConnectedToSelected,
            isPassingLight,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isPassingLight
              ? '#38bdf8' /* token-allow */
              : isConnectedToSelected
                ? '#38bdf8' /* token-allow */
                : isCompleted
                  ? '#38bdf8' /* token-allow */
                  : 'rgba(100, 116, 139, 0.5)' /* token-allow */,
            width: 14,
            height: 14,
          },
        })
      })
    })

    return list
  }, [modules, selectedModuleId, activePassingEdgeId])

  // Synchronize modules to ReactFlow nodes
  useEffect(() => {
    const rfNodes: RoadmapNodeType[] = modules.map((mod) => ({
      id: mod.id,
      type: 'roadmapNode',
      position: mod.position,
      data: {
        module: mod,
        isSelected: mod.id === selectedModuleId,
        onSelect: (m) => setSelectedModuleId(m.id),
      },
    }))

    setNodes(rfNodes)
    setEdges(graphEdges)
  }, [modules, selectedModuleId, graphEdges, setNodes, setEdges])

  // Synchronize with active roadmap and fetch user's generated roadmaps
  const loadTracks = useCallback(async () => {
    try {
      const userRoadmaps = await roadmapService.listUserRoadmaps()
      const converted = userRoadmaps.map((r) => convertRoadmapToTrack(r))

      // Combine user roadmaps with curated tracks (prevent duplicate IDs)
      const combined: RoadmapTrack[] = [...converted]
      AVAILABLE_TRACKS.forEach((ct) => {
        if (!combined.some((t) => t.id === ct.id)) {
          combined.push(ct)
        }
      })
      setAvailableTracks(combined)

      // Determine which track should be selected
      const targetId = roadmapId || roadmapService.getActiveRoadmapId()
      const matched = targetId
        ? combined.find(
            (t) => t.id === targetId || t.title.toLowerCase().includes(targetId.toLowerCase()),
          )
        : combined[0]

      if (matched) {
        setSelectedTrack(matched)
        setModules(matched.modules)
        setSelectedModuleId(matched.modules[0]?.id || null)
        onTrackChange?.(matched)
      }
    } catch (err) {
      console.warn('Failed to load dynamic roadmap tracks', err)
    }
  }, [roadmapId, onTrackChange])

  useEffect(() => {
    void loadTracks()

    const handleActiveRoadmapChanged = (e: Event) => {
      const customEvent = e as CustomEvent<{ roadmapId: string }>
      if (customEvent.detail?.roadmapId) {
        void loadTracks()
      }
    }

    window.addEventListener('lumora:active-roadmap-changed', handleActiveRoadmapChanged)
    return () => {
      window.removeEventListener('lumora:active-roadmap-changed', handleActiveRoadmapChanged)
    }
  }, [loadTracks])

  // Switch Track
  const handleSelectTrack = (track: RoadmapTrack) => {
    setSelectedTrack(track)
    setModules(track.modules)
    setSelectedModuleId(track.modules[0]?.id || null)
    setIsPathDropdownOpen(false)
    roadmapService.setActiveRoadmapId(track.id)
    onTrackChange?.(track)
    setTimeout(() => {
      fitView({ padding: 0.25, duration: 600 })
    }, 100)
  }

  // Auto-arrange to reset layout
  const handleAutoArrange = () => {
    const originalTrack = availableTracks.find((t) => t.id === selectedTrack.id) || selectedTrack
    setModules((prev) =>
      prev.map((mod) => {
        const orig = originalTrack.modules.find((m) => m.id === mod.id)
        return orig ? { ...mod, position: { ...orig.position } } : mod
      }),
    )
    setTimeout(() => {
      fitView({ padding: 0.25, duration: 500 })
    }, 50)
  }

  // Toggle objective completed status
  const handleToggleObjective = (moduleId: string, objectiveId: string) => {
    setModules((prev) =>
      prev.map((m) => {
        if (m.id !== moduleId) return m
        const newObjs = m.objectives.map((obj) =>
          obj.id === objectiveId ? { ...obj, completed: !obj.completed } : obj,
        )
        const completedCount = newObjs.filter((o) => o.completed).length
        const newProgress = Math.round((completedCount / (newObjs.length || 1)) * 100)
        return {
          ...m,
          objectives: newObjs,
          progress: newProgress,
          status: newProgress === 100 ? 'COMPLETED' : m.status,
        }
      }),
    )
  }

  // Add note to module
  const handleAddNote = (moduleId: string, noteText: string) => {
    setModules((prev) =>
      prev.map((m) => (m.id === moduleId ? { ...m, notes: [noteText, ...m.notes] } : m)),
    )
    setToastMessage('Note added to module')
    setTimeout(() => setToastMessage(null), 3000)
  }

  // SIGNATURE LUMORA INTERACTION:
  // Completion Flow / Light Passing from completed module to next module
  const handleCompleteModule = (moduleId: string) => {
    const currentMod = modules.find((m) => m.id === moduleId)
    if (!currentMod) return

    // 1. Mark current module completed
    const nextTargetId = currentMod.nextModules[0]
    const passingEdge = nextTargetId ? `edge-${moduleId}->${nextTargetId}` : null

    setModules((prev) =>
      prev.map((m) => {
        if (m.id === moduleId) {
          return {
            ...m,
            status: 'COMPLETED',
            progress: 100,
            objectives: m.objectives.map((o) => ({ ...o, completed: true })),
          }
        }
        return m
      }),
    )

    // 2. Trigger glowing light traveling along the connection
    if (passingEdge && nextTargetId) {
      setActivePassingEdgeId(passingEdge)
      setToastMessage(`✨ Passing light to ${nextTargetId.toUpperCase()}...`)

      // 3. Light particle arrives at next module after 1.2s
      setTimeout(() => {
        setActivePassingEdgeId(null)

        // 4. Unlock and activate next module
        setModules((prev) =>
          prev.map((m) => {
            if (m.id === nextTargetId) {
              return {
                ...m,
                status: 'CURRENT',
                progress: m.progress === 0 ? 15 : m.progress,
              }
            }
            return m
          }),
        )

        // Select the next module in details panel
        setSelectedModuleId(nextTargetId)
        setToastMessage(`🌟 ${nextTargetId.toUpperCase()} unlocked and ready to learn!`)
        setTimeout(() => setToastMessage(null), 4000)
      }, 1200)
    } else {
      setToastMessage('✨ Module marked as completed!')
      setTimeout(() => setToastMessage(null), 3000)
    }
  }

  const handleContinueLearning = (_module: RoadmapModule) => {
    navigate(`/learn/${selectedTrack.id}`)
  }

  return (
    <div className="roadmap-container">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-top-4 duration-300"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.95)' /* token-allow */,
            border: '1px solid rgba(56, 189, 248, 0.5)' /* token-allow */,
            color: '#f8fafc' /* token-allow */,
            boxShadow: '0 0 25px rgba(56, 189, 248, 0.35)' /* token-allow */,
          }}
        >
          <Sparkles className="w-4 h-4" style={{ color: '#38bdf8' /* token-allow */ }} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Bar matching user screenshot */}
      <header className="roadmap-header">
        {/* Left: Icon, Title & Subtitle */}
        <div className="roadmap-header-left">
          <div className="roadmap-icon-badge">
            <Compass className="w-5 h-5 animate-spin-slow" />
          </div>
          <div>
            <h1 className="roadmap-header-title">{selectedTrack.title}</h1>
            <p className="roadmap-header-subtitle">{selectedTrack.subtitle}</p>
          </div>
        </div>

        {/* Center: Overall Progress Pill */}
        <div className="roadmap-progress-pill">
          <span className="roadmap-progress-label">Overall Progress</span>
          <div className="roadmap-progress-bar-wrapper">
            <div className="roadmap-progress-bar-fill" style={{ width: `${overallProgress}%` }} />
          </div>
          <span className="roadmap-progress-value">{overallProgress}%</span>
        </div>

        {/* Right: Path Dropdown, Zoom Controls, Auto Arrange, Ask Lumora */}
        <div className="roadmap-header-right">
          {/* Change Path dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsPathDropdownOpen(!isPathDropdownOpen)}
              className="roadmap-path-btn"
            >
              <span>Change Path</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {isPathDropdownOpen && (
              <div
                className="absolute top-full right-0 mt-2 w-72 rounded-xl border shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150 max-h-80 overflow-y-auto"
                style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.96)' /* token-allow */,
                  borderColor: 'rgba(255, 255, 255, 0.1)' /* token-allow */,
                }}
              >
                <div
                  className="px-2 py-1 text-[10px] uppercase font-bold"
                  style={{ color: 'rgb(var(--text-tertiary))' }}
                >
                  Select Learning Roadmap
                </div>
                {availableTracks.map((track) => {
                  const isCustom = !AVAILABLE_TRACKS.some((ct) => ct.id === track.id)
                  const isSelected = selectedTrack.id === track.id
                  return (
                    <button
                      key={track.id}
                      onClick={() => handleSelectTrack(track)}
                      className="w-full text-left p-2.5 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors my-0.5"
                      style={{
                        backgroundColor: isSelected
                          ? 'rgba(56, 189, 248, 0.15)' /* token-allow */
                          : 'transparent',
                        color: isSelected
                          ? '#38bdf8' /* token-allow */
                          : '#cbd5e1' /* token-allow */,
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <div className="flex flex-col gap-0.5 truncate pr-2">
                        <span className="truncate">{track.title}</span>
                        {isCustom && (
                          <span
                            className="text-[10px] font-bold"
                            style={{ color: '#38bdf8' /* token-allow */ }}
                          >
                            Generated Course
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <CheckCircle2
                          className="w-3.5 h-3.5 flex-shrink-0"
                          style={{ color: '#38bdf8' /* token-allow */ }}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* View Mode Switcher Pill */}
          {onSwitchViewMode && (
            <div
              className="p-1 rounded-xl hidden md:flex items-center gap-1"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.9)' /* token-allow */,
                border: '1px solid rgba(255, 255, 255, 0.1)' /* token-allow */,
              }}
            >
              <button
                onClick={() => onSwitchViewMode('JOURNEY')}
                className="py-1 px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all"
                style={{
                  backgroundColor:
                    currentViewMode === 'JOURNEY'
                      ? 'rgba(56, 189, 248, 0.2)' /* token-allow */
                      : 'transparent',
                  color:
                    currentViewMode === 'JOURNEY'
                      ? '#38bdf8' /* token-allow */
                      : '#94a3b8' /* token-allow */,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Journey
              </button>
              <button
                onClick={() => onSwitchViewMode('GRAPH')}
                className="py-1 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all"
                style={{
                  backgroundColor:
                    currentViewMode === 'GRAPH'
                      ? 'rgba(56, 189, 248, 0.2)' /* token-allow */
                      : 'transparent',
                  color:
                    currentViewMode === 'GRAPH'
                      ? '#38bdf8' /* token-allow */
                      : '#94a3b8' /* token-allow */,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                DAG
              </button>
              <button
                onClick={() => onSwitchViewMode('ROADMAP')}
                className="py-1 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all"
                style={{
                  backgroundColor:
                    currentViewMode === 'ROADMAP'
                      ? 'rgba(56, 189, 248, 0.2)' /* token-allow */
                      : 'transparent',
                  color:
                    currentViewMode === 'ROADMAP'
                      ? '#38bdf8' /* token-allow */
                      : '#94a3b8' /* token-allow */,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                List
              </button>
            </div>
          )}

          {/* Auto Arrange */}
          <button
            onClick={handleAutoArrange}
            className="roadmap-path-btn"
            title="Reset to AI-generated organic layout"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Auto Arrange</span>
          </button>

          {/* Zoom Controls Pill */}
          <div className="roadmap-zoom-pill">
            <button
              onClick={() => {
                zoomOut({ duration: 300 })
                handleUpdateZoom()
              }}
              className="roadmap-zoom-btn"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="roadmap-zoom-text">{zoomLevel}%</span>
            <button
              onClick={() => {
                zoomIn({ duration: 300 })
                handleUpdateZoom()
              }}
              className="roadmap-zoom-btn"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                fitView({ padding: 0.18, duration: 400 })
                handleUpdateZoom()
              }}
              className="roadmap-zoom-btn"
              title="Fit to screen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Ask Lumora AI Button */}
          <button onClick={() => navigate('/tutor')} className="roadmap-ask-lumora-btn">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask Lumora</span>
          </button>
        </div>
      </header>

      {/* Main Interactive Canvas Area */}
      <main
        className="flex-1 w-full relative overflow-hidden"
        style={{ height: 'calc(100% - 68px)', minHeight: '640px' }}
      >
        <ReactFlow
          style={{ width: '100%', height: '100%' }}
          defaultViewport={{ x: 60, y: 50, zoom: 0.85 }}
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={(_, node) => setSelectedModuleId(node.id)}
          onPaneClick={() => setSelectedModuleId(null)}
          onMove={handleUpdateZoom}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.25}
          maxZoom={1.8}
          proOptions={{ hideAttribution: true }}
        >
          {/* Subtle Starry/Dot Grid Background */}
          <Background
            variant={BackgroundVariant.Dots}
            gap={28}
            size={1.5}
            color="rgba(148, 163, 184, 0.18)" /* token-allow */
          />
        </ReactFlow>

        {/* Right-Side Details Drawer */}
        <RoadmapDetailsDrawer
          module={selectedModule}
          allModules={modules}
          onClose={() => setSelectedModuleId(null)}
          onToggleObjective={handleToggleObjective}
          onCompleteModule={handleCompleteModule}
          onAddNote={handleAddNote}
          onContinueLearning={handleContinueLearning}
        />
      </main>
    </div>
  )
}

export function RoadmapInteractiveCanvas(props: RoadmapInteractiveCanvasProps) {
  return (
    <ReactFlowProvider>
      <RoadmapCanvasContent {...props} />
    </ReactFlowProvider>
  )
}
