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

*Not yet installed.*

---

## Update log

| Date | Change | Reason |
|---|---|---|
| 2026-07-26 | Initial toolchain | Slice 0 |
