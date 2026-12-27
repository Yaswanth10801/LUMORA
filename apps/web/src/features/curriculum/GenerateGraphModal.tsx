import { Sparkles, X, AlertCircle, CheckCircle2, Loader2, Compass } from 'lucide-react'
import { useState } from 'react'

import { skillGraphService } from '../../services/skill-graph.service'

interface GenerateGraphModalProps {
  isOpen: boolean
  onClose: () => void
  onGraphGenerated: () => void
}

export function GenerateGraphModal({ isOpen, onClose, onGraphGenerated }: GenerateGraphModalProps) {
  const [goal, setGoal] = useState('')
  const [targetLevel, setTargetLevel] = useState('INTERMEDIATE')
  const [domain, setDomain] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ skillCount: number; relationshipCount: number } | null>(
    null,
  )

  if (!isOpen) return null

  const handleGenerate = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!goal.trim()) return

    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const payload: {
        goal: string
        targetLevel?: string | undefined
        domain?: string | undefined
      } = {
        goal: goal.trim(),
        targetLevel,
      }
      if (domain.trim()) {
        payload.domain = domain.trim()
      }

      const data = await skillGraphService.generateGraph(payload)

      setResult({
        skillCount: data.skillCount,
        relationshipCount: data.relationshipCount,
      })

      setTimeout(() => {
        onGraphGenerated()
        onClose()
      }, 1500)
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to generate curriculum')
    } finally {
      setLoading(false)
    }
  }

  const SUGGESTED_GOALS = [
    'Autonomous AI Agents & Multi-Agent Workflows',
    'Advanced PostgreSQL Query Optimization & Internals',
    'Kubernetes, Docker & Cloud Native Architecture',
    'Rust for Systems Programming & High-Throughput Engines',
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgb(var(--bg-overlay) / 0.7)' }}
    >
      <div
        className="w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden transition-all duration-300"
        style={{
          backgroundColor: 'rgb(var(--bg-surface))',
          border: '1px solid rgb(var(--border-default))',
        }}
      >
        {/* Header */}
        <div
          className="p-6 flex items-center justify-between"
          style={{
            borderBottom: '1px solid rgb(var(--border-subtle))',
            backgroundColor: 'rgb(var(--bg-sunken))',
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
              style={{
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                color: 'rgb(var(--ai-accent))',
              }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
                AI Skill Graph Generator
              </h3>
              <p className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
                Deconstruct any technical domain into a verified DAG curriculum.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors"
            style={{
              color: 'rgb(var(--text-secondary))',
              backgroundColor: 'rgb(var(--bg-surface))',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Form */}
        <form
          onSubmit={(e) => {
            void handleGenerate(e)
          }}
          className="p-6 space-y-4"
        >
          {error && (
            <div
              className="p-3.5 rounded-xl text-xs flex items-start gap-2.5"
              style={{
                backgroundColor: 'rgb(var(--bg-danger-subtle))',
                color: 'rgb(var(--text-danger))',
                border: '1px solid rgb(var(--border-danger))',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div
              className="p-3.5 rounded-xl text-xs flex items-center gap-2.5"
              style={{
                backgroundColor: 'rgb(var(--bg-success-subtle))',
                color: 'rgb(var(--text-success))',
                border: '1px solid rgb(var(--border-success))',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Generated and validated {result.skillCount} skills and {result.relationshipCount}{' '}
                prerequisite edges! Loading your graph...
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              className="block text-xs font-semibold"
              style={{ color: 'rgb(var(--text-primary))' }}
            >
              Learning Target or Goal
            </label>
            <input
              type="text"
              required
              value={goal}
              onChange={(e) => {
                setGoal(e.target.value)
              }}
              placeholder="e.g. Master LangChain, LlamaIndex, Vector Databases and LLM Agents"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none transition-all"
              style={{
                backgroundColor: 'rgb(var(--bg-sunken))',
                color: 'rgb(var(--text-primary))',
                border: '1px solid rgb(var(--border-default))',
              }}
            />
          </div>

          {/* Quick Suggestions */}
          <div className="space-y-1.5">
            <span
              className="text-[11px] font-medium"
              style={{ color: 'rgb(var(--text-tertiary))' }}
            >
              Or pick an instant target:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_GOALS.map((sg) => (
                <button
                  key={sg}
                  type="button"
                  onClick={() => {
                    setGoal(sg)
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-lg text-left transition-all hover:scale-[1.02]"
                  style={{
                    backgroundColor: 'rgb(var(--bg-sunken))',
                    color: 'rgb(var(--text-secondary))',
                    border: '1px solid rgb(var(--border-subtle))',
                  }}
                >
                  {sg}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                className="block text-xs font-semibold"
                style={{ color: 'rgb(var(--text-primary))' }}
              >
                Target Proficiency Level
              </label>
              <select
                value={targetLevel}
                onChange={(e) => {
                  setTargetLevel(e.target.value)
                }}
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  color: 'rgb(var(--text-primary))',
                  border: '1px solid rgb(var(--border-default))',
                }}
              >
                <option value="BEGINNER">Foundational / Beginner</option>
                <option value="INTERMEDIATE">Intermediate Engineer</option>
                <option value="ADVANCED">Advanced / Principal Architect</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-xs font-semibold"
                style={{ color: 'rgb(var(--text-primary))' }}
              >
                Domain Category (Optional)
              </label>
              <input
                type="text"
                value={domain}
                onChange={(e) => {
                  setDomain(e.target.value)
                }}
                placeholder="e.g. AI Engineering"
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  color: 'rgb(var(--text-primary))',
                  border: '1px solid rgb(var(--border-default))',
                }}
              />
            </div>
          </div>

          {/* Actions */}
          <div
            className="pt-4 flex items-center justify-end gap-3"
            style={{ borderTop: '1px solid rgb(var(--border-subtle))' }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              style={{
                backgroundColor: 'rgb(var(--bg-sunken))',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !goal.trim()}
              className="px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-md disabled:opacity-50"
              style={{
                backgroundColor: 'rgb(var(--bg-brand-primary))',
                color: 'rgb(var(--text-on-brand))',
              }}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating DAG...
                </>
              ) : (
                <>
                  <Compass className="w-4 h-4" />
                  Build Skill Graph
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
