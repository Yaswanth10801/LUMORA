# Slice 0 — Product Foundation

**Status:** ✅ COMPLETE (with one deferred acceptance test — see below)
**Branch/commit:** `main` · `714a952`
**Built:** 2026-07-26 · Claude Opus 4.8
**Plan reference:** `planner.md` Slice 0 (line 1126)

---

## What was built

The empty-but-perfectly-organised project: monorepo, rulebook, tooling, CI. No product code —
that is correct for this slice.

| Step | Deliverable | Where |
|---|---|---|
| 0.1 | Root workspace: pnpm 11.17.0 + Turborepo 2.6.3 | `package.json`, `pnpm-workspace.yaml`, `turbo.json` |
| 0.2 | Full folder skeleton per Part 4 | `apps/`, `packages/`, `docs/`, `supabase/` |
| 0.3 | Shared presets: strict tsconfig, ESLint (no-`any`), Prettier | `packages/config/` |
| 0.4 | Git hygiene: `.gitignore`, husky pre-commit (lint-staged) + commit-msg (commitlint) | `.husky/` |
| 0.5 | Local Redis via docker-compose, healthchecked | `docker-compose.yml` |
| 0.6 | CI: secret-check → typecheck → lint → test → build | `.github/workflows/ci.yml`, `scripts/check-secrets.sh` |
| 0.7 | Docs library, all with real content | `docs/*.md`, `README.md` |
| 0.8 | Product definition frozen from planner Part 1 | `docs/PRODUCT.md` |
| — | `.env.example` — the full variable contract from Part 3.4 | `.env.example` |

## How to use what exists now

```bash
pnpm install          # everything
pnpm check            # typecheck + lint + test — run before commits
docker compose up -d  # local redis
bash scripts/check-secrets.sh   # the CI secret gate, runnable locally
```

## Decisions made (full reasoning in docs/DEVIATIONS.md)

- **D-001** — TypeScript pinned 5.9.3, not 7.x. TS7 is a major rewrite; ecosystem not ready.
  Revisit Slice 15.
- **D-002** — pnpm installed to `~/.npm-global` because `corepack enable` needs sudo on macOS.
- Root `package.json` got `"type": "module"` (not in plan text, required for the ESM config
  files to load without warnings).
- `packages/config` lints itself with a minimal local config (`eslint.config.local.js`) — the
  full shared config requires typed linting against TS sources it doesn't have.

## Traps for the next agent

- ⚠️ eslint/tseslint config exports need an explicit `@type {import('eslint').Linter.Config[]}`
  annotation, or `tsc` fails with TS2742 (non-portable inferred type under pnpm). Already fixed
  in both config files — do not remove the annotations.
- ⚠️ `pnpm` lives at `~/.npm-global/bin` — new shells need that on PATH (it is in `~/.zshrc`).
- ⚠️ Docker Desktop must be running before `docker compose up`; the daemon does not autostart.

## Acceptance tests — 7 of 7 addressed, 1 deferred

| # | Test | Result |
|---|---|---|
| 1 | `pnpm install` in a fresh clone completes | ✅ |
| 2 | `pnpm check` passes | ✅ typecheck, lint, test all green |
| 3 | `docker compose up -d` → healthy redis | ✅ `Up (healthy)`, `PONG` |
| 4 | README is followable | ✅ written from the actual commands used |
| 5 | `git commit -m "stuff"` rejected | ✅ rejected live by commitlint |
| 6 | `git commit -m "chore: setup"` accepted | ✅ commit `714a952` |
| 7 | Push a branch → GitHub Actions green | ⏳ **DEFERRED** — no GitHub remote yet (owner has not created the repo, blocker B-001). CI yaml is written; the secret-gate script was verified locally in both pass and fail directions |

## Definition-of-Done gates

| Gate | Status |
|---|---|
| 1 Build | ✅ `pnpm build` clean (no buildable packages yet — expected) |
| 2 Types | ✅ 0 errors |
| 3 Lint | ✅ 0 errors, 0 warnings |
| 4 Tests | ✅ passing (placeholder in config pkg — no logic exists yet to test) |
| 5 Acceptance | ✅ 6/7 passed, 1 deferred (needs GitHub remote) |
| 6 Docs | ✅ this file |
| 7 Merged | ⚠️ committed to `main` directly — this IS the initial commit; branch-per-slice starts with Slice 1 |
