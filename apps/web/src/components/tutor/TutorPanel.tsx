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
      className="tutor-panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: 'rgb(var(--bg-surface))',
        borderLeft: '1px solid rgb(var(--border-default))',
        fontSize: '0.875rem',
      }}
    >
      {/* Header with Mode Dropdown */}
      <div
        className="tutor-header"
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid rgb(var(--border-default))',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'rgb(var(--bg-elevated))',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1.2rem' }}>🎓</span>
          <strong style={{ color: 'rgb(var(--text-primary))', fontWeight: 600 }}>AI Tutor</strong>
        </div>

        <select
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as TutorMode)
          }}
          className="select select--sm"
          style={{
            fontSize: '0.75rem',
            padding: '4px 8px',
            borderRadius: '6px',
            background: 'rgb(var(--bg-canvas))',
            color: 'rgb(var(--text-brand))',
            border: '1px solid rgb(var(--border-default))',
            fontWeight: 600,
          }}
        >
          <option value="EXPLAIN">Direct Explanation</option>
          <option value="SOCRATIC">Socratic Guided</option>
          <option value="ELI5">ELI5 Simple</option>
          <option value="DEEP_DIVE">Deep Dive</option>
          <option value="DEBUG">Code Debug</option>
          <option value="REVIEW">Module Review</option>
        </select>
      </div>

      {/* Quick Action Bar */}
      <div
        className="tutor-quick-actions"
        style={{
          padding: '8px 12px',
          display: 'flex',
          gap: '6px',
          overflowX: 'auto',
          background: 'rgb(var(--bg-sunken))',
          borderBottom: '1px solid rgb(var(--border-default))',
        }}
      >
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => {
            void handleSend('Explain this moment simply')
          }}
          style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}
        >
          💡 Explain this
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => {
            if (onOpenQuiz) onOpenQuiz()
          }}
          style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}
        >
          📝 Quiz me
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => {
            void handleSend("Explain simply like I'm 5")
          }}
          style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}
        >
          🎈 Simpler
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => {
            void handleSend('Give me a concrete code example')
          }}
          style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}
        >
          💻 Example
        </button>
      </div>

      {/* Message List */}
      <div
        className="tutor-messages"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {messages.length === 0 && (
          <div
            style={{ textAlign: 'center', color: 'rgb(var(--text-secondary))', marginTop: '32px' }}
          >
            <p style={{ margin: 0, fontWeight: 500 }}>Ask Lumora anything about this lesson!</p>
            <span style={{ fontSize: '0.75rem', color: 'rgb(var(--text-tertiary))' }}>
              Current position: {formatMinSec(currentSec)}
            </span>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              alignSelf: msg.sender === 'USER' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
              padding: '10px 14px',
              borderRadius: '12px',
              background:
                msg.sender === 'USER' ? 'rgb(var(--bg-brand-primary))' : 'rgb(var(--bg-elevated))',
              color:
                msg.sender === 'USER' ? 'rgb(var(--text-on-brand))' : 'rgb(var(--text-primary))',
              border: msg.sender === 'USER' ? 'none' : '1px solid rgb(var(--border-default))',
              boxShadow: '0 2px 8px rgb(var(--glass-shadow) / 0.1)',
            }}
          >
            <p style={{ margin: 0, lineHeight: 1.5 }}>{msg.content}</p>

            {/* Citations */}
            {msg.citations && msg.citations.length > 0 && (
              <div
                style={{
                  marginTop: '8px',
                  paddingTop: '6px',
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
              gap: '8px',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <span className="spinner" /> Lumora is thinking...
            <button
              type="button"
              className="btn btn--secondary btn--xs"
              onClick={handleStopGenerating}
              style={{ marginLeft: 'auto' }}
            >
              Stop generating
            </button>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area with Timestamp Action */}
      <div
        className="tutor-input-area"
        style={{
          padding: '12px',
          borderTop: '1px solid rgb(var(--border-default))',
          background: 'rgb(var(--bg-elevated))',
        }}
      >
        <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
          <button
            type="button"
            className="btn btn--outline btn--xs"
            onClick={() => {
              void handleSend(`What did he just say at ${formatMinSec(currentSec)}?`)
            }}
            style={{ fontSize: '0.75rem', flex: 1 }}
          >
            ⏱️ Ask about this moment ({formatMinSec(currentSec)})
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleSend()
          }}
          style={{ display: 'flex', gap: '8px' }}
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
            style={{ flex: 1, fontSize: '0.875rem' }}
          />
          <button
            type="submit"
            className="btn btn--primary"
            disabled={!inputQuery.trim() || isGenerating}
          >
            Send
          </button>
        </form>
      </div>
    </div>
  )
}
