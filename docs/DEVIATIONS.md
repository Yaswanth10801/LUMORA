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

## D-006 · `@lumora/types` holds runtime code, and is built rather than consumed as source

**Date:** 2026-08-02 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Part 4.1 describes `packages/types` as the shared *types* package, and its own file
header promised "types only. No runtime logic, no dependencies." Step 3.6 then requires that the
schemas live there so "the frontend and backend validate identically".

**What we did instead:** the package now contains runtime values and depends on `zod`, and it ships
a real dual build — `dist/esm` and `dist/cjs`, with an `exports` map — instead of pointing at raw
`./src/*.ts`.

**Why:** the two halves of the plan cannot both be honoured. A Zod schema *is* runtime code, so
"one schema, both sides" and "types only" are mutually exclusive, and the plan asks for the first
one explicitly. The "types only" promise was also already untrue before this step — `isApiFailure()`,
`ONBOARDING_STEP_COUNT` and `SUGGESTED_GOALS` are all runtime values that existed before Slice 3.

The build is the other half. `apps/api` is CommonJS (see D-005: Nest's DI needs
`emitDecoratorMetadata`, which TypeScript emits only for CJS) with `moduleResolution: Node16`,
which enforces a dependency's declared module type strictly — so importing a `"type": "module"`
package that resolves to raw `.ts` failed with TS1541, and its own extensionless relative imports
failed with TS2835. Not `import type` either: the resolution failure happens before the import kind
matters. `apps/web` needs ESM, `apps/api` needs CJS, so one output format could not serve both.

**Consequence:**
- Relative imports inside `packages/types/src` **must** carry a `.js` extension. `tsconfig.json`
  uses `moduleResolution: NodeNext`, so a missing one is a compile error here rather than an
  `ERR_MODULE_NOT_FOUND` in production.
- The package must be **built before it can be imported**. `turbo.json` makes every task — `dev`
  included — depend on `^build`.
- Anything exported from here can reach the browser bundle. It is no longer free to add a
  dependency to this package.

**Alternatives rejected:** duplicating the schemas in `apps/api` (this is the exact thing Step 3.6
exists to prevent, and the previous transcription-plus-drift-detection arrangement had already
produced one real bug); making `apps/api` ESM (blocked on decorator metadata — D-005); a bundler
(`tsup`/`unbuild`) for the dual build (two `tsc` invocations and a nine-line marker script do the
same job with no new dependency).

**Revisit:** when `apps/api` can be ESM, the CJS half of the build can be deleted. Same trigger as
D-005.

---

## D-007 · The validation field map is published as `fields`, not `details`

**Date:** 2026-08-02 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Step 3.6 — "a validation failure returns `400` with a **`details`** object mapping
field → message". `docs/API.md` said the same, and used the code `VALIDATION_ERROR`.

**What we did instead:** the map is published as `error.fields`, and the code is `VALIDATION_FAILED`.
`error.details` still exists and still carries anything else a thrower attaches; it is simply not
where the field map goes.

**Why:** the plan contradicts itself across two parts, and only one of the two readings works.
`packages/sdk/src/client.ts` (Step 2.5, already built and shipped) reads `payload.error.fields` and
nothing else to populate `ApiError.fields` — the value a form uses to put a message under the right
input — and `ApiFailure` in `packages/types/src/api.ts` declares `fields?: Record<string, string>`.
Publishing the map under `details` would have satisfied the sentence in Step 3.6 while leaving every
form in the product blank: the request 400s correctly, the log looks right, and the user is told
that "some of the details you entered need fixing" without ever being told which. Same class of
silent mismatch as the `UNAUTHENTICATED` bug in Step 3.5, and invisible in exactly the same way.

`VALIDATION_ERROR` was a straightforward error in `docs/API.md`: it is not a member of the
`ApiErrorCode` union that both the SDK and the browser switch on. Corrected there rather than added
to the union — one more code no one handles is not a fix.

**Consequence:** none for the plan's intent, which is field-level messages a form can display. The
key name changes and the doc now matches the code that has to read it. `docs/API.md` §"Error
envelope" documents both keys and the difference between them.

**Alternatives rejected:** emitting the map under *both* keys (two sources of truth for one fact,
and the next reader has to discover which one is authoritative); changing the SDK to read `details`
(it would mean rewriting shipped, tested client code to match a doc sentence rather than the type
declaration next to it, and `details` is `unknown` — a form would have to validate its shape at
every call site).

**Revisit:** no. If anything, Step 3.7's `AppError` hierarchy should make `fields` a typed
constructor argument so the key cannot be typed by hand at all.

---

## D-008 · `AppError.code` is the `ApiErrorCode` union, not `string`

**Date:** 2026-08-05 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Step 3.7 — `readonly code: string, // 'ROADMAP_NOT_FOUND'`.

**What we did instead:** `code: ApiErrorCode`, imported from `@lumora/types`. `'ROADMAP_NOT_FOUND'`
is not a legal value and will not compile. A tenth member, `AI_BUDGET_EXCEEDED`, was added to that
union so the planner's own `AiBudgetExceededError` had a code to carry. A `UnauthenticatedError`
subclass was added, which the planner's list omits.

**Why:** the plan asks for two things that turn out to be the same thing, and typing `code` as
`string` breaks the second. Part 4.2 defines `ApiErrorCode` as the stable set the browser switches
on; Step 3.7 then invents a free-form code space next to it. Free-form loses, twice over, and both
losses had already happened in this repo before this step:

