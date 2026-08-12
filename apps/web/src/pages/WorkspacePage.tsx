import { Button, Card } from '@lumora/ui'
import {
  BookOpen,
  Bookmark,
  Code2,
  FileText,
  Highlighter,
  Folder,
  Search,
  Plus,
  Trash2,
  Sparkles,
} from 'lucide-react'
import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'

import { CodePlayground } from '../components/workspace/CodePlayground'
import { NoteEditor } from '../components/workspace/NoteEditor'
import {
  workspaceApiService,
  type WorkspaceNote,
  type WorkspaceHighlight,
  type WorkspaceBookmark,
  type WorkspaceSnippet,
} from '../services/workspace.service'

type WorkspaceTab = 'ALL' | 'NOTES' | 'HIGHLIGHTS' | 'BOOKMARKS' | 'CODE'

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
    const [nList, hList, bList, sList] = await Promise.all([
      workspaceApiService.getNotes(undefined, searchQuery),
      workspaceApiService.getHighlights(),
      workspaceApiService.getBookmarks(),
      workspaceApiService.getSnippets(),
    ])
    setNotes(nList)
    setHighlights(hList)
    setBookmarks(bList)
    setSnippets(sList)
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

  return (
    <div className="space-y-10 max-w-6xl mx-auto py-8 px-6">
      {/* Airy Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-4 border-b border-border/40">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-primary/10 text-brand-primary font-semibold text-xs uppercase tracking-wider border border-brand-primary/20">
            <Sparkles className="w-3.5 h-3.5" /> Second Brain & Resource Library
          </div>
          <h1 className="text-h1 font-extrabold tracking-tight">Learning Workspace</h1>
          <p className="text-body-md text-secondary max-w-xl">
            Everything you produce while learning — notes, transcript highlights, video timestamp
            bookmarks, and sandboxed code.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            onClick={() => {
              setEditingNote(null)
              setIsCreatingNote(true)
            }}
            style={{ borderRadius: '999px', padding: '12px 24px', fontWeight: 700 }}
          >
            <Plus className="w-4 h-4 mr-2" />
            New Note
          </Button>
        </div>
      </div>

      {/* Note Editor Modal Overlay */}
      {(isCreatingNote || editingNote) && (
        <div className="mb-8">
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
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-surface/50 p-4 rounded-2xl border border-border/40 backdrop-blur-md">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {[
            { id: 'ALL', label: 'All Resources', icon: BookOpen },
            { id: 'NOTES', label: `Notes (${String(notes.length)})`, icon: FileText },
            {
              id: 'HIGHLIGHTS',
              label: `Highlights (${String(highlights.length)})`,
              icon: Highlighter,
            },
            { id: 'BOOKMARKS', label: `Bookmarks (${String(bookmarks.length)})`, icon: Bookmark },
            { id: 'CODE', label: `Code Snippets (${String(snippets.length)})`, icon: Code2 },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as WorkspaceTab)
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-brand-primary text-text-on-brand shadow-md'
                  : 'bg-canvas/50 text-secondary hover:text-primary hover:bg-surface'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
          <input
            type="text"
            className="input w-full pl-10 pr-4 py-2 text-xs rounded-full bg-canvas border border-border/50"
            placeholder="Search workspace..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
            }}
          />
        </div>
      </div>

      {/* Main Workspace Resource Grid */}
      <div className="space-y-8">
        {/* NOTES SECTION */}
        {(activeTab === 'ALL' || activeTab === 'NOTES') && notes.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-h3 font-bold flex items-center gap-2">
              <FileText className="w-5 h-5 text-brand-primary" /> Study Notes
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {notes.map((note) => (
                <Card
                  key={note.id}
                  className="p-6 space-y-4 rounded-2xl border transition-all duration-300 hover:border-brand-primary/50 hover:shadow-xl"
                  style={{
                    background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
                    backdropFilter: 'blur(20px)',
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-brand-primary/10 text-brand-primary border border-brand-primary/20">
                        <Folder className="w-3 h-3" /> {note.folder}
                      </span>
                      <h3 className="text-h3 font-extrabold mt-2">{note.title}</h3>
                    </div>
                    <button
                      type="button"
                      className="text-secondary hover:text-danger p-1"
                      onClick={() => {
                        void handleDeleteNote(note.id)
                      }}
                      title="Delete note"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-body-sm text-secondary line-clamp-3 leading-relaxed">
                    {note.content}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-border/30 text-xs text-tertiary">
                    <span>Updated {new Date(note.updatedAt).toLocaleDateString()}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingNote(note)
                      }}
                      style={{ borderRadius: '999px', fontSize: '0.78rem' }}
                    >
                      Edit Note
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* HIGHLIGHTS SECTION */}
        {(activeTab === 'ALL' || activeTab === 'HIGHLIGHTS') && highlights.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-h3 font-bold flex items-center gap-2">
              <Highlighter className="w-5 h-5 text-warning" /> Transcript & Text Highlights
            </h2>
            <div className="space-y-3">
              {highlights.map((hl) => (
                <div
                  key={hl.id}
                  className="p-5 rounded-2xl border border-border/40 bg-surface/40 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-body-sm font-semibold text-primary">"{hl.text}"</p>
                    {hl.comment && <p className="text-xs text-secondary italic">💬 {hl.comment}</p>}
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {hl.startSec != null && (
                      <Link to="/tutor">
                        <Button
                          variant="secondary"
                          size="sm"
                          style={{ borderRadius: '999px', fontSize: '0.78rem' }}
                        >
                          ⏱️ View Moment
                        </Button>
                      </Link>
                    )}
                    <button
                      type="button"
                      className="text-secondary hover:text-danger p-1"
                      onClick={() => {
                        void handleDeleteHighlight(hl.id)
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CODE PLAYGROUND SECTION */}
        {(activeTab === 'ALL' || activeTab === 'CODE') && (
          <div className="space-y-4 pt-4">
            <h2 className="text-h3 font-bold flex items-center gap-2">
              <Code2 className="w-5 h-5 text-brand-primary" /> Interactive Code Playground
            </h2>
            <CodePlayground />
          </div>
        )}
      </div>
    </div>
  )
}
