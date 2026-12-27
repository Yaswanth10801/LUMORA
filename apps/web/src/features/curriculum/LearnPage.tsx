import { Button, Card, ProgressRing } from '@lumora/ui'
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
  Award,
  ArrowRight,
  Trash2,
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'

import { roadmapService } from '../../services/roadmap.service'

import { type ApiRoadmap } from './roadmap/roadmapAdapter'

export function LearnPage() {
  const [roadmaps, setRoadmaps] = useState<ApiRoadmap[]>([])
  const [deletingRoadmap, setDeletingRoadmap] = useState<ApiRoadmap | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadRoadmaps = () => {
    void roadmapService.listUserRoadmaps().then((list) => {
      setRoadmaps(list)
    })
  }

  useEffect(() => {
    loadRoadmaps()
    const handleDeleted = () => {
      loadRoadmaps()
    }
    window.addEventListener('lumora:roadmap-deleted', handleDeleted)
    return () => {
      window.removeEventListener('lumora:roadmap-deleted', handleDeleted)
    }
  }, [])

  const handleDeleteRoadmap = async () => {
    if (!deletingRoadmap) return
    setIsDeleting(true)
    try {
      await roadmapService.deleteRoadmap(deletingRoadmap.id)
      setRoadmaps((prev) => prev.filter((r) => r.id !== deletingRoadmap.id))
      setDeletingRoadmap(null)
    } catch (err) {
      console.error('Failed to delete roadmap', err)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '36px 24px 64px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '40px',
      }}
    >
      {/* Airy Hero Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '24px',
          borderBottom: '1px solid rgb(var(--border-default) / 0.4)',
          flexWrap: 'wrap',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgb(var(--bg-brand-primary) / 0.12)',
              color: 'rgb(var(--text-brand))',
              fontWeight: 700,
              fontSize: '0.78rem',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              border: '1px solid rgb(var(--bg-brand-primary) / 0.25)',
              width: 'fit-content',
            }}
          >
            <Sparkles className="w-4 h-4" /> AI-Personalized Learning Curriculum
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: '2.25rem',
              fontWeight: 800,
              lineHeight: 1.3,
              letterSpacing: '-0.015em',
              color: 'rgb(var(--text-primary))',
            }}
          >
            Your Learning Roadmaps
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '1rem',
              color: 'rgb(var(--text-secondary))',
              maxWidth: '600px',
              lineHeight: 1.6,
            }}
          >
            Human-verified, AI-orchestrated learning paths tailored to your exact pace and career
            goals.
          </p>
        </div>

        <Link to="/learn/new">
          <Button
            variant="primary"
            style={{
              borderRadius: '999px',
              padding: '14px 28px',
              fontWeight: 700,
              fontSize: '0.95rem',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 8px 24px -4px rgb(var(--bg-brand-primary) / 0.4)',
            }}
          >
            <Plus className="w-4 h-4" />
            New Goal & Roadmap
          </Button>
        </Link>
      </div>

      {/* Spacious Roadmaps Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '32px',
        }}
      >
        {roadmaps.map((r) => {
          const completedHours = r.completedHours ?? 0
          const totalHours = r.totalHours ?? 10
          const percent = Math.min(100, Math.round((completedHours / (totalHours || 1)) * 100))
          const completedModules = r.modules.filter((m) => m.isCompleted).length

          return (
            <Card
              key={r.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '28px',
                padding: '36px 40px',
                borderRadius: '28px',
                background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
                boxShadow: '0 20px 50px -10px rgb(var(--glass-shadow) / 0.25)',
                transition:
                  'transform 240ms cubic-bezier(0.32, 0.72, 0, 1), border-color 240ms ease',
              }}
            >
              {/* Header block with domain badge & progress ring */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '24px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        padding: '4px 14px',
                        borderRadius: '999px',
                        background: 'rgb(var(--bg-brand-primary) / 0.15)',
                        color: 'rgb(var(--text-brand))',
                        border: '1px solid rgb(var(--bg-brand-primary) / 0.25)',
                        width: 'fit-content',
                      }}
                    >
                      {r.domain}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setDeletingRoadmap(r)
                      }}
                      title="Delete Course"
                      aria-label={`Delete ${r.title}`}
                      style={{
                        background: 'rgb(var(--bg-danger-subtle))',
                        color: 'rgb(var(--text-danger))',
                        border: '1px solid rgb(var(--border-danger) / 0.4)',
                        borderRadius: '999px',
                        padding: '4px 12px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                  <h2
                    style={{
                      margin: '4px 0 0 0',
                      fontSize: '1.65rem',
                      fontWeight: 900,
                      letterSpacing: '-0.02em',
                      color: 'rgb(var(--text-primary))',
                    }}
                  >
                    {r.title}
                  </h2>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0,
                  }}
                >
                  <ProgressRing value={percent} size={84} strokeWidth={8} label="Completed" />
                </div>
              </div>

              {/* Spacious Stats Card Pill Box */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '28px',
                  padding: '18px 24px',
                  borderRadius: '20px',
                  background: 'rgb(var(--bg-sunken) / 0.55)',
                  border: '1px solid rgb(var(--border-default) / 0.4)',
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.925rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  <Clock className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
                  <span>{r.totalHours}h estimated</span>
                </div>

                <div
                  style={{
                    width: '1px',
                    height: '18px',
                    background: 'rgb(var(--border-default) / 0.5)',
                  }}
                />

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.925rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-success))',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {completedModules}/{r.modules.length} modules complete
                  </span>
                </div>
              </div>

              {/* Card Action Buttons Footer */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '8px',
                  gap: '16px',
                }}
              >
                <Link to={`/learn/${r.id}`}>
                  <Button
                    variant="primary"
                    style={{
                      borderRadius: '999px',
                      padding: '12px 26px',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Continue Learning</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>

                <Link to={`/learn/${r.id}/skills`}>
                  <Button
                    variant="ghost"
                    style={{
                      borderRadius: '999px',
                      padding: '12px 20px',
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <Award className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
                    <span>Skill Tree</span>
                  </Button>
                </Link>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Confirmation Modal for Course Deletion */}
      {deletingRoadmap && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgb(var(--glass-tint) / 0.7)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            padding: '24px',
          }}
          onClick={() => {
            if (!isDeleting) setDeletingRoadmap(null)
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              borderRadius: '24px',
              background: 'rgb(var(--bg-surface))',
              border: '1px solid rgb(var(--border-subtle))',
              boxShadow: '0 25px 60px -12px rgb(var(--glass-shadow) / 0.5)',
              padding: '32px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
            }}
            onClick={(e) => {
              e.stopPropagation()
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
              <strong style={{ color: 'rgb(var(--text-primary))' }}>
                "{deletingRoadmap.title}"
              </strong>
              ? All your modules, lessons, notes, and study progress for this course will be
              removed.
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
                  setDeletingRoadmap(null)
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
                  void handleDeleteRoadmap()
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
    </div>
  )
}
