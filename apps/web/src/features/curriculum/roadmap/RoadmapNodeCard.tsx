import { Handle, Position, type NodeProps, type Node } from '@xyflow/react'
import {
  CheckCircle2,
  Lock,
  GripVertical,
  Code2,
  Box,
  Binary,
  BarChart2,
  Search,
  Network,
  Brain,
  MessageSquare,
  Sparkles,
  Database,
  Bot,
  Atom,
  Server,
  Layers,
  GitBranch,
  KeyRound,
  CloudUpload,
  FolderGit2,
  Palette,
  FileCode,
} from 'lucide-react'

import { type RoadmapModule, parseModuleTitleAndPhase } from './types'

export interface RoadmapNodeData extends Record<string, unknown> {
  module: RoadmapModule
  isSelected?: boolean
  onSelect?: (module: RoadmapModule) => void
}

export type RoadmapNodeType = Node<RoadmapNodeData, 'roadmapNode'>

function renderModuleIcon(iconType: RoadmapModule['iconType']) {
  switch (iconType) {
    case 'html':
      return <Code2 className="w-5 h-5" style={{ color: '#f97316' /* token-allow */ }} />
    case 'css':
      return <Palette className="w-5 h-5" style={{ color: '#38bdf8' /* token-allow */ }} />
    case 'javascript':
      return <FileCode className="w-5 h-5" style={{ color: '#facc15' /* token-allow */ }} />
    case 'git':
      return <GitBranch className="w-5 h-5" style={{ color: '#f43f5e' /* token-allow */ }} />
    case 'react':
      return <Atom className="w-5 h-5" style={{ color: '#06b6d4' /* token-allow */ }} />
    case 'node':
      return <Server className="w-5 h-5" style={{ color: '#22c55e' /* token-allow */ }} />
    case 'express':
      return <Layers className="w-5 h-5" style={{ color: '#a855f7' /* token-allow */ }} />
    case 'database':
      return <Database className="w-5 h-5" style={{ color: '#3b82f6' /* token-allow */ }} />
    case 'auth':
      return <KeyRound className="w-5 h-5" style={{ color: '#eab308' /* token-allow */ }} />
    case 'deployment':
      return <CloudUpload className="w-5 h-5" style={{ color: '#06b6d4' /* token-allow */ }} />
    case 'project':
      return <FolderGit2 className="w-5 h-5" style={{ color: '#10b981' /* token-allow */ }} />
    case 'python':
      return (
        <span
          className="text-lg font-black"
          style={{ color: '#38bdf8' /* token-allow */ }}
          title="Python"
        >
          🐍
        </span>
      )
    case 'functions':
      return (
        <span
          className="font-mono text-base font-bold italic"
          style={{ color: '#38bdf8' /* token-allow */ }}
        >
          f(x)
        </span>
      )
    case 'oop':
      return <Box className="w-5 h-5" style={{ color: '#818cf8' /* token-allow */ }} />
    case 'numpy':
      return <Binary className="w-5 h-5" style={{ color: '#60a5fa' /* token-allow */ }} />
    case 'pandas':
      return <BarChart2 className="w-5 h-5" style={{ color: '#38bdf8' /* token-allow */ }} />
    case 'data-analysis':
      return <Search className="w-5 h-5" style={{ color: '#38bdf8' /* token-allow */ }} />
    case 'ml':
      return <Network className="w-5 h-5" style={{ color: '#c084fc' /* token-allow */ }} />
    case 'deep-learning':
      return <Brain className="w-5 h-5" style={{ color: '#a855f7' /* token-allow */ }} />
    case 'nlp':
      return <MessageSquare className="w-5 h-5" style={{ color: '#60a5fa' /* token-allow */ }} />
    case 'llm':
      return <Sparkles className="w-5 h-5" style={{ color: '#f472b6' /* token-allow */ }} />
    case 'rag':
      return <Database className="w-5 h-5" style={{ color: '#38bdf8' /* token-allow */ }} />
    case 'agents':
      return <Bot className="w-5 h-5" style={{ color: '#34d399' /* token-allow */ }} />
    default:
      return <Code2 className="w-5 h-5" style={{ color: '#38bdf8' /* token-allow */ }} />
  }
}

