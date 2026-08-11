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
    <div
      className="tutor-panel-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 120px)',
        maxWidth: '1100px',
        margin: '0 auto',
        borderRadius: '24px',
        background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
        boxShadow: '0 20px 50px -10px rgb(var(--glass-shadow) / 0.35)',
        overflow: 'hidden',
        fontSize: '0.875rem',
      }}
    >
      {/* Header with Mode Selector */}
      <div
        className="tutor-header"
        style={{
          padding: '16px 24px',
          borderBottom: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'rgb(var(--bg-elevated) / 0.6)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '12px',
              background: 'rgb(var(--bg-brand-primary) / 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
              border: '1px solid rgb(var(--bg-brand-primary) / 0.3)',
              boxShadow: '0 0 16px rgb(var(--bg-brand-primary) / 0.2)',
            }}
          >
            ✨
          </div>
          <div>
            <h3
              style={{
                margin: 0,
                color: 'rgb(var(--text-primary))',
                fontWeight: 700,
                fontSize: '1.05rem',
              }}
            >
              Lumora AI Tutor
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'rgb(var(--text-secondary))' }}>
              Real-time transcript-grounded tutor ({formatMinSec(currentSec)})
            </span>
          </div>
        </div>

        <select
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as TutorMode)
          }}
          className="select select--sm"
          style={{
            fontSize: '0.8rem',
            padding: '6px 12px',
            borderRadius: '999px',
            background: 'rgb(var(--bg-canvas))',
            color: 'rgb(var(--text-brand))',
            border: '1px solid rgb(var(--bg-brand-primary) / 0.3)',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgb(var(--glass-shadow) / 0.1)',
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

      {/* Quick Action Bar */}
      <div
        className="tutor-quick-actions"
        style={{
          padding: '10px 20px',
          display: 'flex',
          gap: '8px',
          overflowX: 'auto',
          background: 'rgb(var(--bg-sunken) / 0.4)',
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
            fontSize: '0.78rem',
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
            fontSize: '0.78rem',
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
            fontSize: '0.78rem',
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
            fontSize: '0.78rem',
            border: '1px solid rgb(var(--border-default))',
          }}
        >
          💻 Example
        </button>
      </div>

      {/* Message Stream */}
      <div
        className="tutor-messages"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {messages.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              color: 'rgb(var(--text-secondary))',
              margin: 'auto 0',
              padding: '40px 20px',
            }}
          >
            <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>✨</div>
            <h4
              style={{
                margin: '0 0 6px 0',
                fontSize: '1.1rem',
                color: 'rgb(var(--text-primary))',
                fontWeight: 700,
              }}
            >
              Ask Lumora anything about your lesson!
            </h4>
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'rgb(var(--text-secondary))' }}>
              I can answer concepts, generate quizzes, debug code, and cite exact timestamps.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              alignSelf: msg.sender === 'USER' ? 'flex-end' : 'flex-start',
              maxWidth: '82%',
              padding: '14px 18px',
              borderRadius: msg.sender === 'USER' ? '20px 20px 4px 20px' : '20px 20px 20px 4px',
              background:
                msg.sender === 'USER' ? 'rgb(var(--bg-brand-primary))' : 'rgb(var(--bg-elevated))',
              color:
                msg.sender === 'USER' ? 'rgb(var(--text-on-brand))' : 'rgb(var(--text-primary))',
              border: msg.sender === 'USER' ? 'none' : '1px solid rgb(var(--border-default))',
              boxShadow:
                msg.sender === 'USER'
                  ? '0 8px 24px -4px rgb(var(--bg-brand-primary) / 0.4)'
                  : '0 4px 16px rgb(var(--glass-shadow) / 0.15)',
              lineHeight: 1.6,
            }}
          >
            <p style={{ margin: 0 }}>{msg.content}</p>

            {/* Citations */}
            {msg.citations && msg.citations.length > 0 && (
              <div
                style={{
                  marginTop: '10px',
                  paddingTop: '8px',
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
              gap: '10px',
              padding: '12px 18px',
              borderRadius: '16px',
              background: 'rgb(var(--bg-elevated))',
              color: 'rgb(var(--text-brand))',
              width: 'fit-content',
            }}
          >
            <span className="spinner" /> Lumora is thinking...
            <button
              type="button"
              className="btn btn--secondary btn--xs"
              onClick={handleStopGenerating}
              style={{ marginLeft: '12px', borderRadius: '999px' }}
            >
              Stop generating
            </button>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div
        className="tutor-input-area"
        style={{
          padding: '16px 20px',
          borderTop: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
          background: 'rgb(var(--bg-elevated) / 0.8)',
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleSend()
          }}
          style={{ display: 'flex', gap: '10px', alignItems: 'center' }}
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
              padding: '12px 20px',
              fontSize: '0.9rem',
              background: 'rgb(var(--bg-canvas))',
              border: '1px solid rgb(var(--border-default))',
            }}
          />
          <button
            type="submit"
            className="btn btn--primary"
            disabled={!inputQuery.trim() || isGenerating}
            style={{ borderRadius: '999px', padding: '12px 24px', fontWeight: 600 }}
          >
            Send
          </button>
        </form>
      </div>
    </div>
  )
}
