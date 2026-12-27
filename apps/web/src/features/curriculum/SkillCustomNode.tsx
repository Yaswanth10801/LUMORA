import { Handle, Position, type NodeProps, type Node } from '@xyflow/react'
import {
  CheckCircle2,
  Lock,
  Sparkles,
  Flame,
  RotateCw,
  Clock,
  ArrowRight,
  Database,
  Link2,
} from 'lucide-react'

import { type PersonalizedSkillNode } from '../../services/skill-graph.service'

export interface SkillNodeData extends Record<string, unknown> {
  skill: PersonalizedSkillNode & {
    isCurrentRecommendation?: boolean
    nodeIndex?: number
    isHead?: boolean
    isTail?: boolean
  }
}

export type SkillNodeType = Node<SkillNodeData, 'skillNode'>

export function SkillCustomNode({ data, selected }: NodeProps<SkillNodeType>) {
  const skill = data.skill

  const isLocked = !skill.isUnlocked || skill.status === 'LOCKED'
  const isMastered = skill.status === 'MASTERED' || skill.status === 'PROFICIENT'
  const isLearning = skill.status === 'LEARNING' || skill.status === 'DEVELOPING'
  const isReviewDue = skill.status === 'REVIEW_DUE'
  const masteryPct = Math.round(skill.mastery * 100)

  // Status-specific styling using Lumora design tokens
  const getStatusStyles = () => {
    if (isLocked) {
      return {
        bg: 'rgb(var(--bg-sunken))',
        border: '1.5px dashed rgb(var(--border-strong))',
        badgeBg: 'rgb(var(--bg-sunken))',
        badgeText: 'rgb(var(--text-tertiary))',
        badgeBorder: 'rgb(var(--border-subtle))',
        glow: 'none',
        opacity: 0.65,
        icon: Lock,
        label: 'Locked',
        accentColor: 'rgb(var(--border-strong))',
      }
    }
    if (isMastered) {
      return {
        bg: 'rgb(var(--bg-surface))',
        border: '2px solid rgb(var(--border-success))',
        badgeBg: 'rgb(var(--bg-success-subtle))',
        badgeText: 'rgb(var(--text-success))',
        badgeBorder: 'rgb(var(--border-success))',
        glow: '0 0 20px -4px rgb(var(--text-success) / 0.3)',
        opacity: 1,
        icon: CheckCircle2,
        label: 'Mastered',
        accentColor: 'rgb(var(--text-success))',
      }
    }
    if (isReviewDue) {
      return {
        bg: 'rgb(var(--bg-surface))',
        border: '2px solid rgb(var(--border-warning))',
        badgeBg: 'rgb(var(--bg-warning-subtle))',
        badgeText: 'rgb(var(--text-warning))',
        badgeBorder: 'rgb(var(--border-warning))',
        glow: '0 0 20px -4px rgb(var(--text-warning) / 0.3)',
        opacity: 1,
        icon: RotateCw,
        label: 'Review Due',
        accentColor: 'rgb(var(--text-warning))',
      }
    }
    if (isLearning) {
      return {
        bg: 'rgb(var(--bg-surface))',
        border: '2px solid rgb(var(--bg-brand-primary))',
        badgeBg: 'rgb(var(--bg-brand-subtle))',
        badgeText: 'rgb(var(--text-brand))',
        badgeBorder: 'rgb(var(--border-subtle))',
        glow: '0 0 18px -4px rgb(var(--text-brand) / 0.35)',
        opacity: 1,
        icon: Flame,
        label: `${String(masteryPct)}%`,
        accentColor: 'rgb(var(--text-brand))',
      }
    }
    // Available / Ready
    return {
      bg: 'rgb(var(--bg-surface))',
      border: '1.5px solid rgb(var(--border-default))',
      badgeBg: 'rgb(var(--bg-brand-subtle))',
      badgeText: 'rgb(var(--text-brand))',
      badgeBorder: 'rgb(var(--border-subtle))',
      glow: '0 0 22px -6px rgb(var(--ring-focus) / 0.25)',
      opacity: 1,
      icon: Sparkles,
      label: 'Ready',
      accentColor: 'rgb(var(--ring-focus))',
    }
  }

  const s = getStatusStyles()
  const StatusIcon = s.icon
  const nodeNum =
    typeof skill.nodeIndex === 'number' ? String(skill.nodeIndex + 1).padStart(2, '0') : null

  return (
    <div
      className="relative rounded-2xl transition-all duration-200 cursor-pointer select-none group shadow-lg"
      style={{
        width: 280,
        backgroundColor: s.bg,
        border: s.border,
        boxShadow: selected ? `0 0 0 3px rgb(var(--ring-focus)), ${s.glow}` : s.glow,
        opacity: s.opacity,
        padding: '0px',
        overflow: 'hidden',
      }}
    >
      {/* Target Handles (Incoming arrows / PREV pointers) */}
      <Handle
        type="target"
        position={Position.Left}
        id="target-left"
        style={{
          left: -8,
          width: 12,
          height: 12,
          backgroundColor: 'rgb(var(--bg-brand-primary))',
          border: '2px solid rgb(var(--bg-surface))',
          borderRadius: '4px',
          transition: 'transform 0.15s ease',
        }}
      />
      <Handle
        type="target"
        position={Position.Top}
        id="target-top"
        style={{
          top: -8,
          width: 12,
          height: 12,
          backgroundColor: 'rgb(var(--bg-brand-primary))',
          border: '2px solid rgb(var(--bg-surface))',
          borderRadius: '4px',
        }}
      />

      {/* Linked List Box Header: [ NODE 01 | DATA | STATUS ] */}
      <div
        className="px-3.5 py-2 border-b flex items-center justify-between"
        style={{
          backgroundColor: 'rgb(var(--bg-sunken))',
          borderColor: 'rgb(var(--border-subtle))',
        }}
      >
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
          <Database className="w-3 h-3" style={{ color: 'rgb(var(--text-brand))' }} />
          <span style={{ color: 'rgb(var(--text-primary))' }}>
            {skill.isHead ? 'HEAD' : skill.isTail ? 'TAIL' : nodeNum ? `NODE_${nodeNum}` : 'NODE'}
          </span>
          <span
            className="text-[10px] font-sans font-medium px-1.5 py-0.2 rounded"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            {skill.domain || 'Core'}
          </span>
        </div>

        {/* Status Pill Badge */}
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide"
          style={{
            backgroundColor: s.badgeBg,
            color: s.badgeText,
            border: `1px solid ${s.badgeBorder}`,
          }}
        >
          <StatusIcon className="w-2.5 h-2.5" />
          <span>{s.label}</span>
        </span>
      </div>

      {/* Linked List Node Data Body */}
      <div className="p-3.5 space-y-2.5">
        {/* Recommended Pill */}
        {skill.isCurrentRecommendation && (
          <div
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
            style={{
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              color: 'rgb(var(--text-brand))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <Sparkles className="w-2.5 h-2.5" />
            <span>Recommended Next</span>
          </div>
        )}

        {/* Skill Title */}
        <h4
          className="font-bold text-xs leading-snug line-clamp-2"
          style={{ color: 'rgb(var(--text-primary))' }}
        >
          {skill.name}
        </h4>

        {/* Mastery Progress Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-medium">
            <span style={{ color: 'rgb(var(--text-secondary))' }}>Mastery Progress</span>
            <span
              className="font-mono font-bold"
              style={{
                color: isMastered ? 'rgb(var(--text-success))' : 'rgb(var(--text-primary))',
              }}
            >
              {masteryPct}%
            </span>
          </div>
          <div
            className="w-full h-1.5 rounded-full overflow-hidden border"
            style={{
              backgroundColor: 'rgb(var(--bg-sunken))',
              borderColor: 'rgb(var(--border-subtle))',
            }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${String(masteryPct)}%`,
                backgroundColor: isMastered
                  ? 'rgb(var(--text-success))'
                  : 'rgb(var(--bg-brand-primary))',
              }}
            />
          </div>
        </div>

        {/* Meta info row: Time & Prereqs */}
        <div
          className="flex items-center justify-between text-[10px] pt-1.5 border-t"
          style={{
            borderColor: 'rgb(var(--border-subtle))',
            color: 'rgb(var(--text-secondary))',
          }}
        >
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {skill.estimatedMinutes}m
          </span>
          <span className="flex items-center gap-1 font-mono">
            <Link2 className="w-3 h-3" />
            {skill.prerequisites.length} prereq
          </span>
        </div>
      </div>

      {/* Linked List Pointer Footer Bar (NEXT_PTR indicator) */}
      <div
        className="px-3 py-1.5 border-t flex items-center justify-between text-[10px] font-mono"
        style={{
          backgroundColor: 'rgb(var(--bg-sunken))',
          borderColor: 'rgb(var(--border-subtle))',
          color: 'rgb(var(--text-secondary))',
        }}
      >
        <span className="flex items-center gap-1">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: 'rgb(var(--text-success))' }}
          />
          PTR_NEXT
        </span>
        <span className="flex items-center gap-0.5 text-brand font-semibold">
          <span>link</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>

      {/* Source Handles (Outgoing arrows / NEXT pointers) */}
      <Handle
        type="source"
        position={Position.Right}
        id="source-right"
        style={{
          right: -8,
          width: 12,
          height: 12,
          backgroundColor: 'rgb(var(--bg-brand-primary))',
          border: '2px solid rgb(var(--bg-surface))',
          borderRadius: '4px',
          transition: 'transform 0.15s ease',
        }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="source-bottom"
        style={{
          bottom: -8,
          width: 12,
          height: 12,
          backgroundColor: 'rgb(var(--bg-brand-primary))',
          border: '2px solid rgb(var(--bg-surface))',
          borderRadius: '4px',
        }}
      />
    </div>
  )
}
