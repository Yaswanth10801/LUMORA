import { Maximize2, Minimize2, RotateCcw, Send, Sparkles, Square, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  tutorApiService,
  type TutorMessageItem,
  type TutorMode,
} from '../../services/tutor.service'
import { AITutorAvatar } from './AITutorAvatar'

const SUGGESTED_PROMPTS = [
  {
    label: '💡 Explain concept',
    query: 'Explain the core idea simply with a clear, concrete example',
  },
  {
    label: '❓ Quick quiz',
    query: 'Ask me 2 interactive conceptual questions to test my understanding',
  },
  {
    label: '⚡ Real-world use',
    query: 'Give me a real-world software architecture scenario for this concept',
  },
  {
    label: '🐛 Debug issue',
    query: 'Help me understand and troubleshoot common bugs related to this topic',
  },
]

export function GlobalAITutorFloating() {
  const [isOpen, setIsOpen] = useState(false)
  const [sessionId, setSessionId] = useState<string | undefined>()
  const [mode, setMode] = useState<TutorMode>('EXPLAIN')
  const [messages, setMessages] = useState<TutorMessageItem[]>([
    {
      id: 'welcome-1',
      sender: 'TUTOR',
      content:
        'Hi there! I am Lumora, your personal AI Tutor. Ask me any question, request a concept breakdown, or ask for a quick quiz warm-up!',
      mode: 'EXPLAIN',
      createdAt: new Date().toISOString(),
    },
  ])
  const [inputQuery, setInputQuery] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const requestControllerRef = useRef<AbortController | null>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    if (isOpen) {
      scrollToBottom()
      setTimeout(() => {
        inputRef.current?.focus()
      }, 150)
    }
  }, [isOpen, messages])

  // Escape key closes popup
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleSend = async (overrideQuery?: string) => {
    const queryToSend = overrideQuery ?? inputQuery
    if (!queryToSend.trim() || isGenerating) return

    const userMessage: TutorMessageItem = {
      id: `user-${String(Date.now())}`,
      sender: 'USER',
      content: queryToSend.trim(),
      mode,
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
        query: queryToSend.trim(),
        mode,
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
          'I encountered a temporary connection issue. Please make sure the backend server is running and try again.',
        mode,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null
      }
      setIsGenerating(false)
    }
  }

  const handleStopGenerating = () => {
    requestControllerRef.current?.abort()
    setIsGenerating(false)
  }

  const handleResetChat = () => {
    setSessionId(undefined)
    setMessages([
      {
        id: `welcome-${String(Date.now())}`,
        sender: 'TUTOR',
        content: 'Chat history cleared. What topic or concept would you like to explore now?',
        mode: 'EXPLAIN',
        createdAt: new Date().toISOString(),
      },
    ])
  }

  return (
    <>
      {/* Floating Small Round AI Tutor Icon Button (Left Downside, detached from edges) */}
      <div className="fixed bottom-7 left-7 sm:bottom-8 sm:left-8 z-40 select-none">
        {!isOpen && (
          <button
            type="button"
            onClick={() => {
              setIsOpen(true)
            }}
            aria-label="Open AI Tutor Chat"
            className="group relative flex items-center justify-center w-12 h-12 sm:w-13 sm:h-13 rounded-full p-1 border transition-all duration-300 hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 cursor-pointer shadow-lg hover:shadow-2xl"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-brand))',
              boxShadow:
                '0 10px 25px -4px rgb(var(--glass-shadow) / 0.3), 0 4px 12px rgb(var(--color-brand-primary-base) / 0.2)',
            }}
          >
            {/* Ambient Pulse Aura */}
            <span
              className="absolute -inset-1 rounded-full opacity-50 group-hover:opacity-100 transition-opacity duration-500 animate-pulse pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, rgb(var(--color-brand-primary-base) / 0.35) 0%, transparent 70%)',
              }}
            />

            {/* Small Vector Avatar Icon */}
            <AITutorAvatar size="md" showStatus isOnline className="w-full h-full" />

            {/* Hover Tooltip on the Right Side */}
            <span
              className="absolute left-full ml-3 px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none border shadow-md -translate-x-2 group-hover:translate-x-0 hidden sm:block"
              style={{
                backgroundColor: 'rgb(var(--bg-surface))',
                borderColor: 'rgb(var(--border-subtle))',
                color: 'rgb(var(--text-primary))',
              }}
            >
              Ask AI Tutor ✨
            </span>
          </button>
        )}
      </div>

      {/* Dynamic AI Tutor Dialog Box (Floating on the Left Downside without touching screen borders) */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="AI Tutor Chat Dialog"
          aria-modal="false"
          className="fixed bottom-7 left-7 sm:bottom-8 sm:left-8 z-50 flex flex-col rounded-[28px] border shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-8 slide-in-from-left-4 overflow-hidden"
          style={{
            backgroundColor: 'rgb(var(--bg-surface))',
            borderColor: 'rgb(var(--border-subtle))',
            width: isExpanded ? 'min(720px, calc(100vw - 36px))' : 'min(420px, calc(100vw - 36px))',
            height: isExpanded
              ? 'min(760px, calc(100vh - 80px))'
              : 'min(580px, calc(100vh - 80px))',
            boxShadow:
              '0 28px 60px -12px rgb(var(--glass-shadow) / 0.4), 0 0 0 1px rgb(var(--border-subtle))',
          }}
        >
          {/* Dialog Header */}
          <div
            className="flex items-center justify-between px-4 py-3 border-b select-none shrink-0"
            style={{
              borderColor: 'rgb(var(--border-subtle))',
              backgroundColor: 'rgb(var(--bg-sunken))',
            }}
          >
            <div className="flex items-center gap-2.5">
              <AITutorAvatar size="sm" showStatus isOnline />
              <div>
                <div className="flex items-center gap-1.5">
                  <h3
                    className="text-xs font-bold leading-tight"
                    style={{ color: 'rgb(var(--text-primary))' }}
                  >
                    Lumora AI Tutor
                  </h3>
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold"
                    style={{
                      backgroundColor: 'rgb(var(--bg-brand-subtle))',
                      color: 'rgb(var(--text-brand))',
                    }}
                  >
                    Gemini 3.6
                  </span>
                </div>
                <p
                  className="text-[10.5px] leading-tight"
                  style={{ color: 'rgb(var(--text-secondary))' }}
                >
                  Personal learning companion
                </p>
              </div>
            </div>

            {/* Header Controls */}
            <div className="flex items-center gap-1.5">
              {/* Mode Selector */}
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value as TutorMode)
                }}
                className="text-[11px] font-medium border rounded-lg px-2 py-1 focus:outline-none cursor-pointer"
                style={{
                  backgroundColor: 'rgb(var(--bg-surface))',
                  borderColor: 'rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-brand))',
                }}
                aria-label="Tutor Mode"
              >
                <option value="EXPLAIN">💡 Explain</option>
                <option value="SOCRATIC">❓ Socratic</option>
                <option value="ELI5">🎈 ELI5</option>
                <option value="DEEP_DIVE">🔬 Deep Dive</option>
                <option value="DEBUG">🐛 Debug</option>
              </select>

              {/* Reset History */}
              <button
                type="button"
                onClick={handleResetChat}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 rounded-lg border transition-colors hover:opacity-80 cursor-pointer"
                style={{
                  borderColor: 'rgb(var(--border-subtle))',
                  backgroundColor: 'rgb(var(--bg-surface))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              {/* Expand Toggle */}
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(!isExpanded)
                }}
                title={isExpanded ? 'Collapse panel' : 'Expand panel'}
                aria-label={isExpanded ? 'Collapse panel' : 'Expand panel'}
                className="p-1.5 rounded-lg border hidden sm:flex items-center justify-center transition-colors hover:opacity-80 cursor-pointer"
                style={{
                  borderColor: 'rgb(var(--border-subtle))',
                  backgroundColor: 'rgb(var(--bg-surface))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                {isExpanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Close Button (X) */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false)
                }}
                title="Close AI Tutor"
                aria-label="Close AI Tutor"
                className="p-1.5 rounded-lg border transition-colors hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
                style={{
                  borderColor: 'rgb(var(--border-subtle))',
                  backgroundColor: 'rgb(var(--bg-surface))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div
            className="flex-1 overflow-y-auto p-4 space-y-3.5"
            style={{ backgroundColor: 'rgb(var(--bg-canvas))' }}
          >
            {messages.map((m) => {
              const isUser = m.sender === 'USER'
              return (
                <div
                  key={m.id}
                  className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && <AITutorAvatar size="xs" className="mt-0.5 shrink-0" />}

                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed transition-all ${
                      isUser ? 'rounded-br-xs font-medium' : 'rounded-tl-xs border shadow-2xs'
                    }`}
                    style={{
                      backgroundColor: isUser
                        ? 'rgb(var(--bg-brand-primary))'
                        : 'rgb(var(--bg-surface))',
                      color: isUser ? 'rgb(var(--text-on-brand))' : 'rgb(var(--text-primary))',
                      borderColor: isUser ? 'transparent' : 'rgb(var(--border-subtle))',
                    }}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>

                    {/* Citations */}
                    {m.citations && m.citations.length > 0 && (
                      <div
                        className="mt-2.5 pt-2 border-t flex flex-wrap gap-1.5"
                        style={{ borderColor: 'rgb(var(--border-subtle))' }}
                      >
                        {m.citations.map((c, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border"
                            style={{
                              backgroundColor: 'rgb(var(--bg-sunken))',
                              borderColor: 'rgb(var(--border-subtle))',
                              color: 'rgb(var(--text-brand))',
                            }}
                          >
                            <span>[{c.markerIndex}]</span>
                            <span className="truncate max-w-[140px]">
                              {c.quote || 'Lesson source'}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border"
                      style={{
                        backgroundColor: 'rgb(var(--bg-surface))',
                        borderColor: 'rgb(var(--border-subtle))',
                        color: 'rgb(var(--text-secondary))',
                      }}
                    >
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              )
            })}

            {/* Generating Indicator */}
            {isGenerating && (
              <div
                className="flex items-center gap-2 text-xs"
                style={{ color: 'rgb(var(--text-secondary))' }}
              >
                <AITutorAvatar size="xs" className="mt-0.5 shrink-0" />
                <div
                  className="px-3 py-2 rounded-2xl rounded-tl-xs border text-[11px] flex items-center gap-1.5 shadow-2xs"
                  style={{
                    backgroundColor: 'rgb(var(--bg-surface))',
                    borderColor: 'rgb(var(--border-subtle))',
                  }}
                >
                  <Sparkles
                    className="w-3.5 h-3.5 animate-spin"
                    style={{ color: 'rgb(var(--text-brand))' }}
                  />
                  <span>Gemini is thinking</span>
                  <span className="flex gap-0.5">
                    <span className="w-1 h-1 rounded-full bg-current animate-bounce" />
                    <span className="w-1 h-1 rounded-full bg-current animate-bounce [animation-delay:0.2s]" />
                    <span className="w-1 h-1 rounded-full bg-current animate-bounce [animation-delay:0.4s]" />
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Strip */}
          <div
            className="px-3 py-2 border-t flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
            style={{
              borderColor: 'rgb(var(--border-subtle))',
              backgroundColor: 'rgb(var(--bg-sunken))',
            }}
          >
            {SUGGESTED_PROMPTS.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  void handleSend(chip.query)
                }}
                className="shrink-0 px-2.5 py-1 rounded-lg text-[10.5px] font-medium border transition-all hover:scale-102 active:scale-98 disabled:opacity-50 cursor-pointer"
                style={{
                  backgroundColor: 'rgb(var(--bg-surface))',
                  borderColor: 'rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Composer Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSend()
            }}
            className="p-3 border-t flex items-center gap-2 shrink-0"
            style={{
              borderColor: 'rgb(var(--border-subtle))',
              backgroundColor: 'rgb(var(--bg-surface))',
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={inputQuery}
              onChange={(e) => {
                setInputQuery(e.target.value)
              }}
              placeholder="Ask your AI tutor anything..."
              disabled={isGenerating}
              className="flex-1 px-3.5 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 transition-all"
              style={{
                backgroundColor: 'rgb(var(--bg-canvas))',
                borderColor: 'rgb(var(--border-subtle))',
                color: 'rgb(var(--text-primary))',
              }}
            />

            {isGenerating ? (
              <button
                type="button"
                onClick={handleStopGenerating}
                className="px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  borderColor: 'rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-secondary))',
                }}
                title="Stop generating"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!inputQuery.trim()}
                className="p-2 rounded-xl text-xs font-semibold shrink-0 shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: 'rgb(var(--bg-brand-primary))',
                  color: 'rgb(var(--text-on-brand))',
                }}
                title="Send message"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>
      )}
    </>
  )
}
