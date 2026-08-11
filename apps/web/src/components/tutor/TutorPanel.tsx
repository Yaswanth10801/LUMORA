import React, { useState, useEffect, useRef } from 'react'

import {
  tutorApiService,
  type TutorMode,
  type TutorMessageItem,
} from '../../services/tutor.service'
import { CitationChip } from '../CitationChip'

export interface TutorPanelProps {
  resourceId?: string | undefined
  currentSec?: number | undefined
  onSeek?: ((startSec: number) => void) | undefined
  onOpenQuiz?: (() => void) | undefined
}

export const TutorPanel: React.FC<TutorPanelProps> = ({
  resourceId,
  currentSec = 0,
  onSeek,
  onOpenQuiz,
}) => {
  const [sessionId, setSessionId] = useState<string | undefined>()
  const [mode, setMode] = useState<TutorMode>('EXPLAIN')
  const [messages, setMessages] = useState<TutorMessageItem[]>([])
  const [inputQuery, setInputQuery] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = async (overrideQuery?: string) => {
    const queryToSend = overrideQuery ?? inputQuery
    if (!queryToSend.trim() || isGenerating) return

    const userMessage: TutorMessageItem = {
      id: `temp-${String(Date.now())}`,
      sender: 'USER',
      content: queryToSend,
      mode,
      startSec: currentSec,
      createdAt: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMessage])
    if (!overrideQuery) setInputQuery('')
    setIsGenerating(true)

    try {
      const res = await tutorApiService.chat({
        sessionId,
        query: queryToSend,
        mode,
        resourceId,
        currentSec,
      })

      if (!sessionId) setSessionId(res.sessionId)

      const tutorMessage: TutorMessageItem = {
        id: `tutor-${String(Date.now())}`,
        sender: 'TUTOR',
        content: res.reply,
        mode: res.mode,
        citations: res.citations,
        createdAt: new Date().toISOString(),
      }

      setMessages((prev) => [...prev, tutorMessage])
    } catch {
      const errorMessage: TutorMessageItem = {
        id: `err-${String(Date.now())}`,
        sender: 'TUTOR',
        content: 'I am temporarily unable to respond. Please check your connection and try again.',
        mode,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsGenerating(false)
    }
  }

  const handleStopGenerating = () => {
    setIsGenerating(false)
  }

  const formatMinSec = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${String(m)}:${s < 10 ? '0' : ''}${String(s)}`
  }

  return (
    <div className="w-full max-w-5xl mx-auto py-4 px-2">
      <div
        className="tutor-panel-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(88vh - 80px)',
          minHeight: '640px',
          borderRadius: '28px',
          background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
          backdropFilter: 'blur(28px) saturate(200%)',
          WebkitBackdropFilter: 'blur(28px) saturate(200%)',
          border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
          boxShadow:
            '0 24px 60px -12px rgb(var(--glass-shadow) / 0.4), inset 0 1px 0 rgb(var(--glass-highlight) / 0.2)',
          overflow: 'hidden',
        }}
      >
        {/* Spacious Glass Header with Mode Selector */}
        <div
          className="tutor-header"
          style={{
            padding: '20px 32px',
            borderBottom: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'rgb(var(--bg-elevated) / 0.5)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '14px',
                background: 'rgb(var(--bg-brand-primary) / 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.3rem',
                border: '1px solid rgb(var(--bg-brand-primary) / 0.35)',
                boxShadow: '0 0 20px rgb(var(--bg-brand-primary) / 0.25)',
              }}
            >
              ✨
            </div>
            <div>
              <h3
                style={{
                  margin: 0,
                  color: 'rgb(var(--text-primary))',
                  fontWeight: 800,
                  fontSize: '1.15rem',
                  letterSpacing: '-0.01em',
                }}
              >
                Lumora AI Tutor
              </h3>
              <span
                style={{
                  fontSize: '0.8rem',
                  color: 'rgb(var(--text-secondary))',
                  display: 'block',
                  marginTop: '2px',
                }}
              >
                Real-time transcript-grounded tutor ({formatMinSec(currentSec)})
              </span>
            </div>
          </div>

          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as TutorMode)
            }}
            className="select"
            style={{
              fontSize: '0.85rem',
              padding: '8px 16px',
              borderRadius: '999px',
              background: 'rgb(var(--bg-canvas))',
              color: 'rgb(var(--text-brand))',
              border: '1px solid rgb(var(--bg-brand-primary) / 0.35)',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgb(var(--glass-shadow) / 0.15)',
            }}
          >
            <option value="EXPLAIN">💡 Direct Explanation</option>
            <option value="SOCRATIC">❓ Socratic Guided</option>
            <option value="ELI5">🎈 ELI5 Simple</option>
            <option value="DEEP_DIVE">🔬 Deep Dive</option>
            <option value="DEBUG">🐛 Code Debug</option>
            <option value="REVIEW">📝 Module Review</option>
          </select>
        </div>

        {/* Airy Quick Action Bar */}
        <div
          className="tutor-quick-actions"
          style={{
            padding: '12px 32px',
            display: 'flex',
            gap: '10px',
            overflowX: 'auto',
            background: 'rgb(var(--bg-sunken) / 0.3)',
            borderBottom: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
          }}
        >
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => {
              void handleSend('Explain this moment simply')
            }}
            style={{
              whiteSpace: 'nowrap',
              borderRadius: '999px',
              padding: '6px 14px',
              fontSize: '0.8rem',
              border: '1px solid rgb(var(--border-default))',
            }}
          >
            💡 Explain this
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => {
              if (onOpenQuiz) onOpenQuiz()
            }}
            style={{
              whiteSpace: 'nowrap',
              borderRadius: '999px',
              padding: '6px 14px',
              fontSize: '0.8rem',
              border: '1px solid rgb(var(--border-default))',
            }}
          >
            📝 Quiz me
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => {
              void handleSend("Explain simply like I'm 5")
            }}
            style={{
              whiteSpace: 'nowrap',
              borderRadius: '999px',
              padding: '6px 14px',
              fontSize: '0.8rem',
              border: '1px solid rgb(var(--border-default))',
            }}
          >
            🎈 Simpler
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => {
              void handleSend('Give me a concrete code example')
            }}
            style={{
              whiteSpace: 'nowrap',
              borderRadius: '999px',
              padding: '6px 14px',
              fontSize: '0.8rem',
              border: '1px solid rgb(var(--border-default))',
            }}
          >
            💻 Example
          </button>
        </div>

        {/* Spacious Message Stream */}
        <div
          className="tutor-messages"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '32px 36px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          {messages.length === 0 && (
            <div
              style={{
                textAlign: 'center',
                color: 'rgb(var(--text-secondary))',
                margin: 'auto 0',
                padding: '60px 24px',
              }}
            >
              <div style={{ fontSize: '3rem', marginBottom: '16px' }}>✨</div>
              <h4
                style={{
                  margin: '0 0 8px 0',
                  fontSize: '1.25rem',
                  color: 'rgb(var(--text-primary))',
                  fontWeight: 800,
                }}
              >
                Ask Lumora anything about your lesson!
              </h4>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.925rem',
                  color: 'rgb(var(--text-secondary))',
                  maxWidth: '440px',
                  marginLeft: 'auto',
                  marginRight: 'auto',
                  lineHeight: 1.6,
                }}
              >
                Ask for explanations, generate quizzes, debug code snippets, or ask about video
                timestamps.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                alignSelf: msg.sender === 'USER' ? 'flex-end' : 'flex-start',
                maxWidth: '78%',
                padding: '16px 22px',
                borderRadius: msg.sender === 'USER' ? '22px 22px 4px 22px' : '22px 22px 22px 4px',
                background:
                  msg.sender === 'USER'
                    ? 'rgb(var(--bg-brand-primary))'
                    : 'rgb(var(--bg-elevated))',
                color:
                  msg.sender === 'USER' ? 'rgb(var(--text-on-brand))' : 'rgb(var(--text-primary))',
                border: msg.sender === 'USER' ? 'none' : '1px solid rgb(var(--border-default))',
                boxShadow:
                  msg.sender === 'USER'
                    ? '0 10px 28px -6px rgb(var(--bg-brand-primary) / 0.45)'
                    : '0 6px 20px rgb(var(--glass-shadow) / 0.18)',
                lineHeight: 1.7,
                fontSize: '0.925rem',
              }}
            >
              <p style={{ margin: 0 }}>{msg.content}</p>

              {/* Citations */}
              {msg.citations && msg.citations.length > 0 && (
                <div
                  style={{
                    marginTop: '12px',
                    paddingTop: '10px',
                    borderTop: '1px solid rgb(var(--border-default) / 0.3)',
                  }}
                >
                  {msg.citations.map((c) => (
                    <CitationChip
                      key={`${String(c.markerIndex)}-${c.chunkId}`}
                      markerIndex={c.markerIndex}
                      sourceTitle="Lesson Context"
                      quote={c.quote}
                      startSec={currentSec}
                      {...(onSeek ? { onSeek } : {})}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}

          {isGenerating && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '14px 22px',
                borderRadius: '20px',
                background: 'rgb(var(--bg-elevated))',
                color: 'rgb(var(--text-brand))',
                width: 'fit-content',
                fontSize: '0.9rem',
                fontWeight: 500,
              }}
            >
              <span className="spinner" /> Lumora is thinking...
              <button
                type="button"
                className="btn btn--secondary btn--xs"
                onClick={handleStopGenerating}
                style={{ marginLeft: '16px', borderRadius: '999px', padding: '4px 12px' }}
              >
                Stop generating
              </button>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Spacious Floating Input Bar */}
        <div
          className="tutor-input-area"
          style={{
            padding: '20px 32px',
            borderTop: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
            background: 'rgb(var(--bg-elevated) / 0.7)',
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSend()
            }}
            style={{ display: 'flex', gap: '12px', alignItems: 'center' }}
          >
            <input
              type="text"
              className="input"
              value={inputQuery}
              onChange={(e) => {
                setInputQuery(e.target.value)
              }}
              placeholder="Ask Lumora a question..."
              disabled={isGenerating}
              style={{
                flex: 1,
                borderRadius: '999px',
                padding: '14px 24px',
                fontSize: '0.95rem',
                background: 'rgb(var(--bg-canvas))',
                border: '1px solid rgb(var(--border-default))',
                boxShadow: 'inset 0 2px 4px rgb(var(--glass-shadow) / 0.1)',
              }}
            />
            <button
              type="submit"
              className="btn btn--primary"
              disabled={!inputQuery.trim() || isGenerating}
              style={{
                borderRadius: '999px',
                padding: '14px 28px',
                fontWeight: 700,
                fontSize: '0.95rem',
              }}
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
