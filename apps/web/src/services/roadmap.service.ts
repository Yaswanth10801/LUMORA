import { ApiRoadmap } from '../features/curriculum/roadmap/roadmapAdapter'
import { supabase } from '../lib/supabase'

const API_BASE = '/api/v1'
const ACTIVE_ROADMAP_KEY = 'lumora_active_roadmap_id'
const CUSTOM_ROADMAPS_KEY = 'lumora_custom_roadmaps'

async function getHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession()
      if (data.session?.access_token) {
        headers.Authorization = `Bearer ${data.session.access_token}`
      }
    } catch {
      // Fallback if supabase session call fails
    }
  }
  return headers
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
      const list = JSON.parse(stored)
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  },

  /**
   * Saves a generated or updated roadmap locally to ensure it is immediately available across views.
   */
  saveCustomRoadmap(roadmap: ApiRoadmap): void {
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
      this.setActiveRoadmapId(roadmap.id)
    } catch (e) {
      console.warn('Failed to save custom roadmap', e)
    }
  },

  /**
   * Lists all roadmaps for the learner (from backend API and local store).
   */
  async listUserRoadmaps(): Promise<ApiRoadmap[]> {
    const customList = this.getSavedCustomRoadmaps()
    const result: ApiRoadmap[] = [...customList]

    try {
      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/roadmaps`, { headers })
      if (res.ok) {
        const json = await res.json()
        const backendRoadmaps: ApiRoadmap[] = json.data || json || []
        backendRoadmaps.forEach((br) => {
          if (!result.some((r) => r.id === br.id)) {
            result.push(br)
          }
        })
      }
    } catch (err) {
      console.warn('Could not fetch remote roadmaps, using local list:', err)
    }

    // Only include canonical default if user has no roadmaps at all
    if (result.length === 0) {
      result.push(CANONICAL_BACKEND_ROADMAP)
    }

    return result
  },

  /**
   * Retrieves a full roadmap with modules and items.
   */
  async getRoadmap(id: string): Promise<ApiRoadmap> {
    // 1. Check local storage
    const customList = this.getSavedCustomRoadmaps()
    const foundCustom = customList.find((r) => r.id === id)
    if (foundCustom) return foundCustom

    // 2. Check canonical constants
    if (id === CANONICAL_FULLSTACK_ROADMAP.id) return CANONICAL_FULLSTACK_ROADMAP
    if (id === CANONICAL_BACKEND_ROADMAP.id || id === 'demo-roadmap-1')
      return CANONICAL_BACKEND_ROADMAP

    // 3. Try backend API
    try {
      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/roadmaps/${encodeURIComponent(id)}`, { headers })
      if (res.ok) {
        const json = await res.json()
        const rm = json.data || json
        if (rm && rm.id) {
          this.saveCustomRoadmap(rm)
          return rm
        }
      }
    } catch (err) {
      console.warn(`Failed to fetch roadmap ${id} from API`, err)
    }

    // 4. Fallback if not found: dynamically generate a track for this ID/goal instead of returning presets
    const matchingCustom = customList.find(
      (r) =>
        r.id === id || (r as any).goalId === id || r.title.toLowerCase().includes(id.toLowerCase()),
    )
    if (matchingCustom) return matchingCustom

    const fallbackTitle = id.startsWith('roadmap-')
      ? 'Custom Learning Path'
      : id.replace(/[-_]/g, ' ')
    return this.createCurriculumForGoal(fallbackTitle)
  },

  /**
   * Updates an item's completion status locally and dispatches to the backend.
   */
  async updateItemProgress(
    roadmapId: string,
    itemId: string,
    isCompleted: boolean,
  ): Promise<void> {
    try {
      const roadmaps = this.getSavedCustomRoadmaps()
      const rm = roadmaps.find((r) => r.id === roadmapId)
      if (rm) {
        for (const m of rm.modules || []) {
          for (const it of m.items || []) {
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
      await fetch(`${API_BASE}/progress`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          learningItemId: itemId,
          progressPercent: isCompleted ? 100 : 0,
        }),
      })
    } catch (e) {
      console.warn('Failed to update progress', e)
    }
  },

  /**
   * Helper to create a rich curriculum client-side when matching a goal.
   */
  createCurriculumForGoal(
    goalTitle: string,
    domain = 'Technology',
    hours = 10,
    level = 'BEGINNER',
  ): ApiRoadmap {
    const cleanGoal = goalTitle.trim()
    const id = `roadmap-${Date.now()}`

    const totalHours = Math.max(12, Math.round(hours * 3))

    const modules: ApiRoadmap['modules'] = [
      {
        id: `${id}-mod-1`,
        title: `${cleanGoal} Fundamentals & Mental Models`,
        description: `Essential core principles, terminology, architecture, and environmental setup for ${cleanGoal}.`,
        orderIndex: 1,
        isUnlocked: true,
        isCompleted: false,
        items: [
          {
            id: `${id}-item-1`,
            title: `Introduction & Conceptual Overview of ${cleanGoal}`,
            type: 'VIDEO',
            estMinutes: 25,
            isCompleted: false,
          },
          {
            id: `${id}-item-2`,
            title: `Core Principles, Mechanics & Setup Guide`,
            type: 'ARTICLE',
            estMinutes: 15,
            isCompleted: false,
          },
          {
            id: `${id}-item-3`,
            title: `Check for Understanding: Foundations Quiz`,
            type: 'QUIZ',
            estMinutes: 10,
            isCompleted: false,
          },
        ],
      },
      {
        id: `${id}-mod-2`,
        title: `${cleanGoal} Architecture & Tooling`,
        description: `Project structure conventions, standard libraries, idiomatic patterns, and development workflow for ${cleanGoal}.`,
        orderIndex: 2,
        isUnlocked: true,
        isCompleted: false,
        items: [
          {
            id: `${id}-item-4`,
            title: `Deep Dive into ${cleanGoal} Structure & Tooling`,
            type: 'VIDEO',
            estMinutes: 35,
            isCompleted: false,
          },
          {
            id: `${id}-item-5`,
            title: `Interactive Coding Challenge: Building with ${cleanGoal}`,
            type: 'EXERCISE',
            estMinutes: 30,
            isCompleted: false,
          },
        ],
      },
      {
        id: `${id}-mod-3`,
        title: `${cleanGoal} Implementation Mechanics`,
        description: `Practical implementation workflows, data handling, APIs, and business logic execution.`,
        orderIndex: 3,
        isUnlocked: false,
        isCompleted: false,
        items: [
          {
            id: `${id}-item-6`,
            title: `Implementation Workflows & Core Mechanics`,
            type: 'VIDEO',
            estMinutes: 40,
            isCompleted: false,
          },
          {
            id: `${id}-item-7`,
            title: `Hands-on Project Lab`,
            type: 'EXERCISE',
            estMinutes: 45,
            isCompleted: false,
          },
        ],
      },
      {
        id: `${id}-mod-4`,
        title: `${cleanGoal} Concurrency & Error Resilience`,
        description: `Asynchronous execution, failure recovery patterns, and memory safety in ${cleanGoal}.`,
        orderIndex: 4,
        isUnlocked: false,
        isCompleted: false,
        items: [
          {
            id: `${id}-item-8`,
            title: `Async Workflows & Fault Tolerance`,
            type: 'VIDEO',
            estMinutes: 35,
            isCompleted: false,
          },
          {
            id: `${id}-item-9`,
            title: `Error Handling Verification Drills`,
            type: 'QUIZ',
            estMinutes: 15,
            isCompleted: false,
          },
        ],
      },
      {
        id: `${id}-mod-5`,
        title: `${cleanGoal} Performance & Production Systems`,
        description: `Benchmarking, zero-cost abstractions, scaling trade-offs, security, and monitoring for ${cleanGoal}.`,
        orderIndex: 5,
        isUnlocked: false,
        isCompleted: false,
        items: [
          {
            id: `${id}-item-10`,
            title: `Production Patterns, Error Handling & Optimization`,
            type: 'VIDEO',
            estMinutes: 40,
            isCompleted: false,
          },
          {
            id: `${id}-item-11`,
            title: `Performance Profiling & Testing`,
            type: 'EXERCISE',
            estMinutes: 30,
            isCompleted: false,
          },
        ],
      },
      {
        id: `${id}-mod-6`,
        title: `${cleanGoal} Capstone Project & Deployment`,
        description: `End-to-end capstone application integrating automated testing, CI/CD, and live deployment for ${cleanGoal}.`,
        orderIndex: 6,
        isUnlocked: false,
        isCompleted: false,
        items: [
          {
            id: `${id}-item-12`,
            title: `Capstone Architecture & Deployment Guide`,
            type: 'VIDEO',
            estMinutes: 45,
            isCompleted: false,
          },
          {
            id: `${id}-item-13`,
            title: `Final Capstone Assessment & Launch`,
            type: 'EXERCISE',
            estMinutes: 60,
            isCompleted: false,
          },
        ],
      },
    ]

    const newRoadmap: ApiRoadmap = {
      id,
      title: cleanGoal,
      domain,
      description: `Personalized AI curriculum dynamically synthesized for ${cleanGoal} (${level.toLowerCase()}, ${hours} hrs/week).`,
      totalHours,
      completedHours: 0,
      status: 'ACTIVE',
      modules,
    }

    this.saveCustomRoadmap(newRoadmap)
    return newRoadmap
  },
}
