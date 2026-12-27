import { analyzeGoalDomain } from '../features/curriculum/goalDomainAnalyzer'
import { type ApiRoadmap, type ApiRoadmapItem } from '../features/curriculum/roadmap/roadmapAdapter'
import { resolveTopicVideo } from '../features/curriculum/topicVideos'
import { API_BASE, getAuthHeaders } from '../lib/apiBase'

const ACTIVE_ROADMAP_KEY = 'lumora_active_roadmap_id'
const CUSTOM_ROADMAPS_KEY = 'lumora_custom_roadmaps'

async function getHeaders(): Promise<Record<string, string>> {
  const extra: Record<string, string> = {}
  try {
    const activeId = localStorage.getItem(ACTIVE_ROADMAP_KEY)
    if (activeId) {
      extra['x-active-roadmap-id'] = activeId
    }
  } catch {
    // ignore storage access errors
  }
  return getAuthHeaders(extra)
}

export const CANONICAL_FULLSTACK_ROADMAP: ApiRoadmap = {
  id: 'fullstack-web-dev',
  title: 'Full Stack Web Development',
  domain: 'Web Development',
  description:
    'Comprehensive journey from foundational HTML/CSS and JavaScript to building robust full stack applications with React, Node, Express, Databases, and CI/CD deployment.',
  totalHours: 42.0,
  completedHours: 0,
  status: 'ACTIVE',
  modules: [
    {
      id: 'fswd-html',
      title: 'HTML',
      description: 'Semantic markup, modern HTML5 elements, forms, and web accessibility.',
      orderIndex: 1,
      isUnlocked: true,
      isCompleted: false,
      items: [
        {
          id: 'item-html-1',
          title: 'Semantic HTML5 Architecture & Document Flow',
          type: 'VIDEO',
          estMinutes: 25,
          isCompleted: false,
        },
        {
          id: 'item-html-2',
          title: 'Modern Form Controls, Inputs & Native Validation',
          type: 'READING',
          estMinutes: 15,
          isCompleted: false,
        },
        {
          id: 'item-html-3',
          title: 'Web Content Accessibility Guidelines (WCAG) & ARIA',
          type: 'EXERCISE',
          estMinutes: 20,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-css',
      title: 'CSS',
      description: 'Modern CSS, Flexbox, Grid, animations, and responsive layout design.',
      orderIndex: 2,
      isUnlocked: true,
      isCompleted: false,
      items: [
        {
          id: 'item-css-1',
          title: 'The CSS Box Model, Specificity & Cascade Layering',
          type: 'VIDEO',
          estMinutes: 30,
          isCompleted: false,
        },
        {
          id: 'item-css-2',
          title: 'Flexbox & CSS Grid Mastery for Responsive Interfaces',
          type: 'EXERCISE',
          estMinutes: 35,
          isCompleted: false,
        },
        {
          id: 'item-css-3',
          title: 'CSS Custom Properties & Fluid Typography Systems',
          type: 'READING',
          estMinutes: 15,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-javascript',
      title: 'JavaScript',
      description: 'Modern ES6+ syntax, asynchronous programming, DOM APIs, and closures.',
      orderIndex: 3,
      isUnlocked: true,
      isCompleted: false,
      items: [
        {
          id: 'item-js-1',
          title: 'Modern ES6+ Core Syntax, Scope & Closures',
          type: 'VIDEO',
          estMinutes: 40,
          isCompleted: false,
        },
        {
          id: 'item-js-2',
          title: 'Asynchronous JavaScript: Promises & Async/Await',
          type: 'VIDEO',
          estMinutes: 35,
          isCompleted: false,
        },
        {
          id: 'item-js-3',
          title: 'DOM Manipulation & High Performance Event Handling',
          type: 'EXERCISE',
          estMinutes: 30,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-git',
      title: 'Git & GitHub',
      description: 'Version control workflows, branching, pull requests, and collaboration.',
      orderIndex: 4,
      isUnlocked: true,
      isCompleted: false,
      items: [
        {
          id: 'item-git-1',
          title: 'Git Fundamentals: Commits, Trees & Head Pointers',
          type: 'VIDEO',
          estMinutes: 20,
          isCompleted: false,
        },
        {
          id: 'item-git-2',
          title: 'Feature Branching, Rebasing & Resolving Merge Conflicts',
          type: 'EXERCISE',
          estMinutes: 25,
          isCompleted: false,
        },
        {
          id: 'item-git-3',
          title: 'GitHub Pull Request Review Protocols & Forking Models',
          type: 'READING',
          estMinutes: 15,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-react',
      title: 'React',
      description: 'Component architecture, hooks, state management, and modern SPA patterns.',
      orderIndex: 5,
      isUnlocked: true,
      isCompleted: false,
      items: [
        {
          id: 'item-react-1',
          title: 'React Components, JSX & Unidirectional Data Flow',
          type: 'VIDEO',
          estMinutes: 45,
          isCompleted: false,
        },
        {
          id: 'item-react-2',
          title: 'Mastering Hooks: useState, useEffect, useMemo, useRef',
          type: 'VIDEO',
          estMinutes: 40,
          isCompleted: false,
        },
        {
          id: 'item-react-3',
          title: 'State Management & Custom Hook Abstractions',
          type: 'EXERCISE',
          estMinutes: 35,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-node',
      title: 'Node.js',
      description: 'V8 runtime, event loop, file system, streams, and server-side JavaScript.',
      orderIndex: 6,
      isUnlocked: false,
      isCompleted: false,
      items: [
        {
          id: 'item-node-1',
          title: 'Node.js Architecture: libuv, Event Loop & Non-blocking I/O',
          type: 'VIDEO',
          estMinutes: 35,
          isCompleted: false,
        },
        {
          id: 'item-node-2',
          title: 'Working with Filesystems, Buffers & Streaming Pipelines',
          type: 'EXERCISE',
          estMinutes: 30,
          isCompleted: false,
        },
        {
          id: 'item-node-3',
          title: 'Package Management & Building NPM Executables',
          type: 'READING',
          estMinutes: 15,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-express',
      title: 'Express',
      description: 'RESTful API architecture, middleware pipeline, routing, and error handling.',
      orderIndex: 7,
      isUnlocked: false,
      isCompleted: false,
      items: [
        {
          id: 'item-express-1',
          title: 'REST API Design & Express Router Structure',
          type: 'VIDEO',
          estMinutes: 30,
          isCompleted: false,
        },
        {
          id: 'item-express-2',
          title: 'Custom Middleware Pipelines, Validation & Error Handling',
          type: 'EXERCISE',
          estMinutes: 35,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-database',
      title: 'Database',
      description: 'Relational data modeling, SQL queries, PostgreSQL, and Prisma ORM.',
      orderIndex: 8,
      isUnlocked: false,
      isCompleted: false,
      items: [
        {
          id: 'item-db-1',
          title: 'Relational Schema Design & Normalization in PostgreSQL',
          type: 'VIDEO',
          estMinutes: 40,
          isCompleted: false,
        },
        {
          id: 'item-db-2',
          title: 'Prisma ORM Modeling, Migrations & Indexing Strategies',
          type: 'EXERCISE',
          estMinutes: 40,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-auth',
      title: 'Authentication',
      description: 'User security, JWTs, OAuth2, session management, and RBAC authorization.',
      orderIndex: 9,
      isUnlocked: false,
      isCompleted: false,
      items: [
        {
          id: 'item-auth-1',
          title: 'Password Hashing, Salt & Bcrypt Security Principles',
          type: 'VIDEO',
          estMinutes: 25,
          isCompleted: false,
        },
        {
          id: 'item-auth-2',
          title: 'JWT Token Lifecycle, Refresh Tokens & Secure Cookies',
          type: 'EXERCISE',
          estMinutes: 35,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-deployment',
      title: 'Deployment',
      description: 'Docker containerization, CI/CD pipelines, reverse proxies, and cloud hosting.',
      orderIndex: 10,
      isUnlocked: false,
      isCompleted: false,
      items: [
        {
          id: 'item-deploy-1',
          title: 'Dockerizing Full Stack Node & React Applications',
          type: 'VIDEO',
          estMinutes: 35,
          isCompleted: false,
        },
        {
          id: 'item-deploy-2',
          title: 'GitHub Actions Automated Testing & Continuous Deployment',
          type: 'EXERCISE',
          estMinutes: 35,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'fswd-project',
      title: 'Full Stack Project',
      description: 'Capstone end-to-end full stack production app integrating all layers.',
      orderIndex: 11,
      isUnlocked: false,
      isCompleted: false,
      items: [
        {
          id: 'item-proj-1',
          title: 'Architecting & Scaffolding the Production Web Application',
          type: 'VIDEO',
          estMinutes: 45,
          isCompleted: false,
        },
        {
          id: 'item-proj-2',
          title: 'End-to-End Implementation, Security Hardening & Launch',
          type: 'EXERCISE',
          estMinutes: 60,
          isCompleted: false,
        },
      ],
    },
  ],
}

export const CANONICAL_BACKEND_ROADMAP: ApiRoadmap = {
  id: 'demo-roadmap-1',
  title: 'Backend Engineer 2026',
  domain: 'Backend Engineering',
  description:
    'Master modern backend infrastructure, distributed systems, networking protocols, database architecture, and NestJS APIs.',
  totalHours: 32.5,
  completedHours: 12.0,
  status: 'ACTIVE',
  modules: [
    {
      id: 'mod-1',
      title: 'Operating Systems & System Architecture',
      description: 'Process management, virtual memory, threads, IPC, and system calls.',
      orderIndex: 1,
      isUnlocked: true,
      isCompleted: true,
      items: [
        {
          id: 'item-1',
          title: 'Process vs Thread Execution & CPU Scheduling',
          type: 'VIDEO',
          estMinutes: 18,
          isCompleted: true,
        },
        {
          id: 'item-2',
          title: 'Virtual Memory, Page Tables & Swap Space',
          type: 'READING',
          estMinutes: 12,
          isCompleted: true,
        },
      ],
    },
    {
      id: 'mod-2',
      title: 'Networking & Application Protocols',
      description: 'Deep dive into HTTP/1.1, HTTP/2 multiplexing, QUIC/HTTP/3, and TCP sockets.',
      orderIndex: 2,
      isUnlocked: true,
      isCompleted: false,
      items: [
        {
          id: 'item-3',
          title: 'HTTP/2 Multiplexing & Binary Framing',
          type: 'VIDEO',
          estMinutes: 24,
          isCompleted: false,
        },
        {
          id: 'item-4',
          title: 'TCP 3-Way Handshake & Socket Lifecycle',
          type: 'EXERCISE',
          estMinutes: 20,
          isCompleted: false,
        },
      ],
    },
    {
      id: 'mod-3',
      title: 'Database Indexing & Storage Engines',
      description: 'B-Trees, LSM-Trees, WAL logs, transaction isolation, and query plans.',
      orderIndex: 3,
      isUnlocked: true,
      isCompleted: false,
      items: [
        {
          id: 'item-5',
          title: 'B-Tree vs Hash Indexing in PostgreSQL',
          type: 'VIDEO',
          estMinutes: 30,
          isCompleted: false,
        },
        {
          id: 'item-6',
          title: 'Write-Ahead Logging & Crash Recovery',
          type: 'READING',
          estMinutes: 15,
          isCompleted: false,
        },
      ],
    },
  ],
}

export const roadmapService = {
  /**
   * Retrieves the currently active roadmap ID.
   */
  getActiveRoadmapId(): string | null {
    try {
      return localStorage.getItem(ACTIVE_ROADMAP_KEY)
    } catch {
      return null
    }
  },

  /**
   * Updates the active roadmap ID and dispatches an event so all views react in real time.
   */
  setActiveRoadmapId(id: string): void {
    try {
      localStorage.setItem(ACTIVE_ROADMAP_KEY, id)
      window.dispatchEvent(
        new CustomEvent('lumora:active-roadmap-changed', {
          detail: { roadmapId: id },
        }),
      )
      // Inform backend so database updatedAt and active status reflect this selection
      void getHeaders().then((headers) => {
        fetch(`${API_BASE}/roadmaps/${encodeURIComponent(id)}/select`, {
          method: 'POST',
          headers,
        }).catch(() => undefined)
      })
    } catch (e) {
      console.warn('Failed to set active roadmap ID in storage', e)
    }
  },

  /**
   * Retrieves all roadmaps saved locally in browser storage.
   */
  getSavedCustomRoadmaps(): ApiRoadmap[] {
    try {
      const stored = localStorage.getItem(CUSTOM_ROADMAPS_KEY)
      if (!stored) return []
      const list = JSON.parse(stored) as unknown
      return Array.isArray(list) ? (list as ApiRoadmap[]) : []
    } catch {
      return []
    }
  },

  /**
   * Saves a generated or updated roadmap locally to ensure it is immediately available across views.
   */
  saveCustomRoadmap(roadmap: ApiRoadmap, makeActive = false): void {
    try {
      const current = this.getSavedCustomRoadmaps()
      const existingIdx = current.findIndex((r) => r.id === roadmap.id)
      let updated: ApiRoadmap[]
      if (existingIdx !== -1) {
        updated = [...current]
        updated[existingIdx] = roadmap
      } else {
        updated = [roadmap, ...current]
      }
      localStorage.setItem(CUSTOM_ROADMAPS_KEY, JSON.stringify(updated))
      if (makeActive || !this.getActiveRoadmapId()) {
        this.setActiveRoadmapId(roadmap.id)
      }
    } catch (e) {
      console.warn('Failed to save custom roadmap', e)
    }
  },

  /**
   * Lists all roadmaps for the learner (from backend API and local store).
   */
  async listUserRoadmaps(): Promise<ApiRoadmap[]> {
    try {
      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/roadmaps`, { headers, cache: 'no-store' })
      if (res.ok) {
        const json = (await res.json()) as { data?: ApiRoadmap[] } | ApiRoadmap[]
        const backendRoadmaps: ApiRoadmap[] = Array.isArray(json) ? json : (json.data ?? [])
        try {
          localStorage.setItem(CUSTOM_ROADMAPS_KEY, JSON.stringify(backendRoadmaps))
          const activeId = this.getActiveRoadmapId()
          if (
            activeId &&
            activeId !== CANONICAL_FULLSTACK_ROADMAP.id &&
            activeId !== CANONICAL_BACKEND_ROADMAP.id &&
            activeId !== 'demo-roadmap-1' &&
            !backendRoadmaps.some((r) => r.id === activeId)
          ) {
            localStorage.removeItem(ACTIVE_ROADMAP_KEY)
          }
        } catch {
          // ignore storage errors
        }
        return backendRoadmaps
      }
    } catch (err) {
      console.warn('Could not fetch remote roadmaps, using local list:', err)
    }

    return this.getSavedCustomRoadmaps()
  },

  /**
   * Retrieves a full roadmap with modules and items.
   * If the cached version is marked isFallback, it always fetches fresh from backend to pick up the AI replacement.
   */
  async getRoadmap(id: string, bypassCache = false): Promise<ApiRoadmap> {
    // 1. Check canonical constants
    if (id === CANONICAL_FULLSTACK_ROADMAP.id) return CANONICAL_FULLSTACK_ROADMAP
    if (id === CANONICAL_BACKEND_ROADMAP.id || id === 'demo-roadmap-1')
      return CANONICAL_BACKEND_ROADMAP

    // 2. Check local storage
    const customList = this.getSavedCustomRoadmaps()
    const foundCustom = customList.find((r) => r.id === id)
    // If not bypassing cache, and we have a custom roadmap that is NOT a fallback waiting for AI refinement, return it
    if (foundCustom && !bypassCache && foundCustom.isFallback === false) {
      return foundCustom
    }

    // 3. Try backend API
    try {
      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/roadmaps/${encodeURIComponent(id)}`, { headers })
      if (res.ok) {
        const json = (await res.json()) as { data?: ApiRoadmap | undefined }
        const candidate = json.data ?? (json as Partial<ApiRoadmap>)
        if (typeof candidate.id === 'string' && candidate.id.length > 0) {
          const rm = candidate as ApiRoadmap
          this.saveCustomRoadmap(rm)
          return rm
        }
      }
    } catch (err) {
      console.warn(`Failed to fetch roadmap ${id} from API`, err)
    }

    // 4. Return cached version if backend is unreachable
    if (foundCustom) return foundCustom

    // 5. Fallback if not found: dynamically generate a track for this ID/goal instead of returning presets
    const matchingCustom = customList.find(
      (r) =>
        r.id === id ||
        (r as ApiRoadmap & { goalId?: string }).goalId === id ||
        r.title.toLowerCase().includes(id.toLowerCase()),
    )
    if (matchingCustom) return matchingCustom

    const fallbackTitle = id.startsWith('roadmap-')
      ? 'Custom Learning Path'
      : id.replace(/[-_]/g, ' ')
    return this.createCurriculumForGoal(fallbackTitle)
  },

  /**
   * Manually triggers or queries the AI model refinement cycle for a fallback roadmap.
   */
  async refineRoadmap(id: string): Promise<{ status: string; message: string }> {
    try {
      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/roadmaps/${encodeURIComponent(id)}/refine`, {
        method: 'POST',
        headers,
      })
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { status: string; message: string } | undefined
        }
        return json.data ?? (json as { status: string; message: string })
      }
    } catch (err) {
      console.warn('Failed to call refineRoadmap endpoint', err)
    }
    return { status: 'ERROR', message: 'Failed to trigger AI refinement.' }
  },

  /**
   * Updates an item's completion status locally and dispatches to the backend.
   */
  async updateItemProgress(roadmapId: string, itemId: string, isCompleted: boolean): Promise<void> {
    try {
      const roadmaps = this.getSavedCustomRoadmaps()
      const rm = roadmaps.find((r) => r.id === roadmapId)
      if (rm) {
        for (const m of rm.modules) {
          for (const it of m.items ?? []) {
            if (it.id === itemId) {
              it.isCompleted = isCompleted
            }
          }
          if (m.items && m.items.length > 0) {
            m.isCompleted = m.items.every((it) => it.isCompleted)
          }
        }
        this.saveCustomRoadmap(rm)
      }

      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/progress`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          learningItemId: itemId,
          progressPercent: isCompleted ? 100 : 0,
        }),
      })
      if (res.ok) {
        window.dispatchEvent(
          new CustomEvent('lumora:analytics-updated', {
            detail: { roadmapId, itemId, isCompleted },
          }),
        )
      }
    } catch (e) {
      console.warn('Failed to update progress', e)
    }
  },

  /**
   * Deletes a roadmap both locally and on the backend.
   */
  async deleteRoadmap(id: string): Promise<boolean> {
    try {
      // 1. Remove from local custom storage
      const current = this.getSavedCustomRoadmaps()
      const filtered = current.filter((r) => r.id !== id)
      localStorage.setItem(CUSTOM_ROADMAPS_KEY, JSON.stringify(filtered))

      // 2. Clear active ID if this was active
      if (this.getActiveRoadmapId() === id) {
        const nextActive = filtered[0]?.id ?? null
        if (nextActive) {
          this.setActiveRoadmapId(nextActive)
        } else {
          try {
            localStorage.removeItem(ACTIVE_ROADMAP_KEY)
          } catch {
            // ignore
          }
        }
      }

      // 3. Delete from backend API
      const headers = await getHeaders()
      await fetch(`${API_BASE}/roadmaps/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      }).catch(() => null)

      // 4. Dispatch event so all views update immediately
      window.dispatchEvent(
        new CustomEvent('lumora:roadmap-deleted', {
          detail: { roadmapId: id },
        }),
      )

      return true
    } catch (e) {
      console.warn('Failed to delete roadmap', e)
      return false
    }
  },

  /**
   * Helper to create a rich curriculum client-side when matching a goal.
   */
  createCurriculumForGoal(
    goalTitle: string,
    explicitDomain?: string,
    hours = 10,
    level = 'BEGINNER',
  ): ApiRoadmap {
    const cleanGoal = goalTitle.trim()
    const id = `roadmap-${String(Date.now())}`

    if (cleanGoal.toLowerCase().includes('full stack')) {
      const fullstackCopy: ApiRoadmap = {
        ...CANONICAL_FULLSTACK_ROADMAP,
        id,
        title: cleanGoal,
        modules: CANONICAL_FULLSTACK_ROADMAP.modules.map((m, idx) => ({
          ...m,
          id: `${id}-mod-${String(idx + 1)}`,
          items: m.items?.map((it, itIdx) => ({
            ...it,
            id: `${id}-item-${String(idx + 1)}-${String(itIdx + 1)}`,
          })),
        })),
      }
      this.saveCustomRoadmap(fullstackCopy)
      this.setActiveRoadmapId(id)
      return fullstackCopy
    }

    const totalHours = Math.max(12, Math.round(hours * 3))

    const createVideoItem = (
      itemId: string,
      itemTitle: string,
      modIndex: number,
      estMinutes: number,
    ): ApiRoadmapItem => {
      const vid = resolveTopicVideo(cleanGoal, modIndex, itemTitle)
      return {
        id: itemId,
        title: itemTitle,
        type: 'VIDEO',
        estMinutes,
        isCompleted: false,
        primaryResource: {
          id: `res-vid-${itemId}`,
          url: vid.url,
          title: vid.title,
          channelName: vid.channel,
          durationSeconds: vid.durationSec,
          thumbnailUrl: vid.thumbnailUrl,
          description: `Curated lesson video by ${vid.channel}: ${vid.title}.`,
        },
      }
    }

    const createArticleItem = (
      itemId: string,
      itemTitle: string,
      modTitle: string,
      estMinutes: number,
    ): ApiRoadmapItem => ({
      id: itemId,
      title: itemTitle,
      type: 'ARTICLE',
      estMinutes,
      isCompleted: false,
      primaryResource: {
        id: `res-art-${itemId}`,
        url: `internal://notes/${itemId}`,
        title: itemTitle,
        channelName: 'Lumora Curriculum',
        description: `### ${modTitle} — Architectural Notes\n\n- **Foundations**: Core principles, mental models, and lifecycle mechanics.\n- **Design Conventions**: Idiomatic patterns and production best practices.\n- **Verification**: Diagnostics, performance profiling, and test assertions.`,
      },
    })

    const createQuizItem = (
      itemId: string,
      itemTitle: string,
      modTitle: string,
      estMinutes: number,
    ): ApiRoadmapItem => ({
      id: itemId,
      title: itemTitle,
      type: 'QUIZ',
      estMinutes,
      isCompleted: false,
      primaryResource: {
        id: `res-quiz-${itemId}`,
        url: `internal://quiz/${itemId}`,
        title: itemTitle,
        channelName: 'Lumora Diagnostics',
        description: `Knowledge check asserting comprehension of ${modTitle}.`,
      },
    })

    const createExerciseItem = (
      itemId: string,
      itemTitle: string,
      modTitle: string,
      estMinutes: number,
    ): ApiRoadmapItem => ({
      id: itemId,
      title: itemTitle,
      type: 'EXERCISE',
      estMinutes,
      isCompleted: false,
      primaryResource: {
        id: `res-ex-${itemId}`,
        url: `internal://exercise/${itemId}`,
        title: itemTitle,
        channelName: 'Lumora Labs',
        description: `Hands-on practical implementation challenge for ${modTitle}.`,
      },
    })

    const domainAnalysis = analyzeGoalDomain(cleanGoal)
    const effectiveDomain =
      explicitDomain && explicitDomain !== 'Technology' ? explicitDomain : domainAnalysis.domain

    const modules: ApiRoadmap['modules'] = domainAnalysis.sampleModules.map((sm, mIdx) => {
      const modId = `${id}-mod-${String(mIdx + 1)}`
      const modItems: ApiRoadmapItem[] = [
        createVideoItem(
          `${modId}-item-1`,
          sm.topics[0] ? `Lecture: ${sm.topics[0]}` : `Core Concepts in ${sm.title}`,
          mIdx + 1,
          30,
        ),
        createArticleItem(
          `${modId}-item-2`,
          sm.topics[1] ? `Guide: ${sm.topics[1]}` : `Study Guide for ${sm.title}`,
          sm.title,
          15,
        ),
      ]

      if (domainAnalysis.activityTone === 'CLINICAL') {
        modItems.push(
          createQuizItem(
            `${modId}-item-3`,
            sm.topics[2] ? `Diagnostic Check: ${sm.topics[2]}` : `Anatomical Checkpoint Quiz`,
            sm.title,
            15,
          ),
        )
      } else if (domainAnalysis.activityTone === 'CREATIVE') {
        modItems.push(
          createExerciseItem(
            `${modId}-item-3`,
            sm.topics[2] ? `Field Practice: ${sm.topics[2]}` : `Creative Technique Drill`,
            sm.title,
            35,
          ),
        )
      } else if (domainAnalysis.activityTone === 'BUSINESS') {
        modItems.push(
          createExerciseItem(
            `${modId}-item-3`,
            sm.topics[2] ? `Campaign Drill: ${sm.topics[2]}` : `Strategy Case Drill`,
            sm.title,
            30,
          ),
        )
        modItems.push(
          createQuizItem(`${modId}-item-4`, `Knowledge Check: ${sm.title}`, sm.title, 10),
        )
      } else if (domainAnalysis.activityTone === 'DATA') {
        modItems.push(
          createExerciseItem(
            `${modId}-item-3`,
            sm.topics[2] ? `Query Challenge: ${sm.topics[2]}` : `Interactive SQL Lab`,
            sm.title,
            30,
          ),
        )
        modItems.push(
          createQuizItem(`${modId}-item-4`, `Query Logic Check: ${sm.title}`, sm.title, 10),
        )
      } else {
        modItems.push(
          createExerciseItem(
            `${modId}-item-3`,
            sm.topics[2] ? `Hands-on Lab: ${sm.topics[2]}` : `Interactive Lab Challenge`,
            sm.title,
            30,
          ),
        )
        modItems.push(createQuizItem(`${modId}-item-4`, `Mastery Check: ${sm.title}`, sm.title, 10))
      }

      return {
        id: modId,
        title: sm.title,
        description: sm.desc,
        orderIndex: mIdx + 1,
        isUnlocked: mIdx === 0,
        isCompleted: false,
        items: modItems,
      }
    })

    const newRoadmap: ApiRoadmap = {
      id,
      title: cleanGoal,
      domain: effectiveDomain,
      description: `Personalized AI curriculum dynamically synthesized for ${cleanGoal} (${level.toLowerCase()}, ${String(hours)} hrs/week).`,
      totalHours,
      completedHours: 0,
      status: 'ACTIVE',
      modules,
    }

    this.saveCustomRoadmap(newRoadmap)
    this.setActiveRoadmapId(id)
    return newRoadmap
  },
}
