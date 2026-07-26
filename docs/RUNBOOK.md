# Runbook

How to start, stop, reset, and debug Lumora. Written so someone who has never seen the project
can operate it.

---

## Daily development

```bash
# 1. Infrastructure
docker compose up -d

# 2. Everything else
pnpm dev
```

| Service | URL |
|---|---|
| Website | http://localhost:5173 *(Slice 2+)* |
| API | http://localhost:3001 *(Slice 3+)* |
| API docs | http://localhost:3001/api/docs *(Slice 3+)* |
| Storybook | http://localhost:6006 *(Slice 1+)* |
| Redis | localhost:6379 |

Stop: `Ctrl+C`, then `docker compose down`.

---

## Before every commit

```bash
pnpm check      # typecheck + lint + test
```

The pre-commit hook runs Prettier and ESLint on staged files automatically. The commit-msg hook
rejects non-Conventional-Commit messages.

---

## Resetting things

### Reset dependencies

```bash
rm -rf node_modules apps/*/node_modules packages/*/node_modules
pnpm install
```

### Reset Turborepo cache

```bash
rm -rf .turbo apps/*/.turbo packages/*/.turbo
```

### Reset Redis

```bash
docker compose down -v      # ⚠️ -v deletes the volume and all cached data
docker compose up -d
```

### Reset the database *(Slice 3+)*

```bash
pnpm db:migrate reset       # ⚠️ DESTROYS ALL LOCAL DATA
pnpm db:seed
```

⚠️ Never run `reset` against staging or production. Check `DATABASE_URL` first.

---

## Troubleshooting

### `pnpm: command not found`

`$HOME/.npm-global/bin` is not on your PATH. Add to `~/.zshrc`:

```bash
export PATH="$HOME/.npm-global/bin:$PATH"
```

Then `source ~/.zshrc`. Background: `docs/DEVIATIONS.md` D-002.

### The API refuses to start and names an environment variable

**Working as designed.** The config validates every variable at boot and refuses to start on a
missing one. Add it to `.env`. A backend that boots with a missing key and fails four hours
later in production is far worse.

### "Cannot connect to database"

1. ⚠️ **Check Supabase is not paused.** The free tier pauses after 7 days idle and produces a
   confusing connection error. Unpause it in the dashboard before debugging anything else.
2. Check `DATABASE_URL` (pooled, port 6543) and `DIRECT_URL` (direct, port 5432) are both set.
3. Migrations need `DIRECT_URL`; the app needs `DATABASE_URL`.

### "Cannot connect to Redis"

```bash
docker ps                    # is lumora-redis running and healthy?
docker compose up -d redis
docker compose logs redis
```

### Phantom TypeScript errors in `apps/api` or `apps/web`

`packages/types` or `packages/ui` needs building first.

```bash
pnpm build --filter @lumora/types
```

Turborepo normally handles this via `dependsOn: ["^build"]`. If you see it, the dependency graph
is likely misdeclared.

### Login works locally but fails in production *(Slice 15+)*

The production callback URL is missing from Supabase → Authentication → URL Configuration.

### AI returns "unavailable" *(Slice 4+)*

1. OpenRouter out of credit?
2. Budget guard tripped? Check `AI_MONTHLY_BUDGET_USD` and `GET /admin/ai/usage`.
3. Is `OPENROUTER_API_KEY` set and valid?

### YouTube search stops working *(Slice 6+)*

Daily quota exhausted — it is only ~100 searches/day on the free tier. Wait for the reset
(midnight Pacific, not UTC) and verify caching is working.

---

## The secret check

```bash
bash scripts/check-secrets.sh
```

Fails the build if a secret is exposed via a `VITE_` variable, if a real key is committed, or if
`.env` is tracked by git. Runs first in CI.

If it fails on a `VITE_` variable: **remove the `VITE_` prefix**. Anything with it is bundled
into the browser and readable by every visitor.

---

## Incident response *(expanded in Slice 15)*

1. **Assess** — is it down, degraded, or a data issue?
2. **Communicate** — status page / users, before investigating.
3. **Mitigate** — roll back first, diagnose second. `git revert` + redeploy.
4. **Diagnose** — Sentry, then logs by `requestId`.
5. **Fix forward** with a test that reproduces it.
6. **Write it up** — what happened, why, what prevents a recurrence.

⚠️ Roll back before you diagnose. Users do not care why it broke while it is broken.

---

## Backups *(Slice 15)*

Not yet configured. When they are:
**A backup nobody has restored is not a backup.** Restore into staging monthly and record the
result here with the date.

| Date | Restore tested | Result | By |
|---|---|---|---|
| — | — | — | — |
