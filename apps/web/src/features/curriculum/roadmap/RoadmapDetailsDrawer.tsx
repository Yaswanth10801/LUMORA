import { useState, useEffect } from 'react'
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
} from 'lucide-react'
import { RoadmapModule } from './types'

interface RoadmapDetailsDrawerProps {
  module: RoadmapModule | null
  allModules: RoadmapModule[]
  onClose: () => void
  onToggleObjective: (moduleId: string, objectiveId: string) => void
  onCompleteModule: (moduleId: string) => void
  onAddNote: (moduleId: string, noteText: string) => void
  onContinueLearning: (module: RoadmapModule) => void
}

type TabType = 'overview' | 'resources' | 'practice' | 'notes'

export function RoadmapDetailsDrawer({
  module,
  allModules,
  onClose,
  onToggleObjective,
  onCompleteModule,
  onAddNote,
  onContinueLearning,
}: RoadmapDetailsDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [newNote, setNewNote] = useState('')

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!module) return null

  const isCompleted = module.status === 'COMPLETED'
  const isCurrent = module.status === 'CURRENT'
  const isLocked = module.status === 'LOCKED'

  // Get prerequisite names
  const prerequisiteModules = module.prerequisites
    .map((preId) => allModules.find((m) => m.id === preId))
    .filter(Boolean) as RoadmapModule[]

  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNote.trim()) return
    onAddNote(module.id, newNote.trim())
    setNewNote('')
  }

  return (
    <aside className="roadmap-details-panel" aria-label="Module details">
      {/* Drawer Header */}
      <div className="roadmap-panel-header">
        {/* Top Row: Icon + Module Title + Close Button */}
        <div className="flex items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="roadmap-panel-icon flex-shrink-0">
              {module.iconType === 'functions' ? (
                <span className="font-mono italic font-bold">f(x)</span>
              ) : module.iconType === 'python' ? (
                <span>🐍</span>
              ) : (
                <Sparkles className="w-5 h-5" style={{ color: '#38bdf8' /* token-allow */ }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span
                className="text-[10px] font-bold uppercase tracking-wider block mb-0.5"
                style={{ color: '#94a3b8' /* token-allow */ }}
              >
                Module {module.number}
              </span>
              <h2
                className="roadmap-panel-title truncate text-base font-bold"
                style={{ color: '#f8fafc' /* token-allow */ }}
                title={`${module.number}. ${module.title}`}
              >
                {module.title}
              </h2>
            </div>
          </div>

          {/* Close Button — Always prominent & visible */}
          <button
            onClick={onClose}
            className="roadmap-panel-close-btn"
            aria-label="Close details"
            title="Close preview (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub Row: Progress Bar + Status Badge */}
        <div className="roadmap-panel-progress-wrap w-full flex items-center justify-between gap-3 pt-2.5 border-t border-white/5">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <span
              className="text-xs font-mono font-bold flex-shrink-0"
              style={{
                color: isCompleted ? '#10b981' /* token-allow */ : '#38bdf8' /* token-allow */,
              }}
            >
              {module.progress}%
            </span>
            <div
              className="flex-1 max-w-[130px] h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' /* token-allow */ }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${module.progress}%`,
                  backgroundColor: isCompleted
                    ? '#10b981' /* token-allow */
                    : '#38bdf8' /* token-allow */,
                }}
              />
            </div>
          </div>

          <div className="flex-shrink-0">
            {isCompleted ? (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.15)' /* token-allow */,
                  color: '#34d399' /* token-allow */,
                  border: '1px solid rgba(16, 185, 129, 0.3)' /* token-allow */,
                }}
              >
                <Check className="w-2.5 h-2.5" /> Completed
              </span>
            ) : isCurrent ? (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 animate-pulse"
                style={{
                  backgroundColor: 'rgba(56, 189, 248, 0.15)' /* token-allow */,
                  color: '#38bdf8' /* token-allow */,
                  border: '1px solid rgba(56, 189, 248, 0.3)' /* token-allow */,
                }}
              >
                <Sparkles className="w-2.5 h-2.5" /> Learning
              </span>
            ) : isLocked ? (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                style={{
                  backgroundColor: 'rgba(100, 116, 139, 0.15)' /* token-allow */,
                  color: '#94a3b8' /* token-allow */,
                  border: '1px solid rgba(100, 116, 139, 0.3)' /* token-allow */,
                }}
              >
                <Lock className="w-2.5 h-2.5" /> Locked
              </span>
            ) : (
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                style={{
                  backgroundColor: 'rgba(96, 165, 250, 0.15)' /* token-allow */,
                  color: '#60a5fa' /* token-allow */,
                  border: '1px solid rgba(96, 165, 250, 0.3)' /* token-allow */,
                }}
              >
                Ready to Learn
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="roadmap-panel-tabs">
        <button
          className={`roadmap-tab-btn ${activeTab === 'overview' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          className={`roadmap-tab-btn ${activeTab === 'resources' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('resources')}
        >
          Resources
        </button>
        <button
          className={`roadmap-tab-btn ${activeTab === 'practice' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('practice')}
        >
          Practice
        </button>
        <button
          className={`roadmap-tab-btn ${activeTab === 'notes' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('notes')}
        >
          Notes ({module.notes.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="roadmap-panel-content custom-scrollbar">
        {activeTab === 'overview' && (
          <>
            {/* Description */}
            <p className="text-xs leading-relaxed" style={{ color: '#cbd5e1' /* token-allow */ }}>
              {module.shortDescription}
            </p>

            {/* Prerequisites */}
            {prerequisiteModules.length > 0 && (
              <div className="space-y-1.5">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider block"
                  style={{ color: '#94a3b8' /* token-allow */ }}
                >
                  Prerequisites
                </span>
                <div className="flex flex-wrap gap-2">
                  {prerequisiteModules.map((pre) => {
                    const isPreCompleted = pre.status === 'COMPLETED'
                    return (
                      <span
                        key={pre.id}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg"
                        style={{
                          backgroundColor: isPreCompleted
                            ? 'rgba(16, 185, 129, 0.12)' /* token-allow */
                            : 'rgba(255, 255, 255, 0.05)' /* token-allow */,
                          color: isPreCompleted
                            ? '#34d399' /* token-allow */
                            : '#94a3b8' /* token-allow */,
                          border: isPreCompleted
                            ? '1px solid rgba(16, 185, 129, 0.3)' /* token-allow */
                            : '1px solid rgba(255, 255, 255, 0.1)' /* token-allow */,
                        }}
                      >
                        {isPreCompleted ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            style={{ color: '#34d399' /* token-allow */ }}
                          />
                        ) : (
                          <Lock
                            className="w-3.5 h-3.5"
                            style={{ color: '#94a3b8' /* token-allow */ }}
                          />
                        )}
                        <span>{pre.title}</span>
                      </span>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Learning Objectives */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: '#94a3b8' /* token-allow */ }}
                >
                  Learning Objectives
                </span>
                <span
                  className="text-[10px] font-mono font-semibold"
                  style={{ color: '#38bdf8' /* token-allow */ }}
                >
                  {module.objectives.filter((o) => o.completed).length} / {module.objectives.length}
                </span>
              </div>

              <div className="space-y-1">
                {module.objectives.map((obj) => (
                  <div
                    key={obj.id}
                    className="roadmap-objective-item"
                    onClick={() => onToggleObjective(module.id, obj.id)}
                  >
                    <div
                      className={`roadmap-objective-checkbox ${obj.completed ? 'is-checked' : ''}`}
                    >
                      {obj.completed && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span
                      className="text-xs leading-tight transition-all"
                      style={{
                        color: obj.completed
                          ? '#94a3b8' /* token-allow */
                          : '#e2e8f0' /* token-allow */,
                        textDecoration: obj.completed ? 'line-through' : 'none',
                      }}
                    >
                      {obj.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button className="roadmap-continue-btn" onClick={() => onContinueLearning(module)}>
                <span>Continue Learning</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {!isCompleted && (
                <button
                  className="roadmap-complete-btn"
                  onClick={() => onCompleteModule(module.id)}
                  title="Mark this module complete and watch the light travel along the path to the next topic!"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Complete & Pass Light ✦</span>
                </button>
              )}
            </div>

            {/* Recommended Resources List */}
            <div
              className="space-y-2 pt-2 border-t"
              style={{ borderColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */ }}
            >
              <span
                className="text-[11px] font-bold uppercase tracking-wider block"
                style={{ color: '#94a3b8' /* token-allow */ }}
              >
                Recommended Resources
              </span>
              <div className="space-y-2">
                {module.resources.map((res) => (
                  <div
                    key={res.id}
                    className="roadmap-resource-card"
                    onClick={() => res.url && window.open(res.url, '_blank')}
                    style={{ cursor: res.url ? 'pointer' : 'default' }}
                    title={res.url ? `Open: ${res.title}` : res.title}
                  >
                    <div className="roadmap-resource-thumb">
                      {res.type === 'video' ? (
                        <Play className="w-5 h-5 fill-current" />
                      ) : (
                        <FileText
                          className="w-5 h-5"
                          style={{ color: '#38bdf8' /* token-allow */ }}
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4
                        className="text-xs font-semibold leading-snug line-clamp-1"
                        style={{ color: '#f1f5f9' /* token-allow */ }}
                      >
                        {res.title}
                      </h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className="text-[10px] flex items-center gap-1 font-medium"
                          style={{ color: '#94a3b8' /* token-allow */ }}
                        >
                          <Clock className="w-3 h-3" />
                          {res.duration}
                        </span>
                        <span className="roadmap-match-pill">{res.matchScore}% match</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Quick Notes Area */}
            <div
              className="space-y-2 pt-2 border-t"
              style={{ borderColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */ }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: '#94a3b8' /* token-allow */ }}
                >
                  Your Notes
                </span>
                <button
                  onClick={() => setActiveTab('notes')}
                  className="text-[10px] font-semibold flex items-center gap-0.5"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#38bdf8' /* token-allow */,
                  }}
                >
                  <Plus className="w-3 h-3" /> Add Note
                </button>
              </div>

              <form onSubmit={handleAddNoteSubmit}>
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Write your notes here..."
                  rows={2}
                  className="w-full text-xs p-2.5 rounded-xl border outline-none resize-none"
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.7)' /* token-allow */,
                    borderColor: 'rgba(255, 255, 255, 0.1)' /* token-allow */,
                    color: '#f8fafc' /* token-allow */,
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      handleAddNoteSubmit(e)
                    }
                  }}
                />
                {newNote.trim() && (
                  <button
                    type="submit"
                    className="mt-1.5 text-xs font-semibold px-3 py-1 rounded-lg text-white"
                    style={{
                      backgroundColor: '#2563eb' /* token-allow */,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    Save Note
                  </button>
                )}
              </form>
            </div>
          </>
        )}

        {activeTab === 'resources' && (
          <div className="space-y-3">
            <p className="text-xs" style={{ color: '#94a3b8' /* token-allow */ }}>
              Curated materials aligned with this skill's verified outcomes.
            </p>
            <div className="space-y-2">
              {module.resources.map((res) => (
                <div
                  key={res.id}
                  className="roadmap-resource-card"
                  onClick={() => res.url && window.open(res.url, '_blank')}
                  style={{ cursor: res.url ? 'pointer' : 'default' }}
                  title={res.url ? `Open: ${res.title}` : res.title}
                >
                  <div className="roadmap-resource-thumb">
                    {res.type === 'video' ? (
                      <Play className="w-5 h-5 fill-current" />
                    ) : (
                      <FileText
                        className="w-5 h-5"
                        style={{ color: '#38bdf8' /* token-allow */ }}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4
                      className="text-xs font-semibold leading-snug"
                      style={{ color: '#f1f5f9' /* token-allow */ }}
                    >
                      {res.title}
                    </h4>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className="text-[10px] flex items-center gap-1 font-medium"
                        style={{ color: '#94a3b8' /* token-allow */ }}
                      >
                        <Clock className="w-3 h-3" />
                        {res.duration}
                      </span>
                      <span className="roadmap-match-pill">{res.matchScore}% match</span>
                    </div>
                  </div>
                  <ExternalLink
                    className="w-4 h-4 ml-1"
                    style={{ color: '#64748b' /* token-allow */ }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'practice' && (
          <div className="space-y-3">
            <p className="text-xs" style={{ color: '#94a3b8' /* token-allow */ }}>
              Interactive challenges and coding drills to verify your mastery.
            </p>
            <div className="space-y-2">
              {module.practiceTasks.map((task) => (
                <div
                  key={task.id}
                  className="p-3 rounded-xl border flex items-center justify-between"
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.7)' /* token-allow */,
                    borderColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */,
                  }}
                >
                  <div>
                    <h4
                      className="text-xs font-semibold"
                      style={{ color: '#f1f5f9' /* token-allow */ }}
                    >
                      {task.title}
                    </h4>
                    <span
                      className="text-[10px] font-mono px-2 py-0.5 rounded mt-1 inline-block"
                      style={{
                        backgroundColor: 'rgba(56, 189, 248, 0.1)' /* token-allow */,
                        color: '#38bdf8' /* token-allow */,
                      }}
                    >
                      {task.difficulty} • {task.points} XP
                    </span>
                  </div>

                  <button
                    onClick={() => onContinueLearning(module)}
                    className="text-xs font-semibold px-3 py-1 rounded-lg text-white"
                    style={{
                      backgroundColor: 'rgba(37, 99, 235, 0.8)' /* token-allow */,
                      border: '1px solid rgba(96, 165, 250, 0.3)' /* token-allow */,
                      cursor: 'pointer',
                    }}
                  >
                    Start
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-3">
            <form onSubmit={handleAddNoteSubmit} className="space-y-2">
              <textarea
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Write markdown notes, code snippets, or key takeaways..."
                rows={3}
                className="w-full text-xs p-3 rounded-xl border outline-none resize-none"
                style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.8)' /* token-allow */,
                  borderColor: 'rgba(255, 255, 255, 0.12)' /* token-allow */,
                  color: '#f8fafc' /* token-allow */,
                }}
              />
              <button
                type="submit"
                disabled={!newNote.trim()}
                className="w-full py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-opacity"
                style={{
                  backgroundColor: '#2563eb' /* token-allow */,
                  opacity: newNote.trim() ? 1 : 0.5,
                  border: 'none',
                  cursor: newNote.trim() ? 'pointer' : 'not-allowed',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Note
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {module.notes.map((note, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.6)' /* token-allow */,
                    borderColor: 'rgba(255, 255, 255, 0.06)' /* token-allow */,
                    color: '#e2e8f0' /* token-allow */,
                  }}
                >
                  {note}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
