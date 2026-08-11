import React, { useState } from 'react'

export interface CitationChipProps {
  markerIndex: number
  sourceTitle: string
  quote?: string
  startSec?: number
  onSeek?: (startSec: number) => void
}

export const CitationChip: React.FC<CitationChipProps> = ({
  markerIndex,
  sourceTitle,
  quote,
  startSec,
  onSeek,
}) => {
  const [showPopover, setShowPopover] = useState(false)

  const handleClick = () => {
    if (typeof startSec === 'number' && onSeek) {
      onSeek(startSec)
    }
  }

  const formattedMin = typeof startSec === 'number' ? String(Math.floor(startSec / 60)) : '0'
  const formattedSec =
    typeof startSec === 'number' ? String(Math.floor(startSec % 60)).padStart(2, '0') : '00'

  return (
    <span
      className="citation-chip-wrapper"
      style={{ position: 'relative', display: 'inline-block', margin: '0 2px' }}
      onMouseEnter={() => {
        setShowPopover(true)
      }}
      onMouseLeave={() => {
        setShowPopover(false)
      }}
    >
      <button
        type="button"
        className="btn btn--sm"
        onClick={handleClick}
        style={{
          fontSize: '0.75rem',
          padding: '1px 6px',
          borderRadius: '10px',
          background: 'rgb(var(--bg-brand-primary) / 0.15)',
          color: 'rgb(var(--text-brand))',
          border: '1px solid rgb(var(--bg-brand-primary) / 0.3)',
          cursor: 'pointer',
          fontWeight: 600,
        }}
      >
        [{markerIndex}]
      </button>

      {showPopover && (
        <div
          className="citation-popover"
          style={{
            position: 'absolute',
            bottom: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            marginBottom: '6px',
            width: '240px',
            padding: '10px 12px',
            borderRadius: '10px',
            background: 'rgb(var(--bg-elevated))',
            border: '1px solid rgb(var(--border-default))',
            boxShadow: '0 8px 24px rgb(var(--glass-shadow) / 0.2)',
            zIndex: 100,
            fontSize: '0.8125rem',
            color: 'rgb(var(--text-primary))',
            textAlign: 'left',
          }}
        >
          <strong
            style={{ display: 'block', marginBottom: '4px', color: 'rgb(var(--text-brand))' }}
          >
            {sourceTitle} {typeof startSec === 'number' && `(${formattedMin}:${formattedSec})`}
          </strong>
          {quote && (
            <p
              style={{
                margin: 0,
                fontStyle: 'italic',
                color: 'rgb(var(--text-secondary))',
                lineHeight: '1.4',
              }}
            >
              "{quote}"
            </p>
          )}
        </div>
      )}
    </span>
  )
}
