import React, { useState, useEffect } from 'react'

import { tutorApiService, type LearningMemoryItem } from '../../services/tutor.service'

export const UserMemorySettings: React.FC = () => {
  const [memories, setMemories] = useState<LearningMemoryItem[]>([])
  const [loading, setLoading] = useState(true)

  const fetchMemories = async () => {
    setLoading(true)
    try {
      const data = await tutorApiService.getMemories()
      setMemories(data)
    } catch {
      // Fallback mock memories
      setMemories([
        {
          id: 'mem-1',
          category: 'weakness',
          content: 'Found recursion and call stack unwinding tricky during last week exercises',
          confidence: 0.8,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'mem-2',
          category: 'strength',
          content: 'Strong grasp of SQL JOINs and database schema indexing',
          confidence: 0.9,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'mem-3',
          category: 'preference',
          content: 'Prefers concrete code examples before formal theoretical definitions',
          confidence: 1.0,
          createdAt: new Date().toISOString(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchMemories()
  }, [])

  const handleDelete = async (id: string) => {
    try {
      await tutorApiService.deleteMemory(id)
    } catch {
      // Ignore in offline mode
    }
    setMemories((prev) => prev.filter((m) => m.id !== id))
  }

  return (
    <div
      className="card user-memory-settings"
      style={{
        padding: '24px',
        borderRadius: '16px',
        background: 'rgb(var(--bg-surface))',
        border: '1px solid rgb(var(--border-default))',
      }}
    >
      <h3 style={{ margin: '0 0 8px 0', color: 'rgb(var(--text-brand))' }}>
        🧠 AI Memory & Learner Dossier
      </h3>
      <p
        style={{ color: 'rgb(var(--text-secondary))', fontSize: '0.875rem', marginBottom: '20px' }}
      >
        Lumora automatically learns your strengths, points of confusion, and preferences to
        personalize responses. You have full control to inspect or delete any memory.
      </p>

      {loading && <p style={{ color: 'rgb(var(--text-secondary))' }}>Loading memories...</p>}

      {!loading && memories.length === 0 && (
        <p style={{ color: 'rgb(var(--text-tertiary))' }}>No active memories stored.</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {memories.map((m) => (
          <div
            key={m.id}
            style={{
              padding: '12px 16px',
              borderRadius: '10px',
              background: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-default))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <span
                className="badge"
                style={{
                  fontSize: '0.7rem',
                  textTransform: 'uppercase',
                  marginRight: '8px',
                  background:
                    m.category === 'weakness'
                      ? 'rgb(var(--bg-danger-subtle))'
                      : m.category === 'strength'
                        ? 'rgb(var(--bg-success-subtle))'
                        : 'rgb(var(--bg-brand-primary) / 0.15)',
                  color:
                    m.category === 'weakness'
                      ? 'rgb(var(--text-danger))'
                      : m.category === 'strength'
                        ? 'rgb(var(--text-success))'
                        : 'rgb(var(--text-brand))',
                }}
              >
                {m.category}
              </span>
              <span style={{ color: 'rgb(var(--text-primary))', fontSize: '0.875rem' }}>
                {m.content}
              </span>
            </div>

            <button
              type="button"
              className="btn btn--danger btn--xs"
              onClick={() => {
                void handleDelete(m.id)
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
