import {
  ReactFlow,
  Background,
  useNodesState,
  useEdgesState,
  type Edge,
  MarkerType,
  BackgroundVariant,
  type NodeTypes,
  type EdgeTypes,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import {
  Compass,
  ChevronDown,
  Minus,
  Plus,
  Maximize2,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Trash2,
  X,
  MoreVertical,
  PanelRight,
} from 'lucide-react'
import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import '@xyflow/react/dist/style.css'
import './roadmap.css'

import { roadmapService } from '../../../services/roadmap.service'

import { convertRoadmapToTrack } from './roadmapAdapter'
import { AVAILABLE_TRACKS, AI_ENGINEER_TRACK } from './roadmapData'
import { RoadmapDetailsDrawer } from './RoadmapDetailsDrawer'
import { RoadmapNodeCard, type RoadmapNodeType } from './RoadmapNodeCard'
import { RoadmapPathEdge } from './RoadmapPathEdge'
import { type RoadmapModule, type RoadmapTrack } from './types'

/**
 * Normalizes roadmap titles so they display ONLY the clean, polished course name.
 * Strips "Personalized:" prefixes and cleans up capitalization.
 */
export function formatCleanTitle(rawTitle: string): string {
  if (!rawTitle) return 'Learning Path'
  let clean = rawTitle.replace(/^personalized\s*:\s*/i, '').trim()
  clean = clean.replace(/\s*generated\s*course\s*$/i, '').trim()
  if (clean === clean.toLowerCase() || clean === clean.toUpperCase()) {
    clean = clean
      .split(/\s+/)
      .map((word) => {
        const upper = word.toUpperCase()
        if (['AI', 'ML', 'IOS', 'UI', 'UX', 'API', 'LLM', 'RAG', 'NLP'].includes(upper)) {
          return upper
        }
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      })
      .join(' ')
  }
  return clean
}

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
  onSwitchViewMode,
  roadmapId,
  onTrackChange,
}: RoadmapInteractiveCanvasProps) {
  const navigate = useNavigate()
  const { zoomIn, zoomOut, fitView, getZoom, setCenter } = useReactFlow()

  // Track selection & dynamic user roadmaps
  const [availableTracks, setAvailableTracks] = useState<RoadmapTrack[]>(AVAILABLE_TRACKS)
  const [selectedTrack, setSelectedTrack] = useState<RoadmapTrack>(AI_ENGINEER_TRACK)
  const [isPathDropdownOpen, setIsPathDropdownOpen] = useState(false)

  // More options menu dropdown state
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false)
  const moreMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [])

  // Modules state
  const [modules, setModules] = useState<RoadmapModule[]>(AI_ENGINEER_TRACK.modules)
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null)
  const lastModuleIdRef = useRef<string | null>('functions')

  useEffect(() => {
    if (selectedModuleId) lastModuleIdRef.current = selectedModuleId
  }, [selectedModuleId])

  const handleToggleDetailsSidebar = useCallback(() => {
    setSelectedModuleId((current) => {
      if (current !== null) return null
      const remembered = lastModuleIdRef.current
      if (remembered && modules.some((m) => m.id === remembered)) return remembered
      return modules[0]?.id ?? null
    })
  }, [modules])

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault()
        handleToggleDetailsSidebar()
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => {
      window.removeEventListener('keydown', onShortcut)
    }
  }, [handleToggleDetailsSidebar])

  // Light passing animation state: which edge is currently animating
  const [activePassingEdgeId, setActivePassingEdgeId] = useState<string | null>(null)

  // Zoom display percentage
  const [zoomLevel, setZoomLevel] = useState<number>(100)

  // Mount fitView effect
  useEffect(() => {
    const timer = setTimeout(() => {
      void fitView({ padding: 0.18, duration: 400 })
    }, 150)
    return () => {
      clearTimeout(timer)
    }
  }, [fitView])

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false)
  const [isDeleting, setIsDeleting] = useState<boolean>(false)

  // React Flow state
  const [nodes, setNodes, onNodesChange] = useNodesState<RoadmapNodeType>([])
  const initialEdges: Edge[] = []
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  // Get currently selected module
  const selectedModule = useMemo(() => {
    return modules.find((m) => m.id === selectedModuleId) ?? null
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
        onSelect: (m) => {
          setSelectedModuleId(m.id)
        },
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
      const targetId = roadmapId ?? roadmapService.getActiveRoadmapId()
      const matched = targetId
        ? combined.find(
            (t) => t.id === targetId || t.title.toLowerCase().includes(targetId.toLowerCase()),
          )
        : combined[0]

      if (matched) {
        setSelectedTrack(matched)
        setModules(matched.modules)
        lastModuleIdRef.current = matched.modules[0]?.id ?? null
        setSelectedModuleId(null)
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
      if (customEvent.detail.roadmapId) {
        void loadTracks()
      }
    }

    const handleRoadmapDeleted = () => {
      void loadTracks()
    }

    window.addEventListener('lumora:active-roadmap-changed', handleActiveRoadmapChanged)
    window.addEventListener('lumora:roadmap-deleted', handleRoadmapDeleted)
    return () => {
      window.removeEventListener('lumora:active-roadmap-changed', handleActiveRoadmapChanged)
      window.removeEventListener('lumora:roadmap-deleted', handleRoadmapDeleted)
    }
  }, [loadTracks])

  // Switch Track
  const handleSelectTrack = (track: RoadmapTrack) => {
    setSelectedTrack(track)
    setModules(track.modules)
    setSelectedModuleId(track.modules[0]?.id ?? null)
    setIsPathDropdownOpen(false)
    roadmapService.setActiveRoadmapId(track.id)
    onTrackChange?.(track)
    setTimeout(() => {
      void fitView({ padding: 0.25, duration: 600 })
    }, 100)
  }

  // Auto-arrange to reset layout
  const handleAutoArrange = () => {
    const originalTrack = availableTracks.find((t) => t.id === selectedTrack.id) ?? selectedTrack
    setModules((prev) =>
      prev.map((mod) => {
        const orig = originalTrack.modules.find((m) => m.id === mod.id)
        return orig ? { ...mod, position: { ...orig.position } } : mod
      }),
    )
    setTimeout(() => {
      void fitView({ padding: 0.25, duration: 500 })
    }, 50)
  }

  // Delete course handler
  const handleDeleteCourse = async () => {
    setIsDeleting(true)
    try {
      await roadmapService.deleteRoadmap(selectedTrack.id)
      setShowDeleteModal(false)
      void navigate('/learn')
    } catch (err) {
      console.warn('Failed to delete course:', err)
    } finally {
      setIsDeleting(false)
    }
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
    setTimeout(() => {
      setToastMessage(null)
    }, 3000)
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
        setTimeout(() => {
          setToastMessage(null)
        }, 4000)
      }, 1200)
    } else {
      setToastMessage('✨ Module marked as completed!')
      setTimeout(() => {
        setToastMessage(null)
      }, 3000)
    }
  }

  const handleContinueLearning = (_module: RoadmapModule) => {
    void navigate(`/learn/${selectedTrack.id}`)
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

      {/* Top Header Bar matching user specification */}
      <header className="roadmap-header">
        {/* Left Group: Icon, Course Name + Subtitle, and [Change Path] */}
        <div className="roadmap-header-left">
          <div className="roadmap-icon-badge" title={formatCleanTitle(selectedTrack.title)}>
            <Compass className="w-5 h-5 animate-spin-slow" />
          </div>
          <div className="min-w-0">
            <h1 className="roadmap-header-title" title={formatCleanTitle(selectedTrack.title)}>
              {formatCleanTitle(selectedTrack.title)}
            </h1>
            <p className="roadmap-header-subtitle">Personalized learning path</p>
          </div>

          {/* Change Path Button (right beside course title) */}
          <button
            onClick={() => {
              setIsPathDropdownOpen(true)
            }}
            className="roadmap-path-btn"
            title="Switch learning path"
          >
            <span>Change Path</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Group: Journey, Auto Arrange, Compact Zoom Controls, Ask Lumora, More menu (...) */}
        <div className="roadmap-header-right">
          {/* Active Journey Pill */}
          {onSwitchViewMode && (
            <div className="roadmap-view-pill">
              <button
                onClick={() => {
                  onSwitchViewMode('JOURNEY')
                }}
                className="roadmap-journey-active-btn"
                title="Active learning journey"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Journey</span>
              </button>
            </div>
          )}

          {/* Auto Arrange */}
          <button
            onClick={handleAutoArrange}
            className="roadmap-header-action-btn"
            title="Reset to AI-generated organic layout"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Auto Arrange</span>
          </button>

          {/* Compact Zoom Controls Pill */}
          <div className="roadmap-zoom-pill">
            <button
              onClick={() => {
                void zoomOut({ duration: 300 })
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
                void zoomIn({ duration: 300 })
                handleUpdateZoom()
              }}
              className="roadmap-zoom-btn"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                void fitView({ padding: 0.18, duration: 400 })
                handleUpdateZoom()
              }}
              className="roadmap-zoom-btn"
              title="Fit to screen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Ask Lumora AI Button (Clean, compact secondary action) */}
          <button
            onClick={() => {
              void navigate('/tutor')
            }}
            className="roadmap-ask-lumora-btn"
            title="Chat with AI Tutor about this roadmap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask Lumora</span>
          </button>

          {/* Toggle Details Sidebar (ChatGPT-style) */}
          <button
            type="button"
            onClick={handleToggleDetailsSidebar}
            className={`roadmap-header-action-btn ${selectedModule !== null ? 'is-active' : ''}`}
            aria-label={
              selectedModule !== null
                ? 'Hide module details sidebar'
                : 'Show module details sidebar'
            }
            aria-expanded={selectedModule !== null}
            title={
              selectedModule !== null
                ? 'Hide sidebar (Ctrl+Shift+S)'
                : 'Toggle sidebar (Ctrl+Shift+S)'
            }
          >
            <PanelRight className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Details</span>
          </button>

          {/* More Actions Menu (...) for Secondary/Destructive Actions */}
          <div className="roadmap-more-menu-wrap" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => {
                setIsMoreMenuOpen((v) => !v)
              }}
              className="roadmap-more-btn"
              title="More actions"
              aria-label="More options"
              aria-expanded={isMoreMenuOpen}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {isMoreMenuOpen && (
              <div className="roadmap-more-dropdown">
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreMenuOpen(false)
                    setShowDeleteModal(true)
                  }}
                  className="roadmap-more-dropdown-item danger"
                  title="Delete this course and reset progress"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Course</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Interactive Canvas Area */}
      <main
        className="flex-1 w-full relative overflow-hidden"
        style={{ height: 'calc(100% - 64px)', minHeight: '420px' }}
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
          onNodeClick={(_, node) => {
            setSelectedModuleId(node.id)
            try {
              void setCenter(node.position.x + 80, node.position.y + 40, {
                duration: 400,
                zoom: getZoom(),
              })
            } catch {
              // ignore
            }
          }}
          onPaneClick={() => {
            setSelectedModuleId(null)
          }}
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
          onClose={() => {
            setSelectedModuleId(null)
          }}
          onToggleObjective={handleToggleObjective}
          onCompleteModule={handleCompleteModule}
          onAddNote={handleAddNote}
          onContinueLearning={handleContinueLearning}
          onSelectModule={(mod) => {
            setSelectedModuleId(mod.id)
          }}
        />
      </main>

      {/* Delete Course Confirmation Modal */}
      {showDeleteModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgb(var(--glass-tint) / 0.75)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              borderRadius: '24px',
              background: 'rgb(var(--glass-tint) / 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgb(var(--glass-edge) / 0.2)',
              boxShadow: '0 25px 60px -15px rgb(var(--glass-shadow) / 0.7)',
              padding: '32px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '14px',
                  background: 'rgb(var(--bg-danger-subtle))',
                  color: 'rgb(var(--text-danger))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Trash2 className="w-5 h-5" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  Delete Course?
                </h3>
                <span style={{ fontSize: '0.825rem', color: 'rgb(var(--text-secondary))' }}>
                  This action cannot be undone
                </span>
              </div>
            </div>

            <p
              style={{
                margin: 0,
                fontSize: '0.925rem',
                lineHeight: 1.6,
                color: 'rgb(var(--text-secondary))',
              }}
            >
              Are you sure you want to delete{' '}
              <strong style={{ color: 'rgb(var(--text-primary))' }}>"{selectedTrack.title}"</strong>
              ? All your modules, lessons, notes, and study progress for this course will be
              permanently removed.
            </p>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: '12px',
                paddingTop: '8px',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false)
                }}
                disabled={isDeleting}
                style={{
                  padding: '10px 20px',
                  borderRadius: '12px',
                  background: 'rgb(var(--bg-sunken))',
                  border: '1px solid rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-primary))',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  cursor: isDeleting ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleDeleteCourse()
                }}
                disabled={isDeleting}
                style={{
                  padding: '10px 22px',
                  borderRadius: '12px',
                  background: 'rgb(var(--bg-danger-primary))',
                  border: 'none',
                  color: 'rgb(var(--text-on-brand))',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                  cursor: isDeleting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 8px 20px -4px rgb(var(--border-danger) / 0.5)',
                  transition: 'all 0.15s ease',
                  opacity: isDeleting ? 0.7 : 1,
                }}
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'Deleting...' : 'Yes, Delete Course'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Path Dialog Modal */}
      {isPathDropdownOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.7)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => {
            setIsPathDropdownOpen(false)
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '540px',
              borderRadius: '24px',
              background: 'rgba(15, 23, 42, 0.98)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.85), 0 0 35px rgba(56, 189, 248, 0.15)',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
            }}
            onClick={(e) => {
              e.stopPropagation()
            }}
          >
            {/* Dialog Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '14px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(56, 189, 248, 0.15)',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                    color: '#38bdf8',
                  }}
                >
                  <Compass style={{ width: '20px', height: '20px' }} />
                </div>
                <div>
                  <h2
                    style={{
                      fontSize: '1rem',
                      fontWeight: 800,
                      color: '#f8fafc',
                      margin: 0,
                      letterSpacing: '-0.02em',
                    }}
                  >
                    Select Learning Path
                  </h2>
                  <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: '2px 0 0 0' }}>
                    Switch between your generated courses and curated paths
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPathDropdownOpen(false)
                }}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                title="Close dialog"
              >
                <X style={{ width: '18px', height: '18px' }} />
              </button>
            </div>

            {/* Path List */}
            <div
              style={{
                maxHeight: '320px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                paddingRight: '4px',
              }}
            >
              {availableTracks.map((track) => {
                const isCustom = !AVAILABLE_TRACKS.some((ct) => ct.id === track.id)
                const isSelected = selectedTrack.id === track.id
                const title = formatCleanTitle(track.title)

                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      handleSelectTrack(track)
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '14px 16px',
                      borderRadius: '16px',
                      border: isSelected
                        ? '1px solid rgba(56, 189, 248, 0.5)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                      backgroundColor: isSelected
                        ? 'rgba(56, 189, 248, 0.14)'
                        : 'rgba(255, 255, 255, 0.03)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        minWidth: 0,
                        paddingRight: '12px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.875rem',
                            fontWeight: 700,
                            color: isSelected ? '#38bdf8' : '#f1f5f9',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {title}
                        </span>
                        {isCustom ? (
                          <span
                            style={{
                              fontSize: '0.625rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              backgroundColor: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                            }}
                          >
                            Generated Course
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: '0.625rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              backgroundColor: 'rgba(16, 185, 129, 0.15)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                            }}
                          >
                            Curated Track
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        {track.modules.length} Modules &bull; {track.category || 'Curriculum'}
                      </span>
                    </div>

                    <div style={{ flexShrink: 0 }}>
                      {isSelected ? (
                        <CheckCircle2 style={{ width: '20px', height: '20px', color: '#38bdf8' }} />
                      ) : (
                        <div
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            border: '2px solid #475569',
                          }}
                        />
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Dialog Footer */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '10px',
                borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                fontSize: '0.75rem',
              }}
            >
              <span style={{ color: '#94a3b8' }}>
                {availableTracks.length} available {availableTracks.length === 1 ? 'path' : 'paths'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsPathDropdownOpen(false)
                }}
                style={{
                  padding: '8px 16px',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#f1f5f9',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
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
