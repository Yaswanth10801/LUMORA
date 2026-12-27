import {
  X,
  Check,
  CheckCircle2,
  Lock,
  Play,
  FileText,
  Sparkles,
  ArrowRight,
  Plus,
  Clock,
  ExternalLink,
  Layers,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Award,
  AlertCircle,
  type LucideIcon,
} from 'lucide-react'
import React, { useState, useEffect, useMemo } from 'react'

import { type RoadmapModule, parseModuleTitleAndPhase } from './types'

interface RoadmapDetailsDrawerProps {
  module: RoadmapModule | null
  allModules: RoadmapModule[]
  onClose: () => void
  onToggleObjective: (moduleId: string, objectiveId: string) => void
  onCompleteModule: (moduleId: string) => void
  onAddNote: (moduleId: string, noteText: string) => void
  onContinueLearning: (module: RoadmapModule) => void
  onSelectModule?: (module: RoadmapModule) => void
}

type TabType = 'overview' | 'resources' | 'practice' | 'notes' | 'modules'

interface CollapsibleSectionProps {
  id: string
  title: string
  icon?: LucideIcon
  badge?: React.ReactNode
  isOpen: boolean
  onToggle: () => void
  children: React.ReactNode
}

function CollapsibleSection({
  id,
  title,
  icon: IconComponent,
  badge,
  isOpen,
  onToggle,
  children,
}: CollapsibleSectionProps) {
  return (
    <div
      className={`roadmap-accordion-card ${isOpen ? 'is-open' : 'is-closed'}`}
      id={`section-${id}`}
    >
      <button
        type="button"
        className="roadmap-accordion-header"
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        <div className="roadmap-accordion-title-wrap">
          <ChevronDown
            className={`roadmap-accordion-chevron ${isOpen ? 'is-expanded' : ''}`}
            style={{ width: 14, height: 14 }}
          />
          {IconComponent && (
            <IconComponent className="roadmap-accordion-icon" style={{ width: 14, height: 14 }} />
          )}
          <span className="roadmap-accordion-title">{title}</span>
        </div>
        {badge && <div className="roadmap-accordion-badge-wrap">{badge}</div>}
      </button>

      {isOpen && <div className="roadmap-accordion-body">{children}</div>}
    </div>
  )
}

