import { Button, Icon } from '@lumora/ui'
import {
  Bookmark,
  Clock3,
  Code2,
  FileText,
  Folder,
  Highlighter,
  LibraryBig,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { CodePlayground } from '../components/workspace/CodePlayground'
import { NoteEditor } from '../components/workspace/NoteEditor'
import {
  workspaceApiService,
  type WorkspaceBookmark,
  type WorkspaceHighlight,
  type WorkspaceNote,
  type WorkspaceSnippet,
} from '../services/workspace.service'

type WorkspaceTab = 'ALL' | 'NOTES' | 'HIGHLIGHTS' | 'BOOKMARKS' | 'CODE'

const formatDate = (value?: string | null) => {
  if (!value) return 'Recently'
  try {
    const parsed = new Date(value)
    if (isNaN(parsed.getTime())) return 'Recently'
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parsed)
  } catch {
    return 'Recently'
  }
}

const formatTime = (seconds: number | null | undefined) => {
  if (seconds == null) return null
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes)}:${String(seconds % 60).padStart(2, '0')}`
}

export function WorkspacePage() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [notes, setNotes] = useState<WorkspaceNote[]>([])
  const [highlights, setHighlights] = useState<WorkspaceHighlight[]>([])
  const [bookmarks, setBookmarks] = useState<WorkspaceBookmark[]>([])
  const [snippets, setSnippets] = useState<WorkspaceSnippet[]>([])
  const [editingNote, setEditingNote] = useState<WorkspaceNote | null>(null)
  const [isCreatingNote, setIsCreatingNote] = useState(false)

  const loadData = useCallback(async () => {
    const [noteList, highlightList, bookmarkList, snippetList] = await Promise.all([
      workspaceApiService.getNotes(undefined, searchQuery),
      workspaceApiService.getHighlights(),
      workspaceApiService.getBookmarks(),
      workspaceApiService.getSnippets(),
    ])
    setNotes(noteList)
    setHighlights(highlightList)
    setBookmarks(bookmarkList)
    setSnippets(snippetList)
  }, [searchQuery])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleDeleteNote = async (id: string) => {
    await workspaceApiService.deleteNote(id)
    void loadData()
  }

  const handleDeleteHighlight = async (id: string) => {
    await workspaceApiService.deleteHighlight(id)
    void loadData()
  }

  const tabs: { id: WorkspaceTab; label: string; icon: typeof LibraryBig; count: number }[] = [
    {
      id: 'ALL',
      label: 'All resources',
      icon: LibraryBig,
      count: notes.length + highlights.length + bookmarks.length + snippets.length,
    },
    { id: 'NOTES', label: 'Notes', icon: FileText, count: notes.length },
    { id: 'HIGHLIGHTS', label: 'Highlights', icon: Highlighter, count: highlights.length },
    { id: 'BOOKMARKS', label: 'Bookmarks', icon: Bookmark, count: bookmarks.length },
    { id: 'CODE', label: 'Code', icon: Code2, count: snippets.length },
  ]

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <div className="workspace-header__copy">
          <p className="workspace-eyebrow">
            <Icon icon={Sparkles} size="sm" /> Your learning library
          </p>
          <h1>Keep the work that makes learning stick.</h1>
          <p>
            Notes, saved moments, highlights, and experiments — all connected to the path you are
            building.
          </p>
        </div>
        <Button
          size="lg"
          iconStart={<Icon icon={Plus} />}
          onClick={() => {
            setEditingNote(null)
            setIsCreatingNote(true)
          }}
        >
          New note
        </Button>
      </header>

      {(isCreatingNote || editingNote) && (
        <section
          className="workspace-editor"
          aria-label={editingNote ? 'Edit note' : 'Create note'}
        >
          <NoteEditor
            {...(editingNote ? { note: editingNote } : {})}
            onClose={() => {
              setIsCreatingNote(false)
              setEditingNote(null)
            }}
            onSaveSuccess={() => {
              void loadData()
            }}
          />
        </section>
      )}

      <section className="workspace-toolbar" aria-label="Filter workspace resources">
        <div className="workspace-tabs" role="tablist" aria-label="Resource type">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              id={`workspace-tab-${tab.id.toLowerCase()}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`workspace-tab${activeTab === tab.id ? ' is-active' : ''}`}
              onClick={() => {
                setActiveTab(tab.id)
              }}
            >
              <Icon icon={tab.icon} size="sm" />
              <span>{tab.label}</span>
              <span className="workspace-tab__count">{tab.count}</span>
            </button>
          ))}
        </div>
        <label className="workspace-search">
          <Icon icon={Search} size="sm" />
          <span className="sr-only">Search workspace</span>
          <input
            type="search"
            placeholder="Search notes"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value)
            }}
          />
        </label>
      </section>

      <div
        className="workspace-content"
        role="tabpanel"
        aria-labelledby={`workspace-tab-${activeTab.toLowerCase()}`}
      >
        {(activeTab === 'ALL' || activeTab === 'NOTES') && (
          <section className="workspace-section" aria-labelledby="workspace-notes-title">
            <div className="workspace-section__head">
              <div>
                <p className="workspace-section__label">Write it down</p>
                <h2 id="workspace-notes-title">
                  <Icon icon={FileText} /> Study notes
                </h2>
              </div>
              <span>{notes.length} saved</span>
            </div>
            {notes.length ? (
              <div className="workspace-notes-grid">
                {notes.map((note) => (
                  <article key={note.id} className="workspace-note-card">
                    <div className="workspace-note-card__top">
                      <span className="workspace-resource-tag">
                        <Icon icon={Folder} size="sm" /> {note.folder}
                      </span>
                      <button
                        type="button"
                        className="workspace-icon-button"
                        aria-label={`Delete ${note.title}`}
                        onClick={() => void handleDeleteNote(note.id)}
                      >
                        <Icon icon={Trash2} size="sm" />
                      </button>
                    </div>
                    <h3>{note.title}</h3>
                    <p>{note.content}</p>
                    <footer>
                      <span>
                        <Icon icon={Clock3} size="sm" /> Updated {formatDate(note.updatedAt)}
                      </span>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => {
                          setEditingNote(note)
                        }}
                      >
                        Open note
                      </Button>
                    </footer>
                  </article>
                ))}
              </div>
            ) : (
              <WorkspaceEmpty
                icon={FileText}
                title="No notes yet"
                body="Capture an explanation, takeaway, or question before it slips away."
                action="Create a note"
                onAction={() => {
                  setIsCreatingNote(true)
                }}
              />
            )}
          </section>
        )}

        {(activeTab === 'ALL' || activeTab === 'HIGHLIGHTS' || activeTab === 'BOOKMARKS') && (
          <section
            className="workspace-section workspace-section--library"
            aria-labelledby="workspace-library-title"
          >
            <div className="workspace-section__head">
              <div>
                <p className="workspace-section__label">Return to the moment</p>
                <h2 id="workspace-library-title">
                  <Icon icon={Bookmark} /> Saved context
                </h2>
              </div>
              <span>{highlights.length + bookmarks.length} saved</span>
            </div>
            <div className="workspace-library-grid">
              {(activeTab === 'ALL' || activeTab === 'HIGHLIGHTS') &&
                highlights.map((highlight) => (
                  <article
                    key={highlight.id}
                    className="workspace-library-card workspace-library-card--highlight"
                  >
                    <div className="workspace-library-card__meta">
                      <Highlighter size={16} /> Highlight{' '}
                      {formatTime(highlight.startSec)
                        ? `· ${formatTime(highlight.startSec) ?? ''}`
                        : null}
                    </div>
                    <blockquote>“{highlight.text}”</blockquote>
                    {highlight.comment && <p>{highlight.comment}</p>}
                    <footer>
                      {highlight.startSec != null ? (
                        <Link to="/tutor" className="workspace-text-link">
                          Open in tutor
                        </Link>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        className="workspace-icon-button"
                        aria-label="Delete highlight"
                        onClick={() => void handleDeleteHighlight(highlight.id)}
                      >
                        <Icon icon={Trash2} size="sm" />
                      </button>
                    </footer>
                  </article>
                ))}
              {(activeTab === 'ALL' || activeTab === 'BOOKMARKS') &&
                bookmarks.map((bookmark) => (
                  <Link
                    to="/tutor"
                    key={bookmark.id}
                    className="workspace-library-card workspace-library-card--bookmark"
                  >
                    <div className="workspace-library-card__meta">
                      <Bookmark size={16} /> Saved resource
                    </div>
                    <h3>{bookmark.title}</h3>
                    <p>
                      {formatTime(bookmark.timestampSec)
                        ? `Continue from ${formatTime(bookmark.timestampSec) ?? ''}`
                        : 'Open saved resource'}
                    </p>
                    <span className="workspace-text-link">Resume learning</span>
                  </Link>
                ))}
            </div>
          </section>
        )}

        {(activeTab === 'ALL' || activeTab === 'CODE') && (
          <section className="workspace-section" aria-labelledby="workspace-code-title">
            <div className="workspace-section__head">
              <div>
                <p className="workspace-section__label">Test the idea</p>
                <h2 id="workspace-code-title">
                  <Icon icon={Code2} /> Code playground
                </h2>
              </div>
              <span>{snippets.length} saved</span>
            </div>
            <CodePlayground />
          </section>
        )}
      </div>
    </main>
  )
}

function WorkspaceEmpty({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: typeof FileText
  title: string
  body: string
  action: string
  onAction: () => void
}) {
  return (
    <div className="workspace-empty">
      <Icon icon={icon} size="lg" />
      <h3>{title}</h3>
      <p>{body}</p>
      <Button variant="secondary" onClick={onAction}>
        {action}
      </Button>
    </div>
  )
}
