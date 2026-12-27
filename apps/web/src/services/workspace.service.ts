import { API_BASE, getAuthHeaders } from '../lib/apiBase'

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
    let list: WorkspaceNote[] = []
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as unknown
        if (Array.isArray(parsed)) {
          list = parsed.map((item: Record<string, unknown>, idx: number) => {
            const rawDate = (item.updatedAt ?? item.timestamp ?? item.createdAt) as
              | string
              | undefined
            const validDate =
              rawDate && !isNaN(new Date(rawDate).getTime())
                ? new Date(rawDate).toISOString()
                : new Date().toISOString()
            const toStr = (v: unknown): string =>
              typeof v === 'string' || typeof v === 'number' ? String(v) : ''
            const idVal = toStr(item.id)
            const titleVal = toStr(item.title)
            const folderVal = toStr(item.folder)
            const courseTitleVal = toStr(item.courseTitle)
            return {
              id: idVal.length > 0 ? idVal : `note-${String(idx)}`,
              title: titleVal.length > 0 ? titleVal : 'Study Note',
              content: toStr(item.content),
              folder:
                folderVal.length > 0
                  ? folderVal
                  : courseTitleVal.length > 0
                    ? courseTitleVal
                    : 'Curriculum Notes',
              tags: Array.isArray(item.tags) ? (item.tags as string[]) : ['Study Notes'],
              resourceId: (item.resourceId as string | null) ?? null,
              itemId: (item.itemId as string | null) ?? null,
              startSec: typeof item.startSec === 'number' ? item.startSec : null,
              endSec: typeof item.endSec === 'number' ? item.endSec : null,
              updatedAt: validDate,
            }
          })
        }
      } catch {
        list = []
      }
    } else {
      list = [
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
    }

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

  async deleteSnippet(id: string): Promise<void> {
    const list = await this.getSnippets()
    const filtered = list.filter((s) => s.id !== id)
    localStorage.setItem(this.getStorageKey('snippets'), JSON.stringify(filtered))
  }

  // ─── MULTI-LANGUAGE CODE EXECUTION (PYTHON, JAVA, C++, JS) ──────
  async executeCode(req: {
    language: 'python' | 'java' | 'cpp' | 'c++' | 'javascript' | 'typescript'
    code: string
    stdin?: string | undefined
  }): Promise<{
    success: boolean
    output: string
    error?: string | null
    compilerError?: string | null
    exitCode?: number | null
    executionTimeMs?: number | null
    language: string
  }> {
    const headers = await getAuthHeaders()
    try {
      const res = await fetch(`${API_BASE}/workspace/run-code`, {
        method: 'POST',
        headers,
        body: JSON.stringify(req),
      })
      if (res.ok) {
        return (await res.json()) as {
          success: boolean
          output: string
          error?: string | null
          compilerError?: string | null
          exitCode?: number | null
          executionTimeMs?: number | null
          language: string
        }
      }
    } catch (err) {
      console.warn('[WorkspaceApiService executeCode API fallback]', err)
    }

    // Direct Wandbox fallback if API server is not reached
    try {
      const compilerMap: Record<string, string> = {
        python: 'cpython-3.12.7',
        java: 'openjdk-jdk-21+35',
        cpp: 'gcc-13.2.0',
        'c++': 'gcc-13.2.0',
        javascript: 'nodejs-20.17.0',
        typescript: 'nodejs-20.17.0',
      }
      const lang = req.language.toLowerCase()
      let codeToRun = req.code
      if (lang === 'java') {
        codeToRun = codeToRun.replace(/\bpublic\s+class\s+([A-Za-z0-9_]+)/g, 'class $1')
      }
      const t0 = Date.now()
      const compiler = compilerMap[lang] ?? 'cpython-3.12.7'
      interface WandboxResponse {
        program_output?: string
        compiler_error?: string
        compiler_message?: string
        program_error?: string
        status?: string
      }
      const wbRes = (await fetch('https://wandbox.org/api/compile.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compiler,
          code: codeToRun,
          stdin: req.stdin ?? '',
        }),
      }).then((r) => r.json())) as WandboxResponse

      const elapsed = Date.now() - t0
      const progOut = wbRes.program_output ?? ''
      const compErr = wbRes.compiler_error ?? wbRes.compiler_message ?? ''
      const progErr = wbRes.program_error ?? ''
      const output =
        progOut.length > 0
          ? progOut
          : compErr.length > 0
            ? compErr
            : progErr.length > 0
              ? progErr
              : 'Program finished with no output.'

      return {
        success: !compErr && !progErr,
        output,
        error: progErr.length > 0 ? progErr : null,
        compilerError: compErr.length > 0 ? compErr : null,
        exitCode: wbRes.status ? Number.parseInt(wbRes.status, 10) : 0,
        executionTimeMs: elapsed,
        language: req.language,
      }
    } catch (fallbackErr: unknown) {
      const errMessage = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
      return {
        success: false,
        output: '',
        error: `Execution failed: ${errMessage}`,
        executionTimeMs: 0,
        language: req.language,
      }
    }
  }
}

export const workspaceApiService = new WorkspaceApiService()
