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
  const requestControllerRef = useRef<AbortController | null>(null)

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
    const controller = new AbortController()
    requestControllerRef.current = controller

    try {
      const res = await tutorApiService.chat({
        sessionId,
        query: queryToSend,
        mode,
        resourceId,
        currentSec,
        signal: controller.signal,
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
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      const errorMessage: TutorMessageItem = {
        id: `err-${String(Date.now())}`,
        sender: 'TUTOR',
        content:
          error instanceof TypeError
            ? 'The local tutor service is unavailable. Start the API server, then try again.'
            : 'I am temporarily unable to respond. Please try again shortly.',
        mode,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      if (requestControllerRef.current === controller) requestControllerRef.current = null
      setIsGenerating(false)
    }
  }

  const handleStopGenerating = () => {
    requestControllerRef.current?.abort()
  }

  useEffect(() => () => requestControllerRef.current?.abort(), [])

  const formatMinSec = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${String(m)}:${s < 10 ? '0' : ''}${String(s)}`
  }

  return (
    <div className="w-full max-w-6xl mx-auto py-6 px-4">
      <div
        className="tutor-panel-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(90vh - 60px)',
          minHeight: '680px',
          borderRadius: '32px',
          background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
          backdropFilter: 'blur(32px) saturate(200%)',
          WebkitBackdropFilter: 'blur(32px) saturate(200%)',
          border: '1px solid rgb(var(--glass-edge) / 0.15)',
          boxShadow:
            '0 32px 80px -16px rgb(var(--glass-shadow) / 0.35), inset 0 1px 0 rgb(var(--glass-highlight) / 0.12)',
          overflow: 'hidden',
        }}
      >
        {/* Spacious Glass Header with Mode Selector */}
        <div
          className="tutor-header"
          style={{
            padding: '24px 40px',
            borderBottom: '1px solid rgb(var(--glass-edge) / 0.12)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'rgb(var(--bg-elevated) / 0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '16px',
                background: 'rgb(var(--bg-brand-primary) / 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.4rem',
                border: '1px solid rgb(var(--bg-brand-primary) / 0.3)',
                boxShadow: '0 8px 24px -4px rgb(var(--bg-brand-primary) / 0.25)',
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
                  fontSize: '1.25rem',
                  letterSpacing: '-0.015em',
                }}
              >
                Lumora AI Tutor
              </h3>
              <span
                style={{
                  fontSize: '0.85rem',
                  color: 'rgb(var(--text-secondary))',
                  display: 'block',
                  marginTop: '4px',
                  fontWeight: 500,
                }}
              >
                Real-time transcript-grounded tutor ({formatMinSec(currentSec)})
              </span>
            </div>
          </div>

          <select
            aria-label="Tutor mode"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as TutorMode)
            }}
            className="select"
            style={{
              fontSize: '0.9rem',
              padding: '10px 22px',
              borderRadius: '999px',
              background: 'rgb(var(--bg-canvas) / 0.8)',
              color: 'rgb(var(--text-brand))',
              border: '1px solid rgb(var(--bg-brand-primary) / 0.35)',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 4px 16px rgb(var(--glass-shadow) / 0.15)',
              outline: 'none',
              transition: 'all 0.2s ease',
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
            padding: '16px 40px',
            display: 'flex',
            gap: '14px',
            overflowX: 'auto',
            background: 'rgb(var(--bg-sunken) / 0.25)',
            borderBottom: '1px solid rgb(var(--glass-edge) / 0.12)',
            alignItems: 'center',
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
              padding: '8px 20px',
              fontSize: '0.85rem',
              fontWeight: 500,
              border: '1px solid rgb(var(--border-default) / 0.6)',
              background: 'rgb(var(--bg-surface) / 0.5)',
              transition: 'all 0.2s ease',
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
              padding: '8px 20px',
              fontSize: '0.85rem',
              fontWeight: 500,
              border: '1px solid rgb(var(--border-default) / 0.6)',
              background: 'rgb(var(--bg-surface) / 0.5)',
              transition: 'all 0.2s ease',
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
              padding: '8px 20px',
              fontSize: '0.85rem',
              fontWeight: 500,
              border: '1px solid rgb(var(--border-default) / 0.6)',
              background: 'rgb(var(--bg-surface) / 0.5)',
              transition: 'all 0.2s ease',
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
              padding: '8px 20px',
              fontSize: '0.85rem',
              fontWeight: 500,
              border: '1px solid rgb(var(--border-default) / 0.6)',
              background: 'rgb(var(--bg-surface) / 0.5)',
              transition: 'all 0.2s ease',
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
            padding: '40px 48px',
            display: 'flex',
            flexDirection: 'column',
            gap: '28px',
          }}
        >
          {messages.length === 0 && (
            <div
              style={{
                textAlign: 'center',
                color: 'rgb(var(--text-secondary))',
                margin: 'auto 0',
                padding: '64px 24px',
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '24px',
                  background: 'rgb(var(--bg-brand-primary) / 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2rem',
                  margin: '0 auto 20px auto',
                  border: '1px solid rgb(var(--bg-brand-primary) / 0.2)',
                }}
              >
                ✨
              </div>
              <h4
                style={{
                  margin: '0 0 10px 0',
                  fontSize: '1.35rem',
                  color: 'rgb(var(--text-primary))',
                  fontWeight: 800,
                  letterSpacing: '-0.01em',
                }}
              >
                Ask Lumora anything about your lesson!
              </h4>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.975rem',
                  color: 'rgb(var(--text-secondary))',
                  maxWidth: '500px',
                  marginLeft: 'auto',
                  marginRight: 'auto',
                  lineHeight: 1.65,
                }}
              >
                Ask for explanations, generate quizzes, debug code snippets, or explore key video
                timestamps.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                alignSelf: msg.sender === 'USER' ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                padding: '20px 28px',
                borderRadius: msg.sender === 'USER' ? '26px 26px 6px 26px' : '26px 26px 26px 6px',
                background:
                  msg.sender === 'USER'
                    ? 'rgb(var(--bg-brand-primary))'
                    : 'rgb(var(--bg-elevated) / 0.85)',
                color:
                  msg.sender === 'USER' ? 'rgb(var(--text-on-brand))' : 'rgb(var(--text-primary))',
                border:
                  msg.sender === 'USER' ? 'none' : '1px solid rgb(var(--border-default) / 0.5)',
                boxShadow:
                  msg.sender === 'USER'
                    ? '0 12px 32px -8px rgb(var(--bg-brand-primary) / 0.35)'
                    : '0 8px 24px rgb(var(--glass-shadow) / 0.15)',
                lineHeight: 1.75,
                fontSize: '0.975rem',
              }}
            >
              <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{msg.content}</p>

              {/* Citations */}
              {msg.citations && msg.citations.length > 0 && (
                <div
                  style={{
                    marginTop: '16px',
                    paddingTop: '12px',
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
                gap: '14px',
                padding: '16px 26px',
                borderRadius: '22px',
                background: 'rgb(var(--bg-elevated) / 0.9)',
                color: 'rgb(var(--text-brand))',
                width: 'fit-content',
                fontSize: '0.925rem',
                fontWeight: 600,
                border: '1px solid rgb(var(--bg-brand-primary) / 0.25)',
                boxShadow: '0 8px 24px rgb(var(--glass-shadow) / 0.15)',
              }}
            >
              <span className="spinner" /> Lumora is thinking...
              <button
                type="button"
                className="btn btn--secondary btn--xs"
                onClick={handleStopGenerating}
                style={{
                  marginLeft: '16px',
                  borderRadius: '999px',
                  padding: '6px 16px',
                  fontSize: '0.8rem',
                }}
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
            padding: '24px 40px',
            borderTop: '1px solid rgb(var(--glass-edge) / 0.12)',
            background: 'rgb(var(--bg-elevated) / 0.65)',
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSend()
            }}
            style={{ display: 'flex', gap: '16px', alignItems: 'center' }}
          >
            <input
              aria-label="Ask Lumora a question"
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
                padding: '16px 28px',
                fontSize: '0.975rem',
                background: 'rgb(var(--bg-canvas) / 0.9)',
                border: '1px solid rgb(var(--border-default) / 0.8)',
                boxShadow: 'inset 0 2px 6px rgb(var(--glass-shadow) / 0.12)',
                outline: 'none',
                color: 'rgb(var(--text-primary))',
              }}
            />
            <button
              type="submit"
              className="btn btn--primary"
              disabled={!inputQuery.trim() || isGenerating}
              style={{
                borderRadius: '999px',
                padding: '16px 32px',
                fontWeight: 700,
                fontSize: '0.975rem',
                background: 'rgb(var(--bg-brand-primary))',
                border: 'none',
                boxShadow: '0 8px 24px -4px rgb(var(--bg-brand-primary) / 0.4)',
                cursor: inputQuery.trim() && !isGenerating ? 'pointer' : 'not-allowed',
                opacity: inputQuery.trim() && !isGenerating ? 1 : 0.6,
                transition: 'all 0.2s ease',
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