export function RoadmapNodeCard({ data, selected }: NodeProps<RoadmapNodeType>) {
  const mod = data.module
  const { cleanTitle, phaseName } = parseModuleTitleAndPhase(mod.title)
  const isCompleted = mod.status === 'COMPLETED'
  const isCurrent = mod.status === 'CURRENT'
  const isLocked = mod.status === 'LOCKED'
  const isNext = mod.status === 'NEXT'
  const isMachineLearning = mod.iconType === 'ml'

  const cardClasses = [
    'roadmap-node-card',
    isCompleted ? 'is-completed' : '',
    isCurrent ? 'is-current' : '',
    isLocked ? 'is-locked' : '',
    isNext ? 'is-next' : '',
    isMachineLearning && !isCurrent ? 'accent-purple' : '',
    selected || data.isSelected ? 'is-selected' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const progressFillColor = isCompleted
    ? '#10b981' /* token-allow */
    : isCurrent
      ? '#38bdf8' /* token-allow */
      : isMachineLearning
        ? '#c084fc' /* token-allow */
        : 'rgba(255, 255, 255, 0.2)' /* token-allow */

  return (
    <div
      className={cardClasses}
      onClick={() => data.onSelect?.(mod)}
      role="button"
      tabIndex={0}
      aria-label={`${String(mod.number)}. ${cleanTitle}, ${phaseName ?? ''}, ${mod.status}, ${String(mod.progress)}% complete`}
    >
      {/* Target Handles for incoming connections (Left and Top) */}
      <Handle type="target" position={Position.Left} id="target-left" className="roadmap-handle" />
      <Handle type="target" position={Position.Top} id="target-top" className="roadmap-handle" />

      <div className="roadmap-node-body">
        {/* Topic Icon Container */}
        <div className="roadmap-node-icon-box">{renderModuleIcon(mod.iconType)}</div>

        {/* Info & Progress */}
        <div className="roadmap-node-info">
          <div className="roadmap-node-header-row">
            <span className="roadmap-node-number">{mod.number}</span>
            {phaseName && <span className="roadmap-node-phase-tag">{phaseName}</span>}
          </div>
          <h3 className="roadmap-node-title" title={`${String(mod.number)}. ${cleanTitle}`}>
            {cleanTitle}
          </h3>

          <div className="roadmap-node-progress-row">
            <span className="roadmap-node-pct">{mod.progress}%</span>
            <div className="roadmap-node-progress-bar">
              <div
                className="roadmap-node-progress-fill"
                style={{
                  width: `${String(mod.progress)}%`,
                  backgroundColor: progressFillColor,
                }}
              />
            </div>
          </div>
        </div>

        {/* Right Status Indicator / Grip */}
        <div className="roadmap-node-status-icon">
          {isCompleted && (
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center"
              style={{
                backgroundColor: 'rgba(34, 197, 94, 0.2)' /* token-allow */,
                color: '#22c55e' /* token-allow */,
              }}
              title="Completed"
            >
              <CheckCircle2 className="w-4 h-4" />
            </div>
          )}

          {isCurrent && (
            <div className="flex items-center gap-1" title="Currently Learning">
              <span
                className="w-2 h-2 rounded-full animate-ping"
                style={{ backgroundColor: '#38bdf8' /* token-allow */ }}
              />
              <GripVertical className="w-4 h-4 roadmap-node-grip" />
            </div>
          )}

          {isLocked && (
            <div
              style={{ color: '#64748b' /* token-allow */ }}
              title="Locked (Complete prerequisites first)"
            >
              <Lock className="w-4 h-4" />
            </div>
          )}

          {isNext && !isCurrent && (
            <div
              className="flex items-center"
              style={{ color: '#94a3b8' /* token-allow */ }}
              title="Next in journey"
            >
              <GripVertical className="w-4 h-4 roadmap-node-grip" />
            </div>
          )}
        </div>
      </div>

      {/* Source Handles for outgoing connections (Right and Bottom) */}
      <Handle
        type="source"
        position={Position.Right}
        id="source-right"
        className="roadmap-handle"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="source-bottom"
        className="roadmap-handle"
      />
    </div>
  )
}
