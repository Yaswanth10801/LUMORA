import React, { useState, useEffect, useRef, useCallback } from 'react'

import { workspaceApiService, type WorkspaceNote } from '../../services/workspace.service'

interface NoteEditorProps {
  note?: WorkspaceNote | undefined
  currentSec?: number | undefined
  resourceTitle?: string | undefined
  onSaveSuccess?: ((note: WorkspaceNote) => void) | undefined
  onClose?: (() => void) | undefined
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  currentSec,
  resourceTitle,
  onSaveSuccess,
  onClose,
}) => {
  const [title, setTitle] = useState(note?.title ?? '')
  const [content, setContent] = useState(note?.content ?? '')
  const [folder, setFolder] = useState(note?.folder ?? 'General')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('saved')
  const [aiPreview, setAiPreview] = useState<{ action: string; output: string } | null>(null)
  const [isAiLoading, setIsAiLoading] = useState(false)

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const noteId = note?.id
  const noteStartSec = note?.startSec

  const handleSave = useCallback(() => {
    if (!title && !content) return

    setSaveStatus('saving')
    void workspaceApiService
      .saveNote({
        ...(noteId ? { id: noteId } : {}),
        title: title || 'Untitled Note',
        content,
        folder,
        ...(currentSec !== undefined || noteStartSec !== undefined
          ? { startSec: currentSec ?? noteStartSec ?? null }
          : {}),
      })
      .then((saved) => {
        setSaveStatus('saved')
        if (onSaveSuccess) onSaveSuccess(saved)
      })
  }, [title, content, folder, noteId, currentSec, noteStartSec, onSaveSuccess])

  // Auto-save every 1.5s on edit
  useEffect(() => {
    if (!title && !content) return

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(() => {
      handleSave()
    }, 1500)

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [title, content, folder, handleSave])

  const handleAiAction = async (action: 'summarize' | 'cleanup' | 'flashcards') => {
    setIsAiLoading(true)
    try {
      const res = await workspaceApiService.runAiAction(action, content || title)
      setAiPreview(res)
    } catch {
      // fallback
    } finally {
      setIsAiLoading(false)
    }
  }

  const handleAcceptAi = () => {
    if (aiPreview) {
      setContent((prev) => `${prev}\n\n${aiPreview.output}`)
      setAiPreview(null)
    }
  }

  const handleRejectAi = () => {
    setAiPreview(null)
  }

  const formatMinSec = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${String(m)}:${s < 10 ? '0' : ''}${String(s)}`
  }

  return (
    <div
      className="note-editor-card"
      style={{
        borderRadius: '24px',
        background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
        backdropFilter: 'blur(24px)',
        border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
        boxShadow: '0 20px 50px -10px rgb(var(--glass-shadow) / 0.3)',
        padding: '28px 32px',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
      }}
    >
      {/* Header bar with Saved indicator */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '1.2rem' }}>📝</span>
          <span style={{ fontWeight: 700, fontSize: '1.05rem', color: 'rgb(var(--text-primary))' }}>
            Note Editor
          </span>
          {resourceTitle && (
            <span
              style={{
                fontSize: '0.75rem',
                padding: '3px 10px',
                borderRadius: '999px',
                background: 'rgb(var(--bg-sunken))',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              Source: {resourceTitle} {currentSec !== undefined && `(${formatMinSec(currentSec)})`}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            style={{
              fontSize: '0.8rem',
              fontWeight: 600,
              color:
                saveStatus === 'saving' ? 'rgb(var(--text-warning))' : 'rgb(var(--text-success))',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background:
                  saveStatus === 'saving' ? 'rgb(var(--text-warning))' : 'rgb(var(--text-success))',
              }}
            />
            {saveStatus === 'saving' ? 'Saving...' : 'Saved'}
          </span>
          {onClose && (
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={onClose}
              style={{ borderRadius: '999px' }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Note Title & Folder input */}
      <div style={{ display: 'flex', gap: '12px' }}>
        <input
          type="text"
          className="input"
          placeholder="Note Title..."
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
          }}
          style={{
            flex: 1,
            fontSize: '1.1rem',
            fontWeight: 700,
            padding: '10px 16px',
            borderRadius: '14px',
            background: 'rgb(var(--bg-canvas))',
          }}
        />
        <input
          type="text"
          className="input"
          placeholder="Folder (e.g. Backend)"
          value={folder}
          onChange={(e) => {
            setFolder(e.target.value)
          }}
          style={{
            width: '180px',
            fontSize: '0.85rem',
            padding: '10px 16px',
            borderRadius: '14px',
            background: 'rgb(var(--bg-canvas))',
          }}
        />
      </div>

      {/* AI Actions Toolbar */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          padding: '10px 16px',
          borderRadius: '16px',
          background: 'rgb(var(--bg-sunken) / 0.4)',
          alignItems: 'center',
        }}
      >
        <span
          style={{
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'rgb(var(--text-brand))',
            marginRight: '4px',
          }}
        >
          ✨ AI Actions:
        </span>
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => {
            void handleAiAction('summarize')
          }}
          disabled={isAiLoading}
          style={{ borderRadius: '999px', fontSize: '0.78rem' }}
        >
          💡 Summarize into notes
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => {
            void handleAiAction('cleanup')
          }}
          disabled={isAiLoading}
          style={{ borderRadius: '999px', fontSize: '0.78rem' }}
        >
          ✨ Clean up rough notes
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => {
            void handleAiAction('flashcards')
          }}
          disabled={isAiLoading}
          style={{ borderRadius: '999px', fontSize: '0.78rem' }}
        >
          🎴 Turn into flashcards
        </button>
      </div>

      {/* AI Output Accept / Reject Preview Box (Anti-overwriting safety) */}
      {aiPreview && (
        <div
          style={{
            padding: '16px 20px',
            borderRadius: '16px',
            background: 'rgb(var(--bg-brand-primary) / 0.15)',
            border: '1px solid rgb(var(--bg-brand-primary) / 0.3)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'rgb(var(--text-brand))' }}>
              ✨ AI Generated Preview ({aiPreview.action})
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn--primary btn--xs"
                onClick={handleAcceptAi}
                style={{ borderRadius: '999px', padding: '4px 12px' }}
              >
                Accept (Insert)
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--xs"
                onClick={handleRejectAi}
                style={{ borderRadius: '999px', padding: '4px 12px' }}
              >
                Reject (Discard)
              </button>
            </div>
          </div>
          <pre
            style={{
              margin: 0,
              fontSize: '0.85rem',
              color: 'rgb(var(--text-primary))',
              whiteSpace: 'pre-wrap',
              fontFamily: 'inherit',
            }}
          >
            {aiPreview.output}
          </pre>
        </div>
      )}

      {/* Main Text Content */}
      <textarea
        className="textarea"
        placeholder="Write your study notes here... (Markdown supported)"
        value={content}
        onChange={(e) => {
          setContent(e.target.value)
        }}
        rows={10}
        style={{
          borderRadius: '16px',
          padding: '16px 20px',
          fontSize: '0.925rem',
          lineHeight: 1.6,
          background: 'rgb(var(--bg-canvas))',
          border: '1px solid rgb(var(--border-default))',
          fontFamily: 'inherit',
          resize: 'vertical',
        }}
      />
    </div>
  )
}
