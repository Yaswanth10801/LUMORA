import { Button, Icon } from '@lumora/ui'
import {
  BookOpen,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Code2,
  ExternalLink,
  FileText,
  MessageCircle,
  PanelLeft,
  PanelRight,
  Paperclip,
  Plus,
  Search,
  Send,
  Sparkles,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  tutorApiService,
  type TutorAttachmentItem,
  type TutorMessageItem,
  type TutorMode,
} from '../../services/tutor.service'
import { workspaceApiService } from '../../services/workspace.service'
import {
  buildEnrolledCoursesTranscriptContext,
  type CourseContextInfo,
} from '../../utils/courseContextBuilder'
import { formatFileSize, parseUploadedFile, type ParsedDocument } from '../../utils/documentParser'
import { CitationChip } from '../CitationChip'

import { TutorMarkdown } from './TutorMarkdown'

export interface TutorPanelProps {
  resourceId?: string | undefined
  currentSec?: number | undefined
  onSeek?: ((startSec: number) => void) | undefined
  onOpenQuiz?: (() => void) | undefined
}

export interface StoredTutorSession {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messages: TutorMessageItem[]
  courseId?: string | undefined
}

const STORAGE_SESSIONS_KEY = 'lumora_tutor_sessions'
const STORAGE_ACTIVE_SESSION_KEY = 'lumora_tutor_active_session_id'

const TOOLS = [
  { icon: FileText, label: 'Generate notes', detail: 'Create structured notes saved to Workspace' },
  { icon: CircleHelp, label: 'Practice questions', detail: 'Test your understanding' },
  { icon: Code2, label: 'Code examples', detail: 'See an applied example' },
  { icon: BrainCircuit, label: 'Visual explanation', detail: 'Turn the idea into a diagram' },
]

function formatRelativeTime(dateString: string): string {
  try {
    const diffSec = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000)
    if (diffSec < 60) return 'Just now'
    if (diffSec < 3600) return `${String(Math.floor(diffSec / 60))}m ago`
    if (diffSec < 86400) return `${String(Math.floor(diffSec / 3600))}h ago`
    if (diffSec < 604800) return `${String(Math.floor(diffSec / 86400))}d ago`
    return new Date(dateString).toLocaleDateString()
  } catch {
    return 'Recent'
  }
}

function extractNoteTitle(content: string, fallback: string): string {
  const match = /^#+\s*(.+)$/m.exec(content)
  if (match?.[1]) {
    return match[1].replace(/—|-/g, '').trim()
  }
  return fallback
}

