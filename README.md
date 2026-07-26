# Lumora

**An AI Learning Operating System.**

Goal → verified curriculum → personalised path → AI tutor → practice → revision → mastery.

Lumora turns "I want to become a backend engineer" into a real, structured course drawn from
human-verified curricula and filled with the best material on the internet — with an AI tutor
that has actually read the lesson you are watching and cites the exact minute.

---

## Documents

| File | What it is |
|---|---|
| **`planner.md`** | The complete plan. Specification, architecture, 17 slices, UI system. **The source of truth.** |
| **`AI_FOLLOWER.md`** | How an AI agent executes that plan. Read before contributing. |
| **`completion.md`** | The build log. What has actually been built, by whom, when. |
| `docs/` | Architecture, standards, runbook, per-slice notes |

---

## Setup — from zero to running

### 1. Prerequisites

| Tool | Version | Check with |
|---|---|---|
| Node.js | ≥ 20 (22 recommended) | `node -v` |
| pnpm | ≥ 9 | `pnpm -v` |
| Docker | any recent | `docker -v` |
| Git | any recent | `git --version` |

If `pnpm` is missing:

```bash
npm install -g pnpm
# or, if that hits a permissions error:
npm config set prefix "$HOME/.npm-global"
npm install -g pnpm
export PATH="$HOME/.npm-global/bin:$PATH"   # add this to ~/.zshrc
```

### 2. Install

```bash
pnpm install
```

### 3. Environment

```bash
cp .env.example .env
```

Then fill in `.env`. Every key, where to get it, and what it costs is listed in
**`planner.md` Part 3.3**. Roughly 45 minutes of account creation.

⚠️ **Never commit `.env`.** It is git-ignored, and CI fails if it is tracked.
⚠️ **Never put a secret in a `VITE_`-prefixed variable** — those are bundled into the browser
and readable by every visitor. CI blocks this too.

Minimum to start:
- **Slice 0:** nothing
- **Slice 3:** Supabase, Upstash
- **Slice 4:** OpenRouter, OpenAI
- **Slice 6:** Google Cloud (YouTube Data API v3)

### 4. Local infrastructure

```bash
docker compose up -d      # starts Redis
docker ps                 # confirm lumora-redis is healthy
```

### 5. Run

```bash
pnpm dev
```

---

## Commands

| Command | Does |
|---|---|
| `pnpm dev` | Start everything in watch mode |
| `pnpm build` | Build all packages |
| `pnpm check` | typecheck + lint + test — **run before every commit** |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest |
| `pnpm format` | Prettier, write |
| `pnpm db:migrate` | Apply database migrations *(Slice 3+)* |
| `pnpm db:seed` | Seed the database *(Slice 3+)* |
| `pnpm db:studio` | Open the database browser *(Slice 3+)* |
| `bash scripts/check-secrets.sh` | The secret-leak gate CI runs |

---

## Repository layout

```
apps/
  web/          React + TypeScript + Vite — the website
  api/          NestJS + Prisma — the backend
packages/
  ui/           The design system (Part 12 + Slice 1)
  types/        Shared types and Zod schemas
  sdk/          Typed API client
  config/       Shared tsconfig / eslint / prettier
docs/           Architecture, standards, runbook, slice notes
supabase/       Supabase config and migrations
scripts/        CI and maintenance scripts
```

Full detail: `planner.md` Part 4.

---

## Contributing

1. Read **`AI_FOLLOWER.md`** — it governs how work is done here.
2. Read **`completion.md`** — it tells you where the project actually is.
3. One slice at a time, in order. Branch per slice: `slice/03-backend-platform`.
4. Conventional Commits: `feat(api): add roadmap generation endpoint`.
5. All seven Definition-of-Done gates before a slice is complete (`planner.md` Part 0.3).
6. Write your session report to `completion.md` before you stop.

### Non-negotiables

- TypeScript strict, no `any`
- No secrets in code, ever
- Every endpoint validates input with Zod
- Every user-owned query filters by `userId` server-side
- No colour literals outside `packages/ui/src/tokens/palette.css`
- No AI model names in feature code — route by task
- Accessibility is not optional

---

## Status

See **`completion.md`**. Currently: Slice 0 — Product Foundation.
