# Lumora — Architecture

**Source of truth:** `planner.md` Part 3.2 and Part 4. This file is the working summary.

---

## The shape of the system

```
                    ┌──────────────────────────┐
                    │        BROWSER           │
                    │   React + Vite (Vercel)  │
                    └───────────┬──────────────┘
                                │ HTTPS + JWT
                                │ (all business data)
                    ┌───────────▼──────────────┐
                    │      NESTJS API          │
                    │  ┌────────────────────┐  │
                    │  │ Auth Guard         │  │  ← verifies the JWT
                    │  │ Validation (Zod)   │  │  ← rejects bad input
                    │  │ Rate Limiter       │  │  ← stops abuse
                    │  └────────────────────┘  │
                    │  Feature Modules:        │
                    │  curriculum · content ·  │
                    │  knowledge · tutor ·     │
                    │  workspace · analytics   │
                    └──┬─────────┬─────────┬───┘
                       │         │         │
        ┌──────────────▼──┐  ┌───▼─────┐  ┌▼──────────────┐
        │   SUPABASE      │  │  REDIS  │  │  OPENROUTER   │
        │  ┌───────────┐  │  │ cache   │  │  Claude       │
        │  │PostgreSQL │  │  │ queue   │  │  Sonnet/Haiku │
        │  │ +pgvector │  │  │ limits  │  │  /Opus        │
        │  └───────────┘  │  └────┬────┘  └───────────────┘
        │  Auth  Storage  │       │
        └─────────────────┘  ┌────▼─────────┐
                             │   WORKERS    │
                             │ transcripts  │
                             │ embeddings   │
                             │ reports      │
                             └──────────────┘
```

---

## Why this shape

### Supabase and NestJS together, in layers

Supabase handles the **boring, security-critical, solved problems**: login, password reset,
Google sign-in, the database server, file storage. Writing these ourselves would take weeks and
any mistake is a security breach.

NestJS handles **everything that makes Lumora special**: the curriculum engine, the AI tutor,
RAG, analytics. This is our product. It must be our code.

The browser **never** talks to the database directly. It only talks to NestJS. Our business
rules therefore cannot be bypassed by a clever user.

**Migration path:** if we outgrow Supabase, we swap it for self-hosted PostgreSQL and our own
auth module. Because all data access goes through Prisma and all auth goes through one
`AuthModule`, that swap touches roughly 3 files, not 300.

### The one exception to "browser never touches Supabase"

Two cases, both deliberate:

1. **Auth** — the Supabase client handles login/logout and holds the session.
2. **File upload** — the browser uploads directly to Supabase Storage using a short-lived signed
   URL that our API issues. Files never pass through our server.

---

## Layer responsibilities

| Layer | Owns | Never does |
|---|---|---|
| **`apps/web`** | Rendering, interaction, client state, optimistic updates | Business rules, authorisation decisions, direct DB access |
| **`packages/sdk`** | Talking to the API: auth headers, retries, token refresh, typed responses | Business logic |
| **`packages/ui`** | Visual language, components, tokens | Anything app-specific or data-fetching |
| **`packages/types`** | Shared types + Zod schemas used by *both* sides | Runtime behaviour |
| **`apps/api`** | All business rules, authorisation, validation, AI orchestration | Rendering |
| **`apps/api/src/infra`** | Adapters to the outside world (DB, Redis, storage, email, queue) | Business rules |
| **`apps/api/src/workers`** | Slow background jobs | Serving HTTP requests |

⚠️ **Validation lives in `packages/types`** so the frontend and backend validate identically.
The frontend's copy is a convenience for good UX; the backend's is the actual gate.

---

## Request lifecycle

```
Browser
  → packages/sdk        attaches JWT, sets timeout
  → Helmet / CORS       security headers, origin allowlist
  → RateLimitGuard      Redis sliding window
  → SupabaseAuthGuard   verifies JWT, loads User, attaches to request
  → ZodValidationPipe   rejects malformed input before it reaches code
  → Controller          thin — no logic
  → Service             the actual business rules
  → Prisma              always filtered by userId
  → LoggingInterceptor  requestId, userId, duration
  → Response            { data } or { error }
```

Errors are caught by one global `HttpExceptionFilter` which logs the full detail server-side and
returns only the safe shape to the browser. A stack trace, SQL error, or file path must never
reach the client.

---

## Key architectural rules

| # | Rule | Why |
|---|---|---|
| 1 | The browser is never trusted | Any ID it sends is a request, not a fact |
| 2 | Every user-owned query filters by `userId` **server-side** | The one rule whose violation is a data breach |
| 3 | Every endpoint validates with Zod before touching the DB | Malformed input is the cheapest attack |
| 4 | Every list endpoint is paginated (20 default, 100 max) | One unbounded query takes the site down |
| 5 | No AI model name in feature code — route by task | Lets us switch models without touching features |
| 6 | Every database change is a migration file | Hand-edited databases drift and cannot be reproduced |
| 7 | Slow work goes on a queue, in a separate process | A 3-hour transcript must not block a request |
| 8 | Auth is global with `@Public()` opt-out, not the reverse | Forgetting to protect an endpoint becomes impossible |

---

## Where the AI sits

AI is **not** sprinkled through the codebase. It is one module (`src/modules/ai`) that everything
else calls:

```
Feature (tutor, curriculum, content)
        │  "do task 'tutor.explain' with these variables"
        ▼
   Model Router      picks a model by task
   Prompt Manager    versioned, variable-validated prompts
   Context Builder   assembles + budgets tokens
   Tool Registry     what the AI is allowed to do
   Cost Guard        refuses if over budget
        ▼
   OpenRouter → Claude / others
        │
   AiUsageLog        every call priced, logged, and kept as
                     training data for planner.md Part 13
```

⚠️ Feature code never names a model, never writes a raw prompt inline, and never calls
OpenRouter directly.

---

## Further reading

| Topic | Where |
|---|---|
| Full technology list and rationale | `planner.md` Part 3 |
| Folder structure and naming | `planner.md` Part 4 |
| Complete database design | `planner.md` Part 5 |
| Visual system | `planner.md` Part 12 |
| Fine-tuning plan | `planner.md` Part 13 |
| Coding standards | `docs/CODING_STANDARDS.md` |
| Operations | `docs/RUNBOOK.md` |