export const TutorPanel: React.FC<TutorPanelProps> = ({
  resourceId,
  currentSec = 0,
  onSeek,
  onOpenQuiz,
}) => {
  const navigate = useNavigate()

  // ─── 1. REAL CONVERSATION SESSIONS (PERSISTENT ACROSS REFRESH & ROUTING) ────────
  const [sessions, setSessions] = useState<StoredTutorSession[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SESSIONS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as StoredTutorSession[]
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {
      // Ignore unavailable or malformed localStorage
    }
    const initialId = `session-${String(Date.now())}`
    return [
      {
        id: initialId,
        title: 'New conversation',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
      },
    ]
  })

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_SESSION_KEY)
      if (saved) return saved
    } catch {
      // Ignore unavailable localStorage
    }
    return sessions[0]?.id ?? `session-${String(Date.now())}`
  })

  // Synchronously write sessions and active ID to localStorage on change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(sessions))
    } catch (e) {
      console.warn('Failed to save sessions to localStorage', e)
    }
  }, [sessions])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_SESSION_KEY, activeSessionId)
    } catch {
      // Ignore localStorage quota/availability errors
    }
  }, [activeSessionId])

  // Active session and its messages
  const activeSession = sessions.find((s) => s.id === activeSessionId) ??
    sessions[0] ?? {
      id: activeSessionId,
      title: 'New conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    }

  const messages = activeSession.messages

  // ─── 2. ENROLLED COURSES & TRANSCRIPTS GROUNDING ─────────────────────────────────
  const [enrolledCourses, setEnrolledCourses] = useState<CourseContextInfo[]>([])
  const [selectedCourse, setSelectedCourse] = useState<CourseContextInfo | null>(null)
  const [courseContextText, setCourseContextText] = useState('')

  useEffect(() => {
    void buildEnrolledCoursesTranscriptContext().then((res) => {
      setEnrolledCourses(res.courses)
      setSelectedCourse(res.activeCourse)
      setCourseContextText(res.contextText)
    })
  }, [])

  // ─── 3. SEARCH & CHAT STATE ──────────────────────────────────────────────────────
  const [sessionSearch, setSessionSearch] = useState('')
  const [mode, setMode] = useState<TutorMode>('EXPLAIN')
  const [inputQuery, setInputQuery] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [pendingAttachments, setPendingAttachments] = useState<ParsedDocument[]>([])
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth > 900,
  )
  const [isContextOpen, setIsContextOpen] = useState(false)

  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const requestControllerRef = useRef<AbortController | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const chatInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const container = messagesContainerRef.current
    if (!container) return
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault()
        setIsSidebarOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => {
      window.removeEventListener('keydown', onShortcut)
    }
  }, [])

  useEffect(() => {
    return () => {
      requestControllerRef.current?.abort()
    }
  }, [])

  // ─── 4. NEW CHAT & SESSION SWITCHING ─────────────────────────────────────────────
  const handleNewChat = () => {
    const newId = `session-${String(Date.now())}`
    const newSession: StoredTutorSession = {
      id: newId,
      title: 'New conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
      courseId: selectedCourse?.id,
    }
    setSessions((prev) => [newSession, ...prev])
    setActiveSessionId(newId)
    setPendingAttachments([])
    setTimeout(() => chatInputRef.current?.focus(), 50)
  }

  const handleDeleteSession = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation()
    const remaining = sessions.filter((s) => s.id !== sessionId)
    if (remaining.length === 0) {
      const fallbackId = `session-${String(Date.now())}`
      const freshSession: StoredTutorSession = {
        id: fallbackId,
        title: 'New conversation',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
      }
      setSessions([freshSession])
      setActiveSessionId(fallbackId)
    } else {
      setSessions(remaining)
      if (activeSessionId === sessionId) {
        setActiveSessionId(remaining[0]?.id ?? `session-${String(Date.now())}`)
      }
    }
    void tutorApiService.deleteSession(sessionId)
  }

  // ─── 5. FILE UPLOAD HANDLER (PDF, DOCX, TXT, MD, ETC.) ───────────────────────────
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files || files.length === 0) return

    const parsedList: ParsedDocument[] = []
    for (const file of Array.from(files)) {
      const parsed = await parseUploadedFile(file)
      parsedList.push(parsed)
    }

    setPendingAttachments((prev) => [...prev, ...parsedList])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleRemoveAttachment = (docId: string) => {
    setPendingAttachments((prev) => prev.filter((d) => d.id !== docId))
  }

  // ─── 6. SEND MESSAGE & GENERATE NOTES WORKSPACE INTEGRATION ───────────────────────
  const handleSend = async (overrideQuery?: string) => {
    const query = overrideQuery ?? inputQuery
    if ((!query.trim() && pendingAttachments.length === 0) || isGenerating) return

    const isNoteRequest =
      /generate\s+(notes?|study\s*notes?)|create\s+(notes?|summary)|take\s+notes?|save\s+(these\s+)?notes?|comprehensive\s+notes/i.test(
        query,
      )

    const attachmentsMeta: TutorAttachmentItem[] = pendingAttachments.map((a) => ({
      id: a.id,
      name: a.name,
      size: a.size,
      type: a.type,
    }))

    // Build user message
    const userMessage: TutorMessageItem = {
      id: `user-${String(Date.now())}`,
      sender: 'USER',
      content: query || 'Analyze attached document',
      mode,
      startSec: currentSec,
      createdAt: new Date().toISOString(),
      attachments: attachmentsMeta.length > 0 ? attachmentsMeta : undefined,
    }

    // Prepare full prompt payload with uploaded document contents & course context
    let promptToSend = query
    if (pendingAttachments.length > 0) {
      const attachedTexts = pendingAttachments
        .map((a) => `=== ATTACHED FILE: ${a.name} ===\n${a.text}\n=== END FILE ===`)
        .join('\n\n')
      promptToSend = `${attachedTexts}\n\nSTUDENT QUESTION / INSTRUCTION:\n${query || 'Please explain and analyze the key concepts in the attached document.'}`
    }

    if (isNoteRequest) {
      promptToSend = `${promptToSend}\n\nFORMAT INSTRUCTION: Please generate comprehensive, structured Markdown study notes for this topic with # Title, ## Overview, ## Core Architecture & Concepts, ## Practical Application / Examples, and ## Review Checklist.`
    }

    // Optimistically update sessions
    const updatedMessages = [...messages, userMessage]
    const updatedTitle =
      activeSession.title === 'New conversation'
        ? query.slice(0, 36).trim() || 'Document discussion'
        : activeSession.title

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? {
              ...s,
              title: updatedTitle,
              updatedAt: new Date().toISOString(),
              messages: updatedMessages,
            }
          : s,
      ),
    )

    if (!overrideQuery) setInputQuery('')
    setPendingAttachments([])
    setIsGenerating(true)

    const controller = new AbortController()
    requestControllerRef.current = controller

    try {
      const response = await tutorApiService.chat({
        sessionId: activeSessionId,
        query: promptToSend,
        mode,
        resourceId,
        currentSec,
        courseContext: courseContextText,
        signal: controller.signal,
      })

      let savedNoteId: string | undefined
      let savedNoteTitle: string | undefined

      // If user requested notes, automatically save them into Workspace!
      if (
        isNoteRequest ||
        response.reply.includes('## 1. Overview') ||
        response.reply.startsWith('# ')
      ) {
        const topicFallback =
          query.replace(/generate notes on|notes for|notes/gi, '').trim() ||
          (selectedCourse?.currentModuleTitle ?? 'Study Notes')
        const noteTitle = extractNoteTitle(response.reply, `${topicFallback} — Study Notes`)

        try {
          const saved = await workspaceApiService.saveNote({
            title: noteTitle,
            content: response.reply,
            folder: 'AI Tutor',
            tags: ['ai-notes', 'tutor', selectedCourse?.domain ?? 'General'],
          })
          savedNoteId = saved.id
          savedNoteTitle = saved.title
          setToastMessage(`Saved to Workspace: "${saved.title}"`)
          setTimeout(() => {
            setToastMessage(null)
          }, 4000)
        } catch (saveErr) {
          console.warn('Failed to auto-save generated notes to Workspace', saveErr)
        }
      }

      const tutorMessage: TutorMessageItem = {
        id: `tutor-${String(Date.now())}`,
        sender: 'TUTOR',
        content: response.reply,
        mode: response.mode,
        citations: response.citations,
        createdAt: new Date().toISOString(),
        savedNoteId,
        savedNoteTitle,
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                updatedAt: new Date().toISOString(),
                messages: [...s.messages, tutorMessage],
              }
            : s,
        ),
      )
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        const errorMessage: TutorMessageItem = {
          id: `error-${String(Date.now())}`,
          sender: 'TUTOR',
          mode,
          createdAt: new Date().toISOString(),
          content:
            error instanceof TypeError
              ? 'The local tutor service is currently reconnecting. Please try again in a moment.'
              : 'Lumora cannot respond right now. Please try again.',
        }

        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSessionId
              ? {
                  ...s,
                  messages: [...s.messages, errorMessage],
                }
              : s,
          ),
        )
      }
    } finally {
      if (requestControllerRef.current === controller) requestControllerRef.current = null
      setIsGenerating(false)
    }
  }

  // Filtered session list
  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(sessionSearch.toLowerCase()),
  )

  return (
    <main
      className="tutor-workspace"
      data-sidebar-open={isSidebarOpen ? 'true' : 'false'}
      data-context-open={isContextOpen ? 'true' : 'false'}
    >
      {isSidebarOpen && (
        <button
          type="button"
          className="tutor-mobile-scrim"
          aria-label="Close sidebar"
          onClick={() => {
            setIsSidebarOpen(false)
          }}
        />
      )}

      {/* ─── LEFT SIDEBAR: COLLAPSIBLE CONVERSATION HISTORY ─── */}
      {isSidebarOpen && (
        <aside className="tutor-sidebar" aria-label="Tutor conversations">
          <Button size="lg" iconStart={<Icon icon={Plus} />} onClick={handleNewChat}>
            New chat
          </Button>

          <div className="tutor-sidebar__section">
            <p className="tutor-section-title">
              <span>Recent conversations</span>
              <small>{sessions.length}</small>
            </p>

            <div className="tutor-sidebar-search">
              <Icon icon={Search} size="sm" />
              <input
                type="text"
                placeholder="Search conversations…"
                value={sessionSearch}
                onChange={(e) => {
                  setSessionSearch(e.target.value)
                }}
                aria-label="Search conversation history"
              />
            </div>

            <nav>
              {filteredSessions.map((session) => {
                const isActive = session.id === activeSessionId
                return (
                  <button
                    key={session.id}
                    type="button"
                    className={`tutor-session-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      setActiveSessionId(session.id)
                      setPendingAttachments([])
                    }}
                  >
                    <div className="tutor-session-main">
                      <Icon icon={MessageCircle} size="sm" />
                      <div className="tutor-session-meta">
                        <span className="tutor-session-title">{session.title}</span>
                        <small>{formatRelativeTime(session.updatedAt)}</small>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="tutor-session-delete"
                      title="Delete conversation"
                      aria-label={`Delete conversation ${session.title}`}
                      onClick={(e) => {
                        handleDeleteSession(e, session.id)
                      }}
                    >
                      <Icon icon={Trash2} size="sm" />
                    </button>
                  </button>
                )
              })}

              {filteredSessions.length === 0 && (
                <div className="tutor-sidebar__empty">
                  {sessionSearch
                    ? 'No conversations match your search.'
                    : 'No past conversations yet. Start asking questions to build your history!'}
                </div>
              )}
            </nav>
          </div>
        </aside>
      )}

      {/* ─── CENTER THREAD: CHAT, MARKDOWN NOTES, FILE ATTACHMENTS ─── */}
      <section className="tutor-thread" aria-label="Tutor conversation">
        <header className="tutor-thread__header">
          <div className="tutor-thread__identity">
            <button
              type="button"
              className={`tutor-toggle-btn ${isSidebarOpen ? 'is-active' : ''}`}
              aria-label={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              aria-expanded={isSidebarOpen}
              title={
                isSidebarOpen ? 'Hide sidebar (Ctrl+Shift+S)' : 'Toggle sidebar (Ctrl+Shift+S)'
              }
              onClick={() => {
                setIsSidebarOpen((open) => !open)
              }}
            >
              <Icon icon={PanelLeft} size="sm" />
            </button>
            <span>
              <Icon icon={Bot} />
            </span>
            <div>
              <h1>AI Tutor</h1>
              <p>Your source-grounded learning assistant</p>
            </div>
          </div>

          <div className="tutor-thread__header-actions">
            <div className="tutor-thread__lesson">
              <Icon icon={BookOpen} />
              <div>
                <strong>
                  {selectedCourse
                    ? `${selectedCourse.title} • ${selectedCourse.currentModuleTitle}`
                    : 'Course Transcripts Ready'}
                </strong>
                <span>Transcripts & curriculum context connected</span>
              </div>
              <select
                aria-label="Tutor mode"
                value={mode}
                onChange={(event) => {
                  setMode(event.target.value as TutorMode)
                }}
              >
                <option value="EXPLAIN">Explain</option>
                <option value="SOCRATIC">Socratic</option>
                <option value="ELI5">Simplify</option>
                <option value="DEEP_DIVE">Deep dive</option>
                <option value="DEBUG">Debug</option>
                <option value="REVIEW">Review</option>
              </select>
            </div>

            <button
              type="button"
              className={`tutor-toggle-btn ${isContextOpen ? 'is-active' : ''}`}
              aria-label={isContextOpen ? 'Hide course context' : 'Show course context'}
              aria-expanded={isContextOpen}
              title="Course context & tools"
              onClick={() => {
                setIsContextOpen((open) => !open)
              }}
            >
              <Icon icon={PanelRight} size="sm" />
            </button>
          </div>
        </header>

        <div className="tutor-thread__messages" ref={messagesContainerRef}>
          <div className="tutor-thread__messages-inner">
            {messages.length === 0 && (
              <div className="tutor-empty">
                <span>
                  <Icon icon={Sparkles} size="lg" />
                </span>
                <h2>What are you working through?</h2>
                <p>
                  Ask for an explanation, upload your course PDF or notes, or ask to generate
                  comprehensive study notes saved straight to your Workspace.
                </p>
                <div>
                  {[
                    selectedCourse
                      ? `Generate notes on ${selectedCourse.currentModuleTitle}`
                      : 'Generate notes on this topic',
                    'Explain foundational concepts with an example',
                    'Quiz me on what I learned so far',
                  ].map((prompt) => (
                    <button type="button" key={prompt} onClick={() => void handleSend(prompt)}>
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <article
                key={message.id}
                className={`tutor-message tutor-message--${message.sender === 'USER' ? 'user' : 'tutor'}`}
              >
                <div className="tutor-message__label">
                  {message.sender === 'USER' ? 'You' : 'Lumora AI Tutor'}
                </div>

                {/* Render User Attachments Chips */}
                {message.attachments && message.attachments.length > 0 && (
                  <div className="tutor-msg-attachments">
                    {message.attachments.map((att) => (
                      <span key={att.id} className="tutor-msg-attachment-chip">
                        <Icon icon={Paperclip} size="sm" />
                        <strong>{att.name}</strong>
                        <small>({formatFileSize(att.size)})</small>
                      </span>
                    ))}
                  </div>
                )}

                {/* Rich Markdown Formatting for Tutor Output (Headings, Code, Lists, Notes) */}
                {message.sender === 'TUTOR' ? (
                  <TutorMarkdown content={message.content} />
                ) : (
                  <p>{message.content}</p>
                )}

                {/* Workspace Saved Note Confirmation Banner */}
                {message.savedNoteId && (
                  <div className="tutor-saved-note-banner">
                    <div className="tutor-saved-note-info">
                      <Icon icon={CheckCircle2} />
                      <div>
                        <strong>Saved to Workspace</strong>
                        <span>{message.savedNoteTitle ?? 'Study Notes'} • Folder: AI Tutor</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="tutor-workspace-btn"
                      onClick={() => {
                        void navigate('/workspace')
                      }}
                    >
                      <Icon icon={ExternalLink} size="sm" />
                      Open in Workspace
                    </button>
                  </div>
                )}

                {/* Citations */}
                {message.citations && message.citations.length > 0 && (
                  <div className="tutor-message__citations">
                    {message.citations.map((citation) => (
                      <CitationChip
                        key={`${String(citation.markerIndex)}-${citation.chunkId}`}
                        markerIndex={citation.markerIndex}
                        sourceTitle="Lesson context"
                        quote={citation.quote}
                        startSec={currentSec}
                        {...(onSeek ? { onSeek } : {})}
                      />
                    ))}
                  </div>
                )}
              </article>
            ))}

            {isGenerating && (
              <div className="tutor-thinking">
                <Icon icon={Sparkles} />
                Lumora is analyzing transcripts and thinking…
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => requestControllerRef.current?.abort()}
                >
                  Stop
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* ─── COMPOSER: MODE SELECTOR, FILE UPLOAD (PDF, DOCX, TXT), SEND ─── */}
        <footer className="tutor-composer">
          {/* Toast Notification if note was saved */}
          {toastMessage && (
            <div
              style={{
                marginBottom: '8px',
                padding: '6px 12px',
                borderRadius: '8px',
                background: 'rgb(var(--bg-elevated))',
                border: '1px solid rgb(var(--border-subtle))',
                color: 'rgb(var(--text-success))',
                fontSize: '0.75rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Icon icon={CheckCircle2} size="sm" />
              {toastMessage}
            </div>
          )}

          {/* Pending Upload Attachment Chips */}
          {pendingAttachments.length > 0 && (
            <div className="tutor-attachments-bar">
              {pendingAttachments.map((doc) => (
                <div key={doc.id} className="tutor-attachment-chip">
                  <Icon icon={FileText} size="sm" />
                  <span>{doc.name}</span>
                  <small>({formatFileSize(doc.size)})</small>
                  <button
                    type="button"
                    className="tutor-attachment-remove"
                    aria-label={`Remove attachment ${doc.name}`}
                    onClick={() => {
                      handleRemoveAttachment(doc.id)
                    }}
                  >
                    <Icon icon={X} size="sm" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="tutor-modes">
            <span>Tutor mode</span>
            {(['EXPLAIN', 'SOCRATIC', 'ELI5', 'DEEP_DIVE'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={mode === item ? 'is-active' : ''}
                onClick={() => {
                  setMode(item)
                }}
              >
                {item === 'ELI5'
                  ? 'Simplify'
                  : item === 'DEEP_DIVE'
                    ? 'Deep dive'
                    : (item[0] ?? '') + item.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              void handleSend()
            }}
          >
            {/* Hidden native file input for PDF, DOCX, text files */}
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              multiple
              accept=".pdf,.docx,.txt,.md,.json,.csv,.ts,.js"
              onChange={(e) => void handleFileUpload(e)}
            />

            <button
              type="button"
              className="tutor-attach"
              aria-label="Upload study document (PDF, DOCX, TXT)"
              title="Upload PDF, DOCX, or text file"
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon icon={Plus} />
            </button>

            <input
              ref={chatInputRef}
              aria-label="Ask Lumora a question"
              value={inputQuery}
              onChange={(event) => {
                setInputQuery(event.target.value)
              }}
              placeholder="Ask about your courses, upload files, or ask to generate notes…"
              disabled={isGenerating}
            />

            <button
              type="button"
              className="tutor-attach"
              aria-label="Upload document"
              title="Upload document"
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon icon={Upload} />
            </button>

            <button
              type="submit"
              className="tutor-send"
              aria-label="Send message"
              disabled={(!inputQuery.trim() && pendingAttachments.length === 0) || isGenerating}
            >
              <Icon icon={Send} />
            </button>
          </form>
        </footer>
      </section>

      {/* ─── RIGHT SIDEBAR: COLLAPSIBLE COURSE & TRANSCRIPT CONTEXT ─── */}
      {isContextOpen && (
        <aside className="tutor-context" aria-label="Current topic context">
          <section className="tutor-context__card">
            <div className="tutor-context__head">
              <h2>
                <Icon icon={BookOpen} />
                Enrolled Courses
              </h2>
              <button
                type="button"
                className="tutor-toggle-btn"
                aria-label="Close course context"
                onClick={() => {
                  setIsContextOpen(false)
                }}
              >
                <Icon icon={X} size="sm" />
              </button>
            </div>

            {/* Course Switcher */}
            {enrolledCourses.length > 0 && (
              <select
                className="tutor-course-picker"
                value={selectedCourse?.id ?? ''}
                onChange={(e) => {
                  const found = enrolledCourses.find((c) => c.id === e.target.value)
                  if (found) setSelectedCourse(found)
                }}
                aria-label="Select active course"
              >
                {enrolledCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}

            <h3>{selectedCourse?.currentModuleTitle ?? 'Curriculum Foundations'}</h3>
            <p>
              Grounds your questions and generated notes in the real lesson transcripts and modules
              of {selectedCourse?.title ?? 'your enrolled courses'}.
            </p>

            <div className="tutor-progress">
              <span>Course Progress</span>
              <strong>{selectedCourse?.progressPct ?? 0}%</strong>
              <i>
                <b style={{ width: `${String(selectedCourse?.progressPct ?? 0)}%` }} />
              </i>
            </div>

            <ul>
              <li className="is-complete">
                <Icon icon={CheckCircle2} />
                Transcripts loaded & grounded
              </li>
              <li className="is-current">
                <Icon icon={Target} />
                Tutor mode: {mode.toLowerCase()}
              </li>
              <li>
                <Icon icon={CircleHelp} />
                Ask a topic or generate notes
              </li>
            </ul>
          </section>

          <section className="tutor-context__card">
            <div className="tutor-context__head">
              <h2>
                <Icon icon={BrainCircuit} />
                Learning tools
              </h2>
            </div>
            <div className="tutor-tools">
              {TOOLS.map((tool) => (
                <button
                  key={tool.label}
                  type="button"
                  onClick={() => {
                    if (tool.label === 'Generate notes') {
                      const topic = selectedCourse?.currentModuleTitle ?? 'this topic'
                      void handleSend(
                        `Please generate comprehensive structured notes on ${topic} and save them to my Workspace.`,
                      )
                    } else if (tool.label === 'Practice questions' && onOpenQuiz) {
                      onOpenQuiz()
                    } else {
                      void handleSend(
                        `${tool.label} for ${selectedCourse?.currentModuleTitle ?? 'this topic'}`,
                      )
                    }
                  }}
                >
                  <Icon icon={tool.icon} />
                  <span>
                    <strong>{tool.label}</strong>
                    <small>{tool.detail}</small>
                  </span>
                  <Icon icon={ChevronRight} size="sm" />
                </button>
              ))}
            </div>
          </section>
        </aside>
      )}
    </main>
  )
}