- Step 3.5 shipped a filter that derived the code from the HTTP status phrase, producing
  `UNAUTHORIZED` for a `401`. `packages/sdk/src/client.ts` refreshes an expired session only when
  it reads `UNAUTHENTICATED`, so the refresh never fired. Found by reading the SDK; nothing failed.
- Step 3.6 shipped a hand-typed code inside an exception body, where a typo would have been a
  runtime mystery rather than a compile error.

Both are the same bug with different spellings, and typing the field is what removes the class of
them rather than the two instances. `AI_BUDGET_EXCEEDED` is not `RATE_LIMITED` for the reason in
`docs/API.md`: same status, opposite advice.

**Consequence:** a new error code is now a two-file change — the union, then a message in
`packages/sdk/src/error.ts`, whose `Record<ApiErrorCode, string>` fails to compile until it has
one. That is friction on purpose. A code the browser does not handle is not a feature.

The filter changed with it: it no longer lets an exception name its own code in a response body,
and it maps unmapped statuses into the union (`413`/`415`/`422`/`499` → `VALIDATION_FAILED`, every
`5xx` → `SERVER_ERROR`) rather than emitting a status phrase.

**Revisit:** no.

---

## D-009 · 5xx are reported through an `ErrorReporter` port; Sentry is not installed

**Date:** 2026-08-05 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Step 3.7 — the global filter "reports 5xx to Sentry".

**What we did instead:** `apps/api/src/common/errors/error-reporter.ts` declares a two-member
interface, and `HttpExceptionFilter` takes one optionally. No `@sentry/node` dependency, no DSN, no
`Sentry.init`. Today nothing is passed, so 5xx go to the log alone.

**Why:** B-001 — the owner has not created the Supabase project, and there is likewise no Sentry
account or DSN. Installing the SDK now would mean shipping an integration that has never once been
observed to deliver an event, wired into the one code path that must not fail. Sentry's Nest
integration also installs global handlers and patches the HTTP layer, which is a large change to
make blind.

**Consequence:** the filter is unit-testable against a `vi.fn()` rather than against a network, and
turning Sentry on later is one adapter class plus one constructor argument in `platform-globals.ts`
— no change to the filter. Until then, the only record of a 5xx is the structured log line, which
carries the same request id.

⚠️ There is deliberately **no no-op default implementation**. A no-op object would make "reporting
is not configured" and "reporting is configured and silently dropping everything" the same
observable state. `undefined` is checked at one site and cannot be mistaken for a working reporter.

**Revisit:** Slice 15, Step 15.4 (Monitoring and alerting), or whenever the owner supplies a DSN.

---

## D-011 · Rate limiting uses fixed windows, not sliding windows

**Date:** 2026-08-06 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Step 3.9 — "Redis-backed sliding window."

**What we did instead:** fixed windows via `RedisClient.increment()` — a single atomic
`INCR + EXPIRE NX` transaction that sets the window on the first request and counts against it.

**Why:** `RedisClient` was designed and documented in Step 3.8 with the comment "The primitive
Step 3.9's fixed windows are built from." A true sliding window requires sorted-set operations
(`ZADD`, `ZREMRANGEBYSCORE`, `ZCARD`) which are not in the port. Adding them would widen
`RedisClient` to serve a single caller (this step), increase the test surface, and add complexity
to `RedisService` — for a difference that is imperceptible at these limits.

**Practical consequence:** at a window boundary, a fixed window allows a worst-case burst of 2×
the configured limit — a caller who exhausted the previous window then makes `limit` more requests
in the first instant of the new one. At 30 req/min (anonymous) that is 60 requests in a sub-second
burst, not sustained throughput. For the tiers defined (30–120 per minute, 5 per 15 minutes), this
is acceptable. The auth-endpoint tier (5 per 15 min) is the most security-sensitive; even a 2×
burst of 10 in 15 minutes is well within brute-force protection norms.

**Revisit:** if Slice 4+ introduces a metered AI tier where burst matters, extend `RedisClient`
with sorted-set primitives and migrate just that tier to a sliding window.

---

## D-010 · Email colours live in `apps/api/src/infra/email/templates/palette.ts`, not `palette.css`

**Date:** 2026-08-06 · **Slice:** 3 · **Agent:** Claude Opus 5
**Plan says:** Part 12.3 Rule A — colour literals live only in `packages/ui/src/tokens/palette.css`.
`check-tokens.mjs` explicitly lists `apps/api/src` in its scan scope on the stated assumption that
"emails and PDFs will carry brand colours eventually, and they must come from tokens too."

**What we did instead:** the five email palette colours live in
`apps/api/src/infra/email/templates/palette.ts`. The `ALLOWED_FILES` set in `check-tokens.mjs` was
extended to include that file, so the build still fails the moment a colour appears anywhere else in
the API package.

**Why:** `var(--text-primary)` does not survive an email client. Outlook renders through Microsoft
Word, which does not implement CSS custom properties at all. Gmail strips `<style>` blocks in several
contexts, so a `var()` reference silently degrades to no colour — not a fallback value. Email HTML
requires every colour to be a literal value inlined on every element. The rule's intent (one file,
changed once) is preserved in the form the medium actually supports.

**Consequence:** a palette swap is two files instead of one — `palette.css` and
`apps/api/src/infra/email/templates/palette.ts`. The comment in the second file names both and
explains the relationship. Keeping them in sync is manual; nothing enforces it, because there is no
build step that can (the app values are CSS custom properties resolved in a browser; the email values
are strings already serialised into an HTML document that was sent).

**Revisit:** no. The constraint is the email client ecosystem, not a tooling choice.

---

*Add new entries above this line, newest first.*
