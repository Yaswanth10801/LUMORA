export interface WorkspaceNote {
  id: string
  title: string
  content: string
  folder: string
  tags: string[]
  resourceId?: string | null
  itemId?: string | null
  startSec?: number | null
  endSec?: number | null
  updatedAt: string
}

export interface WorkspaceHighlight {
  id: string
  text: string
  color: 'YELLOW' | 'CYAN' | 'EMERALD' | 'MAGENTA'
  comment?: string | null
  resourceId: string
  startSec?: number | null
  createdAt: string
}

export interface WorkspaceBookmark {
  id: string
  targetType: 'RESOURCE' | 'NOTE' | 'TIMESTAMP' | 'CODE'
  targetId: string
  title: string
  timestampSec?: number | null
  collectionId?: string | null
  createdAt: string
}

export interface WorkspaceCollection {
  id: string
  name: string
  description?: string | null
  isPublic: boolean
  bookmarks?: WorkspaceBookmark[]
}

export interface WorkspaceSnippet {
  id: string
  title: string
  language: string
  code: string
  updatedAt: string
}

class WorkspaceApiService {
  private getStorageKey(key: string) {
    return `lumora_workspace_${key}`
  }

  // ─── NOTES ────────────────────────────────────────────────────────
  getNotes(folder?: string, query?: string): Promise<WorkspaceNote[]> {
    const raw = localStorage.getItem(this.getStorageKey('notes'))
    let list: WorkspaceNote[] = raw
      ? (JSON.parse(raw) as WorkspaceNote[])
      : [
          {
            id: 'note-demo-1',
            title: 'HTTP/2 Binary Framing & Multiplexing',
            content:
              'HTTP/2 breaks messages into binary frames (HEADERS, DATA) multiplexed over a single TCP connection.',
            folder: 'Networking',
            tags: ['http2', 'backend'],
            startSec: 144,
            updatedAt: new Date().toISOString(),
          },
        ]

    if (folder) list = list.filter((n) => n.folder === folder)
    if (query) {
      const q = query.toLowerCase()
      list = list.filter(
        (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
      )
    }
    return Promise.resolve(list)
  }

  async saveNote(note: Partial<WorkspaceNote>): Promise<WorkspaceNote> {
    const list = await this.getNotes()
    let savedNote: WorkspaceNote | null = null

    if (note.id != null) {
      list.forEach((n, idx) => {
        if (n.id === note.id) {
          list[idx] = { ...n, ...note, updatedAt: new Date().toISOString() }
          savedNote = list[idx]
        }
      })
    } else {
      savedNote = {
        id: `note-${String(Date.now())}`,
        title: note.title ?? 'Untitled Note',
        content: note.content ?? '',
        folder: note.folder ?? 'General',
        tags: note.tags ?? [],
        resourceId: note.resourceId ?? null,
        itemId: note.itemId ?? null,
        startSec: note.startSec ?? null,
        endSec: note.endSec ?? null,
        updatedAt: new Date().toISOString(),
      }
      list.unshift(savedNote)
    }

    localStorage.setItem(this.getStorageKey('notes'), JSON.stringify(list))
    if (savedNote) return savedNote
    if (list[0]) return list[0]
    return {
      id: `note-${String(Date.now())}`,
      title: note.title ?? 'Untitled Note',
      content: note.content ?? '',
      folder: note.folder ?? 'General',
      tags: note.tags ?? [],
      resourceId: note.resourceId ?? null,
      itemId: note.itemId ?? null,
      startSec: note.startSec ?? null,
      endSec: note.endSec ?? null,
      updatedAt: new Date().toISOString(),
    }
  }

  async deleteNote(id: string): Promise<void> {
    const list = await this.getNotes()
    const filtered = list.filter((n) => n.id !== id)
    localStorage.setItem(this.getStorageKey('notes'), JSON.stringify(filtered))
  }

  runAiAction(
    action: 'summarize' | 'cleanup' | 'flashcards',
    _content: string,
  ): Promise<{ action: string; output: string }> {
    if (action === 'summarize') {
      return Promise.resolve({
        action,
        output:
          '### Summary\n- HTTP/2 multiplexes streams over single TCP socket.\n- Binary frames reduce parsing overhead.\n- Eliminates Head-of-Line blocking at application layer.',
      })
    }
    if (action === 'cleanup') {
      return Promise.resolve({
        action,
        output:
          '## Structured Notes\n\n### Key Concepts\n- Binary Framing Layer\n- Stream Multiplexing\n- Header Compression (HPACK)',
      })
    }
    return Promise.resolve({
      action,
      output: JSON.stringify([
        {
          front: 'What is HTTP/2 multiplexing?',
          back: 'Interleaving multiple requests/responses over 1 TCP connection.',
        },
      ]),
    })
  }

  // ─── HIGHLIGHTS ──────────────────────────────────────────────────
  getHighlights(): Promise<WorkspaceHighlight[]> {
    const raw = localStorage.getItem(this.getStorageKey('highlights'))
    const list: WorkspaceHighlight[] = raw
      ? (JSON.parse(raw) as WorkspaceHighlight[])
      : [
          {
            id: 'hl-1',
            text: 'B-Trees guarantee logarithmic lookup time by maintaining balanced node depths.',
            color: 'YELLOW',
            comment: 'Important DB concept for indexing',
            resourceId: 'res-db-1',
            startSec: 312,
            createdAt: new Date().toISOString(),
          },
        ]
    return Promise.resolve(list)
  }

  async addHighlight(hl: Partial<WorkspaceHighlight>): Promise<WorkspaceHighlight> {
    const list = await this.getHighlights()
    const newHl: WorkspaceHighlight = {
      id: `hl-${String(Date.now())}`,
      text: hl.text ?? '',
      color: hl.color ?? 'YELLOW',
      comment: hl.comment ?? null,
      resourceId: hl.resourceId ?? 'res-demo',
      startSec: hl.startSec ?? null,
      createdAt: new Date().toISOString(),
    }
    list.unshift(newHl)
    localStorage.setItem(this.getStorageKey('highlights'), JSON.stringify(list))
    return newHl
  }

  async deleteHighlight(id: string): Promise<void> {
    const list = await this.getHighlights()
    const filtered = list.filter((h) => h.id !== id)
    localStorage.setItem(this.getStorageKey('highlights'), JSON.stringify(filtered))
  }

  // ─── BOOKMARKS & COLLECTIONS ──────────────────────────────────────
  getBookmarks(): Promise<WorkspaceBookmark[]> {
    const raw = localStorage.getItem(this.getStorageKey('bookmarks'))
    const list: WorkspaceBookmark[] = raw
      ? (JSON.parse(raw) as WorkspaceBookmark[])
      : [
          {
            id: 'bm-1',
            targetType: 'TIMESTAMP',
            targetId: 'res-db-1',
            title: 'B-Tree Node Splitting Explanation (05:12)',
            timestampSec: 312,
            createdAt: new Date().toISOString(),
          },
        ]
    return Promise.resolve(list)
  }

  async addBookmark(bm: Partial<WorkspaceBookmark>): Promise<WorkspaceBookmark> {
    const list = await this.getBookmarks()
    const newBm: WorkspaceBookmark = {
      id: `bm-${String(Date.now())}`,
      targetType: bm.targetType ?? 'RESOURCE',
      targetId: bm.targetId ?? 'target-demo',
      title: bm.title ?? 'Saved Bookmark',
      timestampSec: bm.timestampSec ?? null,
      collectionId: bm.collectionId ?? null,
      createdAt: new Date().toISOString(),
    }
    list.unshift(newBm)
    localStorage.setItem(this.getStorageKey('bookmarks'), JSON.stringify(list))
    return newBm
  }

  // ─── SNIPPETS ─────────────────────────────────────────────────────
  getSnippets(): Promise<WorkspaceSnippet[]> {
    const raw = localStorage.getItem(this.getStorageKey('snippets'))
    const list: WorkspaceSnippet[] = raw
      ? (JSON.parse(raw) as WorkspaceSnippet[])
      : [
          {
            id: 'snip-1',
            title: 'Binary Search Implementation',
            language: 'typescript',
            code: 'function binarySearch(arr: number[], target: number): number {\n  let left = 0, right = arr.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}',
            updatedAt: new Date().toISOString(),
          },
        ]
    return Promise.resolve(list)
  }

  async saveSnippet(snip: Partial<WorkspaceSnippet>): Promise<WorkspaceSnippet> {
    const list = await this.getSnippets()
    let saved: WorkspaceSnippet | null = null
    if (snip.id != null) {
      list.forEach((s, idx) => {
        if (s.id === snip.id) {
          list[idx] = { ...s, ...snip, updatedAt: new Date().toISOString() }
          saved = list[idx]
        }
      })
    } else {
      saved = {
        id: `snip-${String(Date.now())}`,
        title: snip.title ?? 'Untitled Snippet',
        language: snip.language ?? 'typescript',
        code: snip.code ?? '',
        updatedAt: new Date().toISOString(),
      }
      list.unshift(saved)
    }
    localStorage.setItem(this.getStorageKey('snippets'), JSON.stringify(list))
    if (saved) return saved
    if (list[0]) return list[0]
    return {
      id: `snip-${String(Date.now())}`,
      title: snip.title ?? 'Untitled Snippet',
      language: snip.language ?? 'typescript',
      code: snip.code ?? '',
      updatedAt: new Date().toISOString(),
    }
  }
}

export const workspaceApiService = new WorkspaceApiService()
