import { Play, Send, User } from 'lucide-react'
import type { RefObject } from 'react'
import { AITutorAvatar } from '../../../components/tutor/AITutorAvatar'
import type { TutorMessageItem, TutorMode } from '../../../services/tutor.service'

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
      label: '💡 Explain this segment',
      query: 'Explain the current video segment simply with key architectural insights',
    },
    {
      label: '❓ Test my understanding',
      query: 'Ask me 2 interactive conceptual questions to test my understanding of this topic',
    },
    {
      label: '⚡ Real-world example',
      query:
        'Give me a concrete real-world engineering scenario where this protocol makes a difference',
    },
    {
      label: '🔬 Deep dive',
      query: 'Explain the deep binary framing layer and transport mechanics behind this protocol',
    },
  ]

  return (
    <div
      className="flex flex-col h-[720px] rounded-2xl sm:rounded-3xl border overflow-hidden shadow-xl transition-all"
      style={{
        backgroundColor: 'rgb(var(--bg-surface))',
        borderColor: 'rgb(var(--border-subtle))',
      }}
    >
      {/* Header Bar */}
      <div
        className="p-4 border-b space-y-3"
        style={{
          borderColor: 'rgb(var(--border-subtle))',
          backgroundColor: 'rgb(var(--bg-sunken))',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AITutorAvatar size="sm" showStatus isOnline />
            <div>
              <h3
                className="text-xs font-bold leading-tight"
                style={{ color: 'rgb(var(--text-primary))' }}
              >
                Lumora AI Tutor
              </h3>
              <p className="text-[11px]" style={{ color: 'rgb(var(--text-secondary))' }}>
                Context-grounded learning companion
              </p>
            </div>
          </div>

          {/* Mode Selector */}
          <select
            value={tutorMode}
            onChange={(e) => {
              setTutorMode(e.target.value as TutorMode)
            }}
            className="text-[11px] border rounded-lg px-2 py-1 font-medium focus:outline-none cursor-pointer"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
              color: 'rgb(var(--text-brand))',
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
          className="px-3 py-2 rounded-xl border flex flex-col gap-1 text-[11px]"
          style={{
            backgroundColor: 'rgb(var(--bg-surface))',
            borderColor: 'rgb(var(--border-subtle))',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 truncate">
              <span style={{ color: 'rgb(var(--text-tertiary))' }}>Target:</span>
              <span className="font-semibold truncate" style={{ color: 'rgb(var(--text-brand))' }}>
                {currentSkillName}
              </span>
            </div>
            <span
              className="px-2 py-0.5 rounded-md font-mono font-bold text-[10px]"
              style={{
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                color: 'rgb(var(--text-brand))',
              }}
            >
              {skillMastery}% Mastery
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10px] text-secondary truncate">
            <span style={{ color: 'rgb(var(--text-tertiary))' }}>Chapter:</span>
            <span className="truncate font-medium">{currentChapterTitle}</span>
          </div>
        </div>
      </div>

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {tutorMessages.map((msg) => {
          const isUser = msg.sender === 'USER'
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border text-xs shadow-xs"
                style={
                  isUser
                    ? {
                        backgroundColor: 'rgb(var(--bg-sunken))',
                        borderColor: 'rgb(var(--border-subtle))',
                        color: 'rgb(var(--text-primary))',
                      }
                    : {
                        backgroundColor: 'rgb(var(--bg-brand-subtle))',
                        borderColor: 'rgb(var(--border-subtle))',
                        color: 'rgb(var(--text-brand))',
                      }
                }
              >
                {isUser ? <User className="w-3 h-3" /> : <AITutorAvatar size="xs" />}
              </div>

              <div
                className={`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed border shadow-xs ${
                  isUser ? 'rounded-tr-none' : 'rounded-tl-none'
                }`}
                style={
                  isUser
                    ? {
                        backgroundColor: 'rgb(var(--bg-brand-primary))',
                        borderColor: 'transparent',
                        color: 'rgb(var(--text-on-brand))',
                      }
                    : {
                        backgroundColor: 'rgb(var(--bg-surface))',
                        borderColor: 'rgb(var(--border-subtle))',
                        color: 'rgb(var(--text-primary))',
                      }
                }
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>

                {/* Grounded Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div
                    className="mt-2.5 pt-2 border-t space-y-1"
                    style={{ borderColor: 'rgb(var(--border-subtle))' }}
                  >
                    <span
                      className="text-[10px] uppercase font-bold tracking-wider block"
                      style={{ color: 'rgb(var(--text-tertiary))' }}
                    >
                      Citations:
                    </span>
                    {msg.citations.map((cite) => (
                      <button
                        key={cite.chunkId}
                        type="button"
                        onClick={() => {
                          onSeekToTimestamp(80)
                        }}
                        className="text-left text-[11px] block w-full p-1.5 rounded-lg border transition-all flex items-center justify-between gap-1.5"
                        style={{
                          backgroundColor: 'rgb(var(--bg-sunken))',
                          borderColor: 'rgb(var(--border-subtle))',
                          color: 'rgb(var(--text-brand))',
                        }}
                      >
                        <span className="truncate">
                          📍 &ldquo;{cite.quote.slice(0, 36)}...&rdquo;
                        </span>
                        <Play className="w-2.5 h-2.5 shrink-0 fill-current" />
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
            className="flex items-center gap-2 text-xs p-2.5 rounded-xl border w-fit"
            style={{
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              borderColor: 'rgb(var(--border-subtle))',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <div
              className="w-3 h-3 border-2 border-t-transparent rounded-full animate-spin"
              style={{ borderColor: 'rgb(var(--text-brand))' }}
            />
            <span className="font-medium text-[11px]">Analyzing transcript context...</span>
          </div>
        )}
        <div ref={tutorEndRef} />
      </div>

      {/* Suggested Prompts Strip */}
      <div
        className="px-3 py-2 border-t flex items-center gap-1.5 overflow-x-auto text-[11px]"
        style={{
          borderColor: 'rgb(var(--border-subtle))',
          backgroundColor: 'rgb(var(--bg-sunken))',
        }}
      >
        {suggestedPrompts.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => void onSendMessage(p.query)}
            className="px-2.5 py-1 rounded-full border whitespace-nowrap transition-all font-medium hover:scale-[1.02] text-[11px]"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Input Row */}
      <div
        className="p-3 border-t"
        style={{
          borderColor: 'rgb(var(--border-subtle))',
          backgroundColor: 'rgb(var(--bg-surface))',
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!tutorInput.trim() || tutorLoading) return
            void onSendMessage()
          }}
          className="relative flex items-center"
        >
          <input
            type="text"
            value={tutorInput}
            onChange={(e) => {
              setTutorInput(e.target.value)
            }}
            placeholder="Ask Lumora about this lesson..."
            className="w-full border rounded-xl pl-3 pr-10 py-2.5 text-xs focus:outline-none transition-all"
            style={{
              backgroundColor: 'rgb(var(--bg-sunken))',
              borderColor: 'rgb(var(--border-subtle))',
              color: 'rgb(var(--text-primary))',
            }}
          />
          <button
            type="submit"
            disabled={!tutorInput.trim() || tutorLoading}
            className="absolute right-2 p-1.5 rounded-lg transition-all disabled:opacity-40"
            style={{
              backgroundColor: 'rgb(var(--bg-brand-primary))',
              color: 'rgb(var(--text-on-brand))',
            }}
            title="Send prompt"
          >
            <Send className="w-3 h-3" />
          </button>
        </form>
      </div>
    </div>
  )
}
