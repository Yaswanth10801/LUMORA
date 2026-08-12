import React, { useState } from 'react'

import { workspaceApiService, type WorkspaceHighlight } from '../../services/workspace.service'

interface HighlightPanelProps {
  highlights: WorkspaceHighlight[]
  onSeek?: ((sec: number) => void) | undefined
  onHighlightAdded?: (() => void) | undefined
}

export const HighlightPanel: React.FC<HighlightPanelProps> = ({
  highlights,
  onSeek,
  onHighlightAdded,
}) => {
  const [selectedColor, setSelectedColor] = useState<'YELLOW' | 'CYAN' | 'EMERALD' | 'MAGENTA'>(
    'YELLOW',
  )
  const [commentText] = useState('')

  const handleCreateHighlight = async () => {
    const selectedText = window.getSelection()?.toString() ?? 'Highlighted transcript segment'
    await workspaceApiService.addHighlight({
      text: selectedText,
      color: selectedColor,
      comment: commentText || null,
      resourceId: 'res-current',
      startSec: 120,
    })
    if (onHighlightAdded) onHighlightAdded()
  }

  const formatMinSec = (sec?: number | null) => {
    if (sec == null) return ''
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${String(m)}:${s < 10 ? '0' : ''}${String(s)}`
  }

  const colorMap = {
    YELLOW: 'rgb(var(--warning-500))',
    CYAN: 'rgb(var(--info-500))',
    EMERALD: 'rgb(var(--success-500))',
    MAGENTA: 'rgb(var(--accent-500))',
  }

  return (
    <div
      className="highlight-panel-card"
      style={{
        borderRadius: '24px',
        background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
        backdropFilter: 'blur(24px)',
        border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1.1rem' }}>🖍️</span>
          <h3
            style={{
              margin: 0,
              fontWeight: 700,
              fontSize: '1rem',
              color: 'rgb(var(--text-primary))',
            }}
          >
            Highlights ({highlights.length})
          </h3>
        </div>

        {/* Color picker */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {(['YELLOW', 'CYAN', 'EMERALD', 'MAGENTA'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setSelectedColor(c)
              }}
              style={{
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                background: colorMap[c],
                border: selectedColor === c ? '2px solid rgb(var(--text-primary))' : 'none',
                cursor: 'pointer',
              }}
              title={c}
            />
          ))}
          <button
            type="button"
            className="btn btn--secondary btn--xs"
            onClick={() => {
              void handleCreateHighlight()
            }}
            style={{ borderRadius: '999px', marginLeft: '6px' }}
          >
            + Highlight Selection
          </button>
        </div>
      </div>

      {/* List of Highlights */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {highlights.length === 0 ? (
          <div
            style={{
              fontSize: '0.85rem',
              color: 'rgb(var(--text-secondary))',
              textAlign: 'center',
              padding: '16px 0',
            }}
          >
            No highlights created yet. Select text in transcript to highlight!
          </div>
        ) : (
          highlights.map((hl) => {
            const startSec = hl.startSec
            return (
              <div
                key={hl.id}
                style={{
                  padding: '12px 16px',
                  borderRadius: '16px',
                  background: 'rgb(var(--bg-elevated))',
                  borderLeft: `4px solid ${colorMap[hl.color]}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span
                    style={{
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      color: 'rgb(var(--text-primary))',
                    }}
                  >
                    "{hl.text}"
                  </span>
                  {startSec != null && onSeek && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--xs"
                      onClick={() => {
                        onSeek(startSec)
                      }}
                      style={{ borderRadius: '999px', fontSize: '0.75rem' }}
                    >
                      ⏱️ {formatMinSec(startSec)}
                    </button>
                  )}
                </div>
                {hl.comment && (
                  <span
                    style={{
                      fontSize: '0.8rem',
                      color: 'rgb(var(--text-secondary))',
                      fontStyle: 'italic',
                    }}
                  >
                    💬 {hl.comment}
                  </span>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