export function RoadmapDetailsDrawer({
  module,
  allModules,
  onClose,
  onToggleObjective,
  onCompleteModule,
  onAddNote,
  onContinueLearning,
  onSelectModule,
}: RoadmapDetailsDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [newNote, setNewNote] = useState('')

  // Collapsible section state for Overview tab
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    recommended: true,
    description: true,
    prerequisites: true,
    objectives: true,
    resources: false,
    practice: false,
  })

  const toggleSection = (sectionKey: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }))
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  // Group all course modules by their Phase
  const modulesByPhase = useMemo(() => {
    const map = new Map<string, RoadmapModule[]>()
    for (const m of allModules) {
      const { phaseName } = parseModuleTitleAndPhase(m.title)
      const phaseKey = phaseName ?? m.phase ?? 'Foundational Modules'
      const existing = map.get(phaseKey)
      if (existing) {
        existing.push(m)
      } else {
        map.set(phaseKey, [m])
      }
    }
    return Array.from(map.entries())
  }, [allModules])

  if (!module) return null

  const { cleanTitle, phaseName } = parseModuleTitleAndPhase(module.title)
  const isCompleted = module.status === 'COMPLETED'
  const isCurrent = module.status === 'CURRENT'
  const isLocked = module.status === 'LOCKED'

  // Get prerequisite modules
  const prerequisiteModules = module.prerequisites
    .map((preId) => allModules.find((m) => m.id === preId))
    .filter(Boolean) as RoadmapModule[]

  const handleAddNoteSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!newNote.trim()) return
    onAddNote(module.id, newNote.trim())
    setNewNote('')
  }

  const priorityClass = module.priority
    ? module.priority.toLowerCase() === 'high'
      ? 'high'
      : module.priority.toLowerCase() === 'foundational'
        ? 'foundational'
        : 'medium'
    : 'medium'

  const completedObjectivesCount = module.objectives.filter((o) => o.completed).length
  const totalObjectivesCount = module.objectives.length

  return (
    <aside className="roadmap-details-panel" aria-label="Module details preview">
      {/* Mobile drag handle bar */}
      <div className="roadmap-mobile-drag-bar" />

      {/* ── 1. COMPACT PANEL HEADER ────────────────────────────────────── */}
      <div className="roadmap-panel-header">
        {/* Main Row: Icon + Module Title + Close Button */}
        <div className="roadmap-panel-top">
          <div className="roadmap-panel-icon-wrap">
            <div className="roadmap-panel-icon">
              {module.iconType === 'functions' ? (
                <span
                  style={{
                    fontFamily: 'var(--font-mono, monospace)',
                    fontStyle: 'italic',
                    fontWeight: 800,
                  }}
                >
                  f(x)
                </span>
              ) : module.iconType === 'python' ? (
                <span role="img" aria-label="Python">
                  🐍
                </span>
              ) : (
                <Sparkles style={{ width: 18, height: 18, color: 'rgb(var(--text-info))' }} />
              )}
            </div>

            <div className="roadmap-panel-title-area">
              <span className="roadmap-badge-module">Module {module.number}</span>
              <h2 className="roadmap-panel-title" title={`${String(module.number)}. ${cleanTitle}`}>
                {cleanTitle}
              </h2>
            </div>
          </div>

          {/* Close Button Pinned Top-Right */}
          <button
            onClick={onClose}
            className="roadmap-panel-close-btn"
            aria-label="Close details preview"
            title="Close preview (Esc)"
          >
            <X style={{ width: 15, height: 15 }} />
          </button>
        </div>

        {/* Compact Badges Row */}
        <div className="roadmap-panel-badges">
          {phaseName && <span className="roadmap-badge-phase">{phaseName}</span>}
          {module.weekStart && module.weekEnd && (
            <span className="roadmap-badge-weeks">
              Weeks {module.weekStart}–{module.weekEnd}
            </span>
          )}
          {module.priority && (
            <span className={`roadmap-badge-priority ${priorityClass}`}>
              {module.priority} Priority
            </span>
          )}
        </div>

        {/* Compact Progress Row */}
        <div className="roadmap-panel-progress-row">
          <div className="roadmap-panel-progress-info">
            <span className={`roadmap-panel-pct ${isCompleted ? 'is-done' : ''}`}>
              {module.progress}%
            </span>
            <div className="roadmap-panel-progress-track">
              <div
                className={`roadmap-panel-progress-fill ${isCompleted ? 'is-done' : ''}`}
                style={{ width: `${String(module.progress)}%` }}
              />
            </div>
          </div>

          <div>
            {isCompleted ? (
              <span className="roadmap-panel-status-pill completed">
                <Check style={{ width: 11, height: 11 }} /> Mastered
              </span>
            ) : isCurrent ? (
              <span className="roadmap-panel-status-pill current">
                <Sparkles style={{ width: 11, height: 11 }} /> Active
              </span>
            ) : isLocked ? (
              <span className="roadmap-panel-status-pill locked">
                <Lock style={{ width: 11, height: 11 }} /> Locked
              </span>
            ) : (
              <span className="roadmap-panel-status-pill available">
                <BookOpen style={{ width: 11, height: 11 }} /> Ready
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── 2. COMPACT TABS BAR (Fits perfectly without overflow) ────── */}
      <nav className="roadmap-panel-tabs" aria-label="Module details tabs">
        <button
          type="button"
          className={`roadmap-tab-btn ${activeTab === 'overview' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('overview')
          }}
        >
          <span>Overview</span>
        </button>

        <button
          type="button"
          className={`roadmap-tab-btn ${activeTab === 'resources' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('resources')
          }}
        >
          <span>Resources</span>
          {module.resources.length > 0 && (
            <span className="roadmap-tab-badge">{module.resources.length}</span>
          )}
        </button>

        <button
          type="button"
          className={`roadmap-tab-btn ${activeTab === 'practice' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('practice')
          }}
        >
          <span>Practice</span>
          {module.practiceTasks.length > 0 && (
            <span className="roadmap-tab-badge">{module.practiceTasks.length}</span>
          )}
        </button>

        <button
          type="button"
          className={`roadmap-tab-btn ${activeTab === 'notes' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('notes')
          }}
        >
          <span>Notes</span>
          {module.notes.length > 0 && (
            <span className="roadmap-tab-badge">{module.notes.length}</span>
          )}
        </button>

        <button
          type="button"
          className={`roadmap-tab-btn ${activeTab === 'modules' ? 'is-active' : ''}`}
          onClick={() => {
            setActiveTab('modules')
          }}
          title="Browse all modules across curriculum phases"
        >
          <Layers style={{ width: 12, height: 12 }} />
          <span>Phases</span>
        </button>
      </nav>

      {/* ── 3. SCROLLABLE TAB CONTENT BODY ────────────────────────────── */}
      <div className="roadmap-panel-content custom-scrollbar">
        {/* TAB 1: OVERVIEW (Collapsible Sections) */}
        {activeTab === 'overview' && (
          <div className="roadmap-overview-container">
            {/* 1. WHY THIS IS RECOMMENDED (Collapsible) */}
            {module.reason && (
              <CollapsibleSection
                id="recommended"
                title="Why this is recommended"
                icon={Sparkles}
                isOpen={!!openSections.recommended}
                onToggle={() => {
                  toggleSection('recommended')
                }}
              >
                <div className="roadmap-recommendation-box">
                  <p className="roadmap-recommendation-text">{module.reason}</p>
                </div>
              </CollapsibleSection>
            )}

            {/* 2. DESCRIPTION (Collapsible) */}
            {module.shortDescription && (
              <CollapsibleSection
                id="description"
                title="Overview & Description"
                icon={FileText}
                isOpen={!!openSections.description}
                onToggle={() => {
                  toggleSection('description')
                }}
              >
                <p className="roadmap-description-text">{module.shortDescription}</p>
              </CollapsibleSection>
            )}

            {/* 3. PREREQUISITES (Collapsible) */}
            {prerequisiteModules.length > 0 && (
              <CollapsibleSection
                id="prerequisites"
                title="Prerequisites"
                icon={Lock}
                badge={
                  <span className="roadmap-section-badge">
                    {prerequisiteModules.length} required
                  </span>
                }
                isOpen={!!openSections.prerequisites}
                onToggle={() => {
                  toggleSection('prerequisites')
                }}
              >
                <div className="roadmap-prereq-list">
                  {prerequisiteModules.map((pre) => {
                    const isPreCompleted = pre.status === 'COMPLETED'
                    const { cleanTitle: preTitle } = parseModuleTitleAndPhase(pre.title)
                    return (
                      <span
                        key={pre.id}
                        className={`roadmap-prereq-pill ${isPreCompleted ? 'is-completed' : ''}`}
                      >
                        {isPreCompleted ? (
                          <CheckCircle2
                            style={{ width: 13, height: 13, color: 'rgb(var(--text-success))' }}
                          />
                        ) : (
                          <Lock
                            style={{ width: 13, height: 13, color: 'rgb(var(--text-secondary))' }}
                          />
                        )}
                        <span>{preTitle}</span>
                      </span>
                    )
                  })}
                </div>
              </CollapsibleSection>
            )}

            {/* 4. LEARNING OBJECTIVES (Compact Checklist Cards, Collapsible) */}
            <CollapsibleSection
              id="objectives"
              title="Learning Objectives"
              icon={CheckCircle2}
              badge={
                <span className="roadmap-objectives-count">
                  {completedObjectivesCount} / {totalObjectivesCount} completed
                </span>
              }
              isOpen={!!openSections.objectives}
              onToggle={() => {
                toggleSection('objectives')
              }}
            >
              <div className="roadmap-objectives-list">
                {module.objectives.map((obj) => (
                  <div
                    key={obj.id}
                    className={`roadmap-objective-item ${obj.completed ? 'is-completed' : ''}`}
                    onClick={() => {
                      onToggleObjective(module.id, obj.id)
                    }}
                    role="checkbox"
                    aria-checked={obj.completed}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault()
                        onToggleObjective(module.id, obj.id)
                      }
                    }}
                  >
                    <div
                      className={`roadmap-objective-checkbox ${obj.completed ? 'is-checked' : ''}`}
                    >
                      {obj.completed && <Check style={{ width: 11, height: 11, strokeWidth: 3 }} />}
                    </div>
                    <span className="roadmap-objective-text">{obj.text}</span>
                  </div>
                ))}
              </div>
            </CollapsibleSection>

            {/* 5. RESOURCES SUMMARY (Collapsible preview) */}
            {module.resources.length > 0 && (
              <CollapsibleSection
                id="resources"
                title="Curated Resources"
                icon={BookOpen}
                badge={
                  <span className="roadmap-section-badge">{module.resources.length} guides</span>
                }
                isOpen={!!openSections.resources}
                onToggle={() => {
                  toggleSection('resources')
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {module.resources.slice(0, 2).map((res) => (
                    <div
                      key={res.id}
                      className="roadmap-resource-card"
                      onClick={() =>
                        res.url && window.open(res.url, '_blank', 'noopener,noreferrer')
                      }
                      role={res.url ? 'link' : undefined}
                      tabIndex={res.url ? 0 : undefined}
                      onKeyDown={(e) => {
                        if (res.url && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault()
                          window.open(res.url, '_blank', 'noopener,noreferrer')
                        }
                      }}
                      style={{ cursor: res.url ? 'pointer' : 'default' }}
                      title={res.url ? `Open: ${res.title}` : res.title}
                    >
                      <div className="roadmap-resource-thumb">
                        {res.type === 'video' ? (
                          <Play style={{ width: 16, height: 16, fill: 'currentColor' }} />
                        ) : (
                          <FileText
                            style={{ width: 16, height: 16, color: 'rgb(var(--text-info))' }}
                          />
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 className="roadmap-resource-title">{res.title}</h4>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginTop: '3px',
                          }}
                        >
                          <span className="roadmap-resource-meta">
                            <Clock style={{ width: 11, height: 11 }} />
                            {res.duration}
                          </span>
                          <span className="roadmap-match-pill">{res.matchScore}% match</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {module.resources.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('resources')
                      }}
                      className="roadmap-view-more-link"
                    >
                      View all {module.resources.length} resources →
                    </button>
                  )}
                </div>
              </CollapsibleSection>
            )}

            {/* 6. PRACTICE SUMMARY (Collapsible preview) */}
            {module.practiceTasks.length > 0 && (
              <CollapsibleSection
                id="practice"
                title="Practice & Drills"
                icon={Award}
                badge={
                  <span className="roadmap-section-badge">
                    {module.practiceTasks.length} drills
                  </span>
                }
                isOpen={!!openSections.practice}
                onToggle={() => {
                  toggleSection('practice')
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {module.practiceTasks.slice(0, 2).map((task) => (
                    <div key={task.id} className="roadmap-drill-preview-card">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 className="roadmap-drill-title">{task.title}</h4>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            marginTop: '4px',
                          }}
                        >
                          <span className="roadmap-drill-diff-pill">{task.difficulty}</span>
                          <span className="roadmap-drill-xp-pill">
                            <Award
                              style={{ width: 11, height: 11, color: 'rgb(var(--text-warning))' }}
                            />
                            {task.points} XP
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onContinueLearning(module)
                        }}
                        className="roadmap-drill-start-btn"
                      >
                        Drill
                      </button>
                    </div>
                  ))}
                  {module.practiceTasks.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('practice')
                      }}
                      className="roadmap-view-more-link"
                    >
                      View all {module.practiceTasks.length} drills →
                    </button>
                  )}
                </div>
              </CollapsibleSection>
            )}
          </div>
        )}

        {/* TAB 2: RESOURCES */}
        {activeTab === 'resources' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p className="roadmap-phase-intro">
              Curated multimedia guides and references for <strong>{cleanTitle}</strong>.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {module.resources.map((res) => (
                <div
                  key={res.id}
                  className="roadmap-resource-card"
                  onClick={() => res.url && window.open(res.url, '_blank', 'noopener,noreferrer')}
                  role={res.url ? 'link' : undefined}
                  tabIndex={res.url ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (res.url && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault()
                      window.open(res.url, '_blank', 'noopener,noreferrer')
                    }
                  }}
                  style={{ cursor: res.url ? 'pointer' : 'default' }}
                  title={res.url ? `Open: ${res.title}` : res.title}
                >
                  <div className="roadmap-resource-thumb">
                    {res.type === 'video' ? (
                      <Play style={{ width: 18, height: 18, fill: 'currentColor' }} />
                    ) : (
                      <FileText style={{ width: 18, height: 18, color: 'rgb(var(--text-info))' }} />
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4 className="roadmap-resource-title">{res.title}</h4>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginTop: '4px',
                      }}
                    >
                      <span className="roadmap-resource-meta">
                        <Clock style={{ width: 11, height: 11 }} />
                        {res.duration}
                      </span>
                      <span className="roadmap-match-pill">{res.matchScore}% match</span>
                    </div>
                  </div>
                  {res.url && (
                    <ExternalLink
                      style={{ width: 14, height: 14, color: 'rgb(var(--text-tertiary))' }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PRACTICE */}
        {activeTab === 'practice' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p className="roadmap-phase-intro">
              Hands-on lab drills and mastery checkpoints for <strong>{cleanTitle}</strong>.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {module.practiceTasks.map((task) => (
                <div key={task.id} className="roadmap-drill-preview-card">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4 className="roadmap-drill-title">{task.title}</h4>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        marginTop: '4px',
                      }}
                    >
                      <span className="roadmap-drill-diff-pill">{task.difficulty}</span>
                      <span className="roadmap-drill-xp-pill">
                        <Award
                          style={{ width: 11, height: 11, color: 'rgb(var(--text-warning))' }}
                        />
                        {task.points} XP
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onContinueLearning(module)
                    }}
                    className="roadmap-drill-start-btn"
                  >
                    Start Drill
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: NOTES */}
        {activeTab === 'notes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <form
              onSubmit={handleAddNoteSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
              <textarea
                value={newNote}
                onChange={(e) => {
                  setNewNote(e.target.value)
                }}
                placeholder="Write quick notes or code takeaways for this module..."
                rows={3}
                aria-label="Add module note"
                style={{
                  width: '100%',
                  fontSize: '0.8125rem',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  border: '1px solid rgb(var(--border-default))',
                  color: 'rgb(var(--text-primary))',
                  resize: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="submit"
                disabled={!newNote.trim()}
                style={{
                  width: '100%',
                  padding: '8px',
                  borderRadius: '10px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: 'rgb(var(--text-on-brand))',
                  backgroundColor: 'rgb(var(--bg-brand-primary))',
                  opacity: newNote.trim() ? 1 : 0.5,
                  border: 'none',
                  cursor: newNote.trim() ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Plus style={{ width: 13, height: 13 }} />
                <span>Save Note</span>
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {module.notes.map((note, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'rgb(var(--bg-sunken))',
                    border: '1px solid rgb(var(--border-subtle))',
                    fontSize: '0.78125rem',
                    lineHeight: 1.5,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  {note}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: MODULES & PHASES BROWSER */}
        {activeTab === 'modules' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p className="roadmap-phase-intro">
              All <strong>{allModules.length} modules</strong> grouped by sequential learning
              phases.
            </p>

            <div className="roadmap-phase-list">
              {modulesByPhase.map(([phaseTitle, phaseMods]) => (
                <div key={phaseTitle} className="roadmap-phase-card">
                  <div className="roadmap-phase-card-header">
                    <h3 className="roadmap-phase-card-title">
                      <Layers style={{ width: 14, height: 14, color: 'rgb(var(--text-info))' }} />
                      <span>{phaseTitle}</span>
                    </h3>
                    <span className="roadmap-phase-card-count">
                      {phaseMods.length} {phaseMods.length === 1 ? 'Module' : 'Modules'}
                    </span>
                  </div>

                  <div className="roadmap-phase-modules-list">
                    {phaseMods.map((m) => {
                      const { cleanTitle: itemCleanTitle } = parseModuleTitleAndPhase(m.title)
                      const isSelected = m.id === module.id
                      const isItemCompleted = m.status === 'COMPLETED'
                      const isItemCurrent = m.status === 'CURRENT'

                      return (
                        <div
                          key={m.id}
                          className={`roadmap-phase-module-item ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => {
                            if (onSelectModule) {
                              onSelectModule(m)
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          title={`Preview Module ${String(m.number)}: ${itemCleanTitle}`}
                        >
                          <div className="roadmap-phase-module-main">
                            <span className="roadmap-phase-module-num">{m.number}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="roadmap-phase-module-title">{itemCleanTitle}</div>
                              <div
                                style={{
                                  fontSize: '0.6875rem',
                                  color: 'rgb(var(--text-secondary))',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  marginTop: '2px',
                                }}
                              >
                                <span>{m.estimatedTime || '1.5 hrs'}</span>
                                <span>•</span>
                                <span>{m.objectives.length} lessons</span>
                              </div>
                            </div>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              flexShrink: 0,
                            }}
                          >
                            {isSelected ? (
                              <span className="roadmap-phase-module-active-tag">Viewing</span>
                            ) : isItemCompleted ? (
                              <CheckCircle2
                                style={{ width: 15, height: 15, color: 'rgb(var(--text-success))' }}
                              />
                            ) : isItemCurrent ? (
                              <span
                                style={{
                                  fontSize: '0.6875rem',
                                  fontWeight: 700,
                                  color: 'rgb(var(--text-info))',
                                }}
                              >
                                Active
                              </span>
                            ) : (
                              <ChevronRight
                                style={{
                                  width: 13,
                                  height: 13,
                                  color: 'rgb(var(--text-tertiary))',
                                }}
                              />
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── 4. STICKY BOTTOM ACTION FOOTER (Always Visible) ────────────── */}
      <footer className="roadmap-panel-footer">
        {isLocked ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
            <button
              type="button"
              className="roadmap-btn-locked"
              disabled
              title="Complete prerequisite modules first to unlock this module"
            >
              <Lock style={{ width: 14, height: 14 }} />
              <span>Complete Prerequisites First</span>
            </button>
            {prerequisiteModules.length > 0 && (
              <p className="roadmap-locked-hint">
                <AlertCircle style={{ width: 12, height: 12, flexShrink: 0 }} />
                <span>
                  Requires:{' '}
                  {prerequisiteModules
                    .map((p) => parseModuleTitleAndPhase(p.title).cleanTitle)
                    .join(', ')}
                </span>
              </p>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
            <button
              type="button"
              className="roadmap-continue-btn"
              onClick={() => {
                onContinueLearning(module)
              }}
            >
              <span>
                {isCompleted ? 'Review Module' : isCurrent ? 'Continue Learning' : 'Start Learning'}
              </span>
              <ArrowRight style={{ width: 15, height: 15 }} />
            </button>

            {!isCompleted && (
              <button
                type="button"
                className="roadmap-complete-btn"
                onClick={() => {
                  onCompleteModule(module.id)
                }}
                title="Mark module complete and pulse light to the next node"
              >
                <Sparkles style={{ width: 13, height: 13 }} />
                <span>Mark Complete &amp; Advance Path ✦</span>
              </button>
            )}
          </div>
        )}
      </footer>
    </aside>
  )
}
