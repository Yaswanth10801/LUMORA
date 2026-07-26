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

*Add new entries above this line, newest first.*
