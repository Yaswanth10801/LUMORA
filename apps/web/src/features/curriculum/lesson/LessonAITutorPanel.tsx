import { Play, Send, User } from 'lucide-react'

import { AITutorAvatar } from '../../../components/tutor/AITutorAvatar'

import type { TutorMessageItem, TutorMode } from '../../../services/tutor.service'
import type { RefObject } from 'react'

export interface LessonAITutorPanelProps {
  tutorMode: TutorMode
  setTutorMode: (m: TutorMode) => void
  tutorMessages: TutorMessageItem[]
  tutorInput: string
  setTutorInput: (v: string) => void
  tutorLoading: boolean
  tutorEndRef: RefObject<HTMLDivElement | null>
  currentSkillName?: string
  currentChapterTitle?: string
  skillMastery?: number
  onSendMessage: (customQuery?: string) => Promise<void>
  onSeekToTimestamp: (seconds: number) => void
}

export function LessonAITutorPanel({
  tutorMode,
  setTutorMode,
  tutorMessages,
  tutorInput,
  setTutorInput,
  tutorLoading,
  tutorEndRef,
  currentSkillName = 'Web Protocols',
  currentChapterTitle = 'HTTP/2 Binary Framing',
  skillMastery = 72,
  onSendMessage,
  onSeekToTimestamp,
}: LessonAITutorPanelProps) {
  const suggestedPrompts = [
    {
      label: '💡 Explain simply',
      query: 'Explain the core intuition and mental models behind this lesson simply',
    },
    {
      label: '❓ Test my understanding',
      query: 'Ask me 2 interactive conceptual questions to test my understanding of this topic',
    },
    {
      label: '⚡ Real-world example',
      query:
        'Give me a concrete real-world engineering scenario where this topic makes a difference',
    },
    {
      label: '🔬 Deep dive',
      query: 'Explain the internal architecture and low-level mechanics behind this concept',
    },
  ]

  return (
    <div className="lesson-tutor-card">
      {/* Header Bar */}
      <div className="lesson-tutor-header">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AITutorAvatar size="sm" showStatus isOnline />
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: '0.875rem',
                  fontWeight: 800,
                  color: 'rgb(var(--text-primary))',
                  lineHeight: 1.2,
                }}
              >
                Lumora AI Tutor
              </h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'rgb(var(--text-secondary))' }}>
                Context-grounded companion
              </p>
            </div>
          </div>

          {/* Mode Selector */}
          <select
            aria-label="Tutor explanation mode"
            value={tutorMode}
            onChange={(e) => {
              setTutorMode(e.target.value as TutorMode)
            }}
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              padding: '6px 10px',
              borderRadius: '10px',
              border: '1px solid rgb(var(--border-subtle))',
              backgroundColor: 'rgb(var(--bg-surface))',
              color: 'rgb(var(--text-brand))',
              cursor: 'pointer',
            }}
          >
            <option value="EXPLAIN">💡 Explain</option>
            <option value="SOCRATIC">❓ Socratic</option>
            <option value="ELI5">🎈 ELI5</option>
            <option value="DEEP_DIVE">🔬 Deep Dive</option>
            <option value="DEBUG">🐛 Debug</option>
          </select>
        </div>

        {/* Learning Context Indicator */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '12px',
            border: '1px solid rgb(var(--border-subtle))',
            backgroundColor: 'rgb(var(--bg-sunken))',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            fontSize: '0.75rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
              <span style={{ color: 'rgb(var(--text-tertiary))' }}>Target:</span>
              <span
                style={{
                  fontWeight: 700,
                  color: 'rgb(var(--text-brand))',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {currentSkillName}
              </span>
            </div>
            <span
              style={{
                fontFamily: 'var(--font-mono, monospace)',
                fontWeight: 800,
                fontSize: '0.7rem',
                padding: '2px 8px',
                borderRadius: '6px',
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                color: 'rgb(var(--text-brand))',
                flexShrink: 0,
              }}
            >
              {skillMastery}% Mastery
            </span>
          </div>

          <div
            style={{
              fontSize: '0.725rem',
              color: 'rgb(var(--text-secondary))',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ color: 'rgb(var(--text-tertiary))' }}>Focus: </span>
            <span>{currentChapterTitle}</span>
          </div>
        </div>
      </div>

      {/* Message Stream */}
      <div
        className="lesson-tutor-feed"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-busy={tutorLoading}
      >
        {tutorMessages.map((msg) => {
          const isUser = msg.sender === 'USER'
          return (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                flexDirection: isUser ? 'row-reverse' : 'row',
              }}
            >
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  border: '1px solid rgb(var(--border-subtle))',
                  backgroundColor: isUser ? 'rgb(var(--bg-sunken))' : 'rgb(var(--bg-brand-subtle))',
                  color: isUser ? 'rgb(var(--text-primary))' : 'rgb(var(--text-brand))',
                }}
              >
                {isUser ? <User className="w-3.5 h-3.5" /> : <AITutorAvatar size="xs" />}
              </div>

              <div
                className={`lesson-tutor-msg ${isUser ? 'lesson-tutor-msg--user' : 'lesson-tutor-msg--bot'}`}
              >
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{msg.content}</p>

                {/* Grounded Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div
                    style={{
                      marginTop: '10px',
                      paddingTop: '8px',
                      borderTop: '1px solid rgb(var(--border-subtle))',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        color: 'rgb(var(--text-tertiary))',
                      }}
                    >
                      Citations:
                    </span>
                    {msg.citations.map((cite) => (
                      <button
                        key={cite.chunkId}
                        type="button"
                        aria-label={`Jump to citation: ${cite.quote.slice(0, 45)}`}
                        onClick={() => {
                          onSeekToTimestamp(80)
                        }}
                        style={{
                          textAlign: 'left',
                          fontSize: '0.75rem',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          border: '1px solid rgb(var(--border-subtle))',
                          backgroundColor: 'rgb(var(--bg-sunken))',
                          color: 'rgb(var(--text-brand))',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px',
                        }}
                      >
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          📍 &ldquo;{cite.quote.slice(0, 36)}...&rdquo;
                        </span>
                        <Play
                          className="w-2.5 h-2.5 flex-shrink-0 fill-current"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        })}

        {tutorLoading && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '12px',
              border: '1px solid rgb(var(--border-subtle))',
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              color: 'rgb(var(--text-brand))',
              fontSize: '0.75rem',
              fontWeight: 600,
              width: 'fit-content',
            }}
          >
            <div
              className="w-3.5 h-3.5 border-2 border-t-transparent rounded-full animate-spin"
              style={{ borderColor: 'rgb(var(--text-brand))' }}
            />
            <span>Thinking and formulating explanation...</span>
          </div>
        )}
        <div ref={tutorEndRef} />
      </div>

      {/* Suggested Prompts Strip */}
      <div
        style={{
          padding: '8px 14px',
          borderTop: '1px solid rgb(var(--border-subtle) / 0.6)',
          backgroundColor: 'rgb(var(--bg-sunken))',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          overflowX: 'auto',
        }}
      >
        {suggestedPrompts.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => void onSendMessage(p.query)}
            style={{
              padding: '4px 12px',
              borderRadius: '999px',
              border: '1px solid rgb(var(--border-subtle))',
              backgroundColor: 'rgb(var(--bg-surface))',
              color: 'rgb(var(--text-secondary))',
              fontSize: '0.725rem',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Input Row */}
      <div className="lesson-tutor-footer">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!tutorInput.trim() || tutorLoading) return
            void onSendMessage()
          }}
          style={{ position: 'relative', width: '100%', display: 'flex', alignItems: 'center' }}
        >
          <input
            type="text"
            value={tutorInput}
            aria-label="Ask Lumora Tutor a question"
            onChange={(e) => {
              setTutorInput(e.target.value)
            }}
            placeholder="Ask Lumora Tutor anything..."
            className="lesson-tutor-input"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={!tutorInput.trim() || tutorLoading}
            style={{
              position: 'absolute',
              right: '6px',
              padding: '6px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: 'rgb(var(--bg-brand-primary))',
              color: 'rgb(var(--text-on-brand))',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: !tutorInput.trim() || tutorLoading ? 0.4 : 1,
            }}
            title="Send prompt"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  )
}
