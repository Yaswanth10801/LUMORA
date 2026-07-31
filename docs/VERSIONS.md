# Installed Versions

Per `planner.md` Part 0.7: install the latest stable major, **pin the exact version**, record it
here with the date.

⚠️ Runtime dependencies are pinned exactly (no `^`, no `~`) so every machine and every deploy
resolves identically.

---

## Runtime

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22.21.0 | LTS. Minimum supported: 20 |
| pnpm | 11.17.0 | Installed to `~/.npm-global` (see below) |
| Docker | 29.6.1 | Local Redis only |
| Git | 2.50.1 | |

### ⚠️ pnpm installation note (macOS)

`corepack enable` failed with `EACCES` because it symlinks into `/usr/local/bin`, which needs
sudo. Installed to a user-level prefix instead, which avoids that:

```bash
npm config set prefix "$HOME/.npm-global"
npm install -g pnpm
export PATH="$HOME/.npm-global/bin:$PATH"   # added to ~/.zshrc
```

If `pnpm: command not found` in a new shell, that PATH line is missing from your shell profile.

---

## Slice 0 — root toolchain

*Installed 2026-07-26*

| Package | Version |
|---|---|
| `@commitlint/cli` | 20.1.0 |
| `@commitlint/config-conventional` | 20.0.0 |
| `husky` | 9.1.7 |
| `lint-staged` | 16.2.7 |
| `prettier` | 3.6.2 |
| `turbo` | 2.6.3 |
| `typescript` | 5.9.3 |

### `packages/config`

| Package | Version |
|---|---|
| `@eslint/js` | 9.39.1 |
| `eslint` | 9.39.1 |
| `eslint-plugin-import` | 2.32.0 |
| `globals` | 16.5.0 |
| `typescript-eslint` | 8.47.0 |

**Newer versions available at install time, deliberately not taken:**
`@commitlint/cli` 21.2.1, `lint-staged` 17.2.0, `prettier` 3.9.6, `turbo` 2.10.7,
`typescript` 7.0.2.

⚠️ **TypeScript 7 was skipped deliberately.** It is a major-version rewrite; the ecosystem
(typescript-eslint, NestJS decorators, Prisma) has not fully caught up. Revisit at Slice 15.
Logged in `DEVIATIONS.md`.

---

## Slice 1 — design system

*Not yet installed.*

## Slice 2 — frontend

*Not yet installed.*

## Slice 3 — backend

*Installed 2026-07-30 (Steps 3.2–3.3) and 2026-07-31 (Steps 3.4–3.5). All in `apps/api`.*

### Runtime

| Package | Version | Notes |
|---|---|---|
| `@nestjs/common` | 11.1.28 | |
| `@nestjs/core` | 11.1.28 | |
| `@nestjs/platform-express` | 11.1.28 | Express 5 |
| `@nestjs/swagger` | 11.4.6 | Docs at `/api/docs`, disabled in production |
| `@prisma/client` | 7.9.1 | |
| `@prisma/adapter-pg` | 7.9.1 | ⚠️ Required — Prisma 7 has no built-in Rust engine |
| `compression` | 1.8.1 | |
| `dotenv` | 17.4.2 | |
| `helmet` | 8.3.0 | |
| `jose` | 5.10.0 | ⚠️ **Not** the latest major — see `DEVIATIONS.md` **D-005** |
| `reflect-metadata` | 0.2.2 | Nest DI reads constructor types from it at runtime |
| `rxjs` | 7.8.2 | |
| `zod` | 4.4.3 | Same version as `packages/types`, deliberately |

### Development

| Package | Version | Notes |
|---|---|---|
| `@nestjs/cli` | 11.0.24 | Owns `build` and `dev` |
| `@nestjs/schematics` | 11.1.0 | |
| `@nestjs/testing` | 11.1.28 | |
| `@swc/core` | 1.15.47 | ⚠️ Vitest transforms with this, not esbuild — see below |
| `prisma` | 7.9.1 | CLI |
| `tsx` | 4.23.1 | Runs `prisma/seed.ts` |
| `unplugin-swc` | 1.5.9 | |
| `vitest` | 3.2.4 | |
| `@types/compression` | 1.8.1 · `@types/express` 5.0.6 · `@types/node` 22.20.1 | |

⚠️ **`@swc/core` is load-bearing, not a preference.** Vitest transforms with esbuild by default,
which does not implement `emitDecoratorMetadata`. Without it Nest's DI sees no constructor parameter
types and every injected dependency silently resolves to `undefined`. `vitest.config.ts` explains it.

⚠️ **`apps/api` is CommonJS** while the rest of the repo is ESM, for the same reason — decorator
metadata is emitted for CJS. `apps/api/tsconfig.json` explains it.

⚠️ **Prisma 7, not 6.** The `prisma-client-js` generator is deprecated and scheduled for removal, so
new work starts on the `prisma-client` generator. The cost is three real changes, all recorded in
`DEVIATIONS.md` **D-004**: a driver adapter is mandatory, connection URLs move to `prisma.config.ts`,
and the generated client is written into `src/generated/prisma` (gitignored) instead of
`node_modules`. Run `pnpm db:generate` after a fresh clone — or just `pnpm build`, which does it.

---

## Update log

| Date | Change | Reason |
|---|---|---|
| 2026-07-31 | `jose` 5.10.0 — pinned one major behind, D-005 | Slice 3 Step 3.5 |
| 2026-07-31 | `prisma`, `@prisma/client`, `@prisma/adapter-pg` 7.9.1; `tsx` 4.23.1 | Slice 3 Step 3.4 |
| 2026-07-30 | NestJS 11 + Express 5 + helmet/compression/zod/dotenv, swc + Vitest | Slice 3 Steps 3.2–3.3 |
| 2026-07-26 | Initial toolchain | Slice 0 |
