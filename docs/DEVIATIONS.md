# Deviations from `planner.md`

Every departure from the plan is recorded here with its reason.
Per `AI_FOLLOWER.md` §7 — deviations are allowed; **silent** deviations are not.

⚠️ An empty file after several slices is a red flag, not a good sign. Real builds always
deviate somewhere.

---

## D-001 · TypeScript pinned to 5.9.3, not 7.x

**Date:** 2026-07-26 · **Slice:** 0 · **Agent:** Claude Opus 4.8
**Plan says:** Part 0.7 — "install the latest stable major version of each named package"

**What we did instead:** pinned TypeScript `5.9.3`. Version `7.0.2` was available.

**Why:** TypeScript 7 is a major-version rewrite (native port). At the time of install the
surrounding ecosystem — `typescript-eslint`, NestJS's decorator/metadata handling, and Prisma's
generated client — had not fully stabilised against it. Adopting it in Slice 0 would risk
subtle, hard-to-diagnose failures across every later slice, for no benefit at this stage.

**Cost of this choice:** none today. TS 5.9 has every feature this plan uses.

**Revisit:** Slice 15 (Production Platform), or sooner if a dependency requires it. The upgrade
is a single version bump plus a typecheck run.

---

## D-002 · pnpm installed to a user-level prefix

**Date:** 2026-07-26 · **Slice:** 0 · **Agent:** Claude Opus 4.8
**Plan says:** Part 3.1 — pnpm is the package manager (does not specify installation method)

**What we did instead:** `npm config set prefix ~/.npm-global` + `npm install -g pnpm`, rather
than `corepack enable`.

**Why:** `corepack enable` failed with `EACCES: permission denied, symlink ... /usr/local/bin/pnpm`
on this macOS machine. It requires sudo. A user-level prefix achieves the same result without
elevated permissions.

**Consequence:** developers must have `$HOME/.npm-global/bin` on their PATH. This is documented
in `README.md` and `docs/VERSIONS.md`. CI is unaffected — it uses `pnpm/action-setup`.

**Revisit:** never. This is a local environment detail, not an architectural choice.

---

## D-003 · No `@@index([email])` on `User`

**Date:** 2026-07-31 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Part 5.3 — the `User` model carries both `email String @unique` and `@@index([email])`.

**What we did instead:** kept `@unique`, dropped the explicit `@@index([email])`.

**Why:** `@unique` already creates a btree index on `email` — that is how Postgres enforces the
constraint. A second index on the same single column serves no query the first cannot, while being
written to on every insert and every email change.

**Consequence:** none for reads. `SELECT … WHERE email = $1` uses `User_email_key`, which the
generated migration creates. If a future query needs a *different* index shape on email
(case-insensitive, or a composite), that is a new index with a reason, not a restoration of this one.

**Revisit:** only if a query plan is ever observed doing a sequential scan on `email`.

---

## D-004 · Connection settings live in `prisma.config.ts`, not `schema.prisma`

**Date:** 2026-07-31 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Step 3.4 — `prisma/schema.prisma` and `pnpm prisma migrate dev`. Part 3.4 names
`DATABASE_URL` and `DIRECT_URL` as the two connections, which in every Prisma guide written before
v7 appear as `url` and `directUrl` inside the `datasource` block.

**What we did instead:** `schema.prisma`'s `datasource` block declares only `provider`. The URLs are
set in `apps/api/prisma.config.ts` (for the CLI) and passed to a `PrismaPg` driver adapter in
`PrismaService` (for the running application).

**Why:** Prisma 7 deprecated `url`/`directUrl`/`shadowDatabaseUrl` in the schema, stopped loading
`.env` on its own, and now requires a driver adapter for every database. This is not a preference —
it is the only shape that works on 7.x.

**Consequence:** three things a reader would not otherwise expect.
- The **pooled** `DATABASE_URL` is used by the application; the **direct** `DIRECT_URL` is used by
  the CLI, where it is passed as plain `url`. Prisma 7 has no separate `directUrl` field, so the
  distinction now lives in *which file reads which variable*. Getting it backwards runs migrations
  through pgbouncer, which fails confusingly or half-applies.
- `prisma generate` has to work before anyone has credentials, because `build` and `typecheck` both
  depend on its output. So `prisma.config.ts` falls back to a syntactically valid placeholder URL
  and warns. ⚠️ Not `env('DIRECT_URL')`, which throws the moment the file is read, and not an
  absent `datasource`, which makes `migrate diff` exit **0 with empty output** — a silent empty
  migration that reports success.
- The generated client is written to `apps/api/src/generated/prisma` (gitignored) rather than
  `node_modules`, because Prisma 7 requires an explicit `output`. `pnpm db:generate` recreates it;
  `build` and `typecheck` run it first so a fresh clone needs no extra step.

**Revisit:** no. Reverting means downgrading to Prisma 6, whose generator is already deprecated and
scheduled for removal.

---

## D-005 · `jose` pinned to 5.10.0, one major behind

**Date:** 2026-07-31 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Part 0.7 — install the latest stable major of every dependency. The latest `jose` is
6.2.5.

**What we did instead:** `apps/api` depends on `jose@5.10.0`, pinned exactly.

**Why:** `jose@6` ships as pure ESM — `"type": "module"` with no `require` condition in its exports
map. `apps/api` is CommonJS while the rest of the repo is ESM — Nest's DI reads constructor parameter
types from `emitDecoratorMetadata`, which TypeScript emits only for CJS output (`apps/api/tsconfig.json`
and `docs/VERSIONS.md` both explain it) — so `require('jose')` throws `ERR_REQUIRE_ESM` at boot. v5 is
published dual CJS/ESM and is otherwise the same library: same `jwtVerify` signature, same options,
same algorithm handling. v5 is still maintained and receives security fixes.

**Consequence:** none visible in the code. `SupabaseTokenService` uses only `jwtVerify` with pinned
`algorithms`, `issuer`, `audience` and `clockTolerance` — all identical across the two majors — and
the tests mint their tokens with `SignJWT`/`UnsecuredJWT`, also unchanged. The upgrade to v6 is a
version bump once `apps/api` can be ESM.

**Alternatives rejected:** a dynamic `import()` wrapper around v6 (adds an async boundary and a
module-level cache to every token verification, to gain nothing); `jsonwebtoken` (CJS, but callback
-based, weaker TypeScript types, and a history of algorithm-confusion CVEs that `jose` was written to
avoid); hand-rolled HMAC verification (never).

**Revisit:** when `apps/api` becomes ESM. That is blocked on TypeScript emitting decorator metadata
for ESM output, or on Nest no longer needing it — neither is scheduled.

---

*Add new entries above this line, newest first.*
