






# AI_FOLLOWER.md — OPERATING INSTRUCTIONS

**For:** Claude · Gemini · Antigravity · any AI agent building Lumora
**Governs:** `planner.md` (the plan) → `completion.md` (the log)
**Version:** 1.0 · 2026-07-25

---

## ⚡ READ THIS FIRST — THE 30-SECOND VERSION

You are building **Lumora**, an AI Learning Operating System. The complete specification is in
**`planner.md`** (4,858 lines). You do not need to read all of it now.

**Every session, without exception:**

```
1. READ  completion.md        ← where the project actually is
2. READ  the relevant part of planner.md   ← what to build (§6 routes you)
3. CLAIM the slice in completion.md        ← so no one duplicates your work
4. BUILD it, following the plan exactly
5. VERIFY every acceptance test yourself
6. WRITE your session report to completion.md
```

**The three rules that override everything else:**

1. **`planner.md` is the source of truth.** You execute it. You do not redesign it.
2. **`completion.md` is the memory.** If it is not written there, it did not happen.
3. **One slice at a time, in order.** Never start slice N+1 before slice N passes all seven
   Definition-of-Done gates.

⚠️ **Running low on context?** At ~20% remaining, **stop building and write the handoff** — see
**§2.4**. The owner may continue with a different model (Claude ↔ Gemini), and that model
inherits nothing but `completion.md`.

🧑 **If you are the project owner reading this:** this file is the instruction manual you hand to
the AI. You do not need to act on it. Section 9 tells you how to read `completion.md`, and
Section 10 lists the moments the AI will stop and ask you something.

---

## 1. WHAT THESE THREE FILES ARE

| File                         | Role                                                                                  | Who writes it                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **`planner.md`**     | The plan. Specification, architecture, all 17 slices, UI system, fine-tuning reminder | **Nobody edits it during the build.** Changes require owner approval (§7.3) |
| **`AI_FOLLOWER.md`** | This file. How to execute the plan                                                    | Nobody. It is fixed                                                                |
| **`completion.md`**  | The log. What has actually been built, by whom, when, and what broke                  | **Every AI, every session, without exception**                               |

⚠️ **The most common way this project fails is an AI that builds well but logs nothing.** The next
session — possibly a different model, possibly weeks later — then has no idea what exists, rebuilds
things, contradicts earlier decisions, and the codebase drifts from the plan. `completion.md` is
not paperwork. It is the only continuity this project has.

---

## 2. THE SESSION PROTOCOL

### 2.1 Session start — do these four things before writing any code

**Step 1 — Read `completion.md` in full.**
It tells you: the current slice, what is done, what is claimed by another agent, open blockers,
and any decisions the owner still owes you. ⚠️ Never assume you know the state from the code
alone — the code cannot tell you *why* something was done or what was deliberately deferred.

**Step 2 — Read the right part of `planner.md`.**
Use the routing table in §6. Do not read all 4,858 lines every session; do read every line of the
sections that apply to your task.

**Step 3 — Verify the state is real.**
Run these three commands. They take under a minute and they catch a lie in the log immediately:

```bash
pnpm typecheck && pnpm lint && pnpm test
git log --oneline -15
git status
```

If `completion.md` claims Slice 3 is done but the build fails, **the log is wrong**. Correct it
first (§9.5), then continue. Never build on top of a broken foundation.

**Step 4 — Claim your work.**
Add a `CLAIMED` entry in `completion.md` (format in §9.3) and commit it before you start. This is
what prevents two agents doing the same slice twice.

### 2.2 During the session

| Rule                                                   | Detail                                                            |
| ------------------------------------------------------ | ----------------------------------------------------------------- |
| Follow the slice's steps**in the written order** | The order encodes dependencies                                    |
| Build**only** what the current slice lists       | Anything else is scope creep, even if it seems obviously needed   |
| Commit**frequently**, with Conventional Commits  | `feat(api): add roadmap generation endpoint`                    |
| Log a blocker**the moment** you hit it           | Not at the end. A blocker written down late has already cost time |
| If the plan is ambiguous                               | Re-read the surrounding section, then §7.2                       |
| If the plan is wrong                                   | §7.3. Do not silently "fix" it                                   |

### 2.3 Session end — mandatory, even if you finished nothing

⚠️ **Never end a session without writing to `completion.md`.** A crashed or interrupted session
with no log entry is worse than no session, because the next agent inherits an unknown state.

Write your session report (§9.4), then commit:

```bash
git add completion.md
git commit -m "docs(log): session report — <what you did>"
```

If you ran out of time mid-slice, say so explicitly and precisely: which step you reached, what
works, what does not, and what the next agent should do first.

### 2.4 ⚠️ RUNNING OUT OF CONTEXT / TOKENS — THE HANDOFF PROTOCOL

🧑 **In plain English:** An AI has a limited working memory per session. When it fills up, the
session ends — sometimes mid-task. The owner may then continue with a **different model**
(Claude → Gemini, or the reverse). That next model starts with **zero memory of what just
happened**. The only thing it inherits is `completion.md`.

**This is the single highest-risk moment in the whole project.** A bad handoff means the next
model re-does finished work, contradicts decisions, or half-finishes a file and leaves the repo
broken.

#### The 20% rule

⚠️ **When you estimate you have ~20% of your context left, STOP BUILDING and write the handoff.**

Do not try to squeeze in one more file. A complete handoff written with room to spare is worth
far more than one extra half-built component. Signs you are approaching the limit:

- You have been working for many tool calls and the conversation is long
- You are being asked to summarise or losing track of earlier details
- You have completed a natural unit of work (a step, a file, a component)

#### Before you stop — leave the repo in a SAFE state

In priority order:

| # | Action                                          | Why                                                                         |
| - | ----------------------------------------------- | --------------------------------------------------------------------------- |
| 1 | **Finish the file you are editing**       | ⚠️ A half-written file that does not parse blocks the next agent entirely |
| 2 | **Run `pnpm typecheck && pnpm lint`**   | The next agent must know if it inherits a clean or broken tree              |
| 3 | **Commit everything**, even if incomplete | `wip(slice-03): auth guard — incomplete, see completion.md`              |
| 4 | **Write the handoff entry** (below)       | The actual memory transfer                                                  |
| 5 | **Commit `completion.md` separately**   | So the log commit is easy to find                                           |

⚠️ **Never leave uncommitted work.** The next session may be a different tool on a different day.
Uncommitted changes are invisible to it and will be lost or conflict.

#### The handoff entry — write this in `completion.md`

```markdown
### 🔄 HANDOFF — 2026-07-26 · Claude → next agent

**Reason:** context limit reached
**Slice:** 3 — Backend Platform · **Step reached:** 3.8 of 3.13
**Repo state:** ✅ clean — typecheck passes, lint passes, all work committed
**Branch:** `slice/03-backend-platform` · **Last commit:** `f7e8d9a`

**EXACTLY WHERE I STOPPED**
I finished Step 3.8 (infra adapters) completely. `src/infra/` has prisma, redis, storage,
queue, email, supabase — all wired into AppModule and unit-tested.
I had NOT started Step 3.9 (rate limiting). No files exist for it yet.

**THE NEXT AGENT SHOULD DO THIS FIRST**
1. `pnpm install && pnpm typecheck && pnpm test` — confirm you inherit a clean tree
2. Read `planner.md` line 1665, Slice 3, Step 3.9 (rate limiting)
3. Create `apps/api/src/common/guards/rate-limit.guard.ts` following the tier table
4. Then Steps 3.10 → 3.13
5. Re-run ALL 15 acceptance tests before marking Slice 3 done — I ran 8, they passed,
   but 7 depend on steps not yet built

**THINGS YOU CANNOT LEARN FROM THE CODE**
- I used `@nestjs/throttler` with a Redis store instead of hand-rolling the sliding window.
  Same behaviour, less code. Logged in DEVIATIONS.md. Keep this choice.
- The Supabase free tier pauses after 7 days idle — if you get "cannot connect", unpause it
  in the dashboard before debugging anything else. This cost me 20 minutes.
- `packages/types` must build before `apps/api` typechecks. Turborepo handles it, but if you
  see phantom type errors, run `pnpm build --filter @lumora/types` first.

**TRAPS I ALMOST FELL INTO**
- The auth guard is global with `@Public()` opt-out, NOT the reverse. Do not "fix" this —
  planner.md Step 3.5 requires it deliberately.

**OPEN QUESTIONS FOR THE OWNER:** none
```

#### The five fields that actually matter

Everything else is optional; these five are what make a handoff work:

1. **Exactly where you stopped** — down to the step and the file. Not "working on the backend."
2. **Is the repo clean or broken** — the next agent needs to know before it touches anything.
3. **The first 3–5 concrete actions** — so the next agent starts building in minutes, not after
   an hour of re-reading.
4. **What cannot be learned from the code** — decisions, reasons, dead ends you already explored.
   ⚠️ This is the part that is genuinely lost forever if you do not write it.
5. **Traps** — things that look wrong but are deliberate, so the next agent does not "fix" them.

#### Picking up someone else's handoff

If the newest entry in `completion.md` is a 🔄 HANDOFF:

1. Read it in full before anything else.
2. Verify the claimed repo state yourself — `pnpm typecheck && pnpm lint && pnpm test`. ⚠️ If it
   does not match what the handoff claims, log a **CORRECTION** (§9.5) and fix the tree first.
3. Read the plan sections it points to.
4. Log a short **RESUMED** entry so the timeline is unbroken:

```markdown
### ▶️ RESUMED — 2026-07-27 · Gemini

Picked up Claude's handoff from 2026-07-26. Verified: typecheck ✅, lint ✅, tests ✅ 84 passing.
Repo state matches the handoff. Starting at Slice 3, Step 3.9 as directed.
```

5. Then continue. **Do not re-do completed work**, and do not re-litigate the previous agent's
   logged decisions — if you disagree, use §7.3.

⚠️ **Model-switch note:** when handing from Claude to Gemini or back, be *more* explicit than
feels necessary. Different models make different default assumptions about file structure,
naming, and library choice. Anything you left implicit will likely be resolved differently.

---

## 3. THE TWELVE PRIME DIRECTIVES

These come from `planner.md` Part 0. They are repeated here because they are the ones most
often broken.

| #  | Directive                                                          | Why it matters                                                                |
| -- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| 1  | **One slice at a time, in numeric order**                    | Each slice depends on the last. Skipping produces a house with no foundation  |
| 2  | **All 7 Definition-of-Done gates before moving on**          | See §5. "Mostly done" compounds into unshippable                             |
| 3  | **Never invent a technology**                                | If it is not in`planner.md` Part 3, you may not use it. Ask instead         |
| 4  | **TypeScript strict, no `any`**                            | Use`unknown` and narrow it                                                  |
| 5  | **No secrets in code, ever**                                 | ⚠️ Especially never a`VITE_`-prefixed secret — that ships to the browser |
| 6  | **Every endpoint validates input with Zod**                  | Before it touches the database                                                |
| 7  | **Every user-owned query filters by `userId` server-side** | Never trust an ID from the browser                                            |
| 8  | **No colour literals outside `palette.css`**               | ⚠️ Breaks the pending Gemini palette swap. Part 12.3                        |
| 9  | **No model names in feature code**                           | Route by task name through the Model Router. Part 4.1                         |
| 10 | **Log full AI input + output + outcome**                     | The fine-tuning data in Part 13 cannot be retrofitted                         |
| 11 | **Every migration is a file**                                | Never edit the database by hand                                               |
| 12 | **Accessibility is not optional**                            | Keyboard-reachable, named, contrast-checked                                   |

---

## 4. WHICH AI DOES WHAT

🧑 **In plain English:** More than one AI may work on this. They are not interchangeable for every
task, and they must not work on the same thing at the same time. This section assigns roles.

### 4.1 Role assignment

| Task                                            | Best suited                                              | Why                                                                |
| ----------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------ |
| **Executing slices (writing the code)**   | Claude or Antigravity                                    | Long multi-file work, strict adherence to a spec                   |
| **Generating the colour palette**         | **Gemini**                                         | The owner's explicit choice. Spec in`planner.md` §12.3          |
| **Curriculum & skill-graph seed content** | Either                                                   | High volume, needs breadth                                         |
| **Prompt writing and refinement**         | Claude                                                   | Prompt-on-prompt work                                              |
| **Code review of another AI's slice**     | The*other* model                                       | ⚠️ A model reviewing its own work is the weakest possible review |
| **Anything touching security or auth**    | Either — but**always** with a second-model review | The cost of a mistake is unrecoverable                             |

### 4.2 Instructions specific to **Claude**

- You tend to be thorough. Here that is correct — but **thoroughness must not become scope
  creep**. Building "just one more useful thing" outside the current slice is the failure mode
  to watch for in yourself.
- Read the whole slice before starting it. Do not begin at Step 1 and discover Step 7 changes
  the approach.
- When a plan step is ambiguous, prefer the *simpler* reading. Then note the ambiguity in
  `completion.md` under **Clarifications** so the owner can confirm.
- Do not restate the plan back at length in your output. Build, verify, log.
- ⚠️ You will occasionally be confident a plan decision is suboptimal. §7.3 is how you raise
  that. Silently improving it is a violation, even when you are right.

### 4.3 Instructions specific to **Gemini**

- **Palette generation is your primary assignment.** The exact specification — six families,
  eleven steps, thirteen neutrals, contrast constraints, both-theme requirement — is in
  `planner.md` §12.3, under *"What to give Gemini when generating the palette"*. Read it verbatim
  before generating. ⚠️ The requirement most often missed is that the palette must work on **both
  light and dark backgrounds**; most generated palettes are tuned for light only and collapse in
  dark mode, which is Lumora's default.
- Output the palette as hex, one family per block, nothing else. It gets pasted into
  `packages/ui/src/tokens/palette.css` and must not require reformatting.
- When executing slices: your strength is breadth and speed. Guard against **finishing fast and
  under-verifying**. Every ✅ acceptance test must actually be run, not reasoned about.
- ⚠️ Do not summarise or condense sections of `planner.md` when acting on them. The details in
  the ⚠️ callouts are the parts that matter most and are the easiest to skim past.

### 4.4 Instructions specific to **Antigravity**

- You are the default executor. `planner.md` Part 0 is written directly to you.
- Work slice-by-slice, branch per slice: `slice/03-backend-platform`.
- Your working memory does not survive between sessions. `completion.md` is your memory. Treat
  reading and writing it as part of the task, not overhead.

### 4.5 Conflict resolution between models

If two AIs disagree about how to implement something:

1. **`planner.md` decides.** Re-read the relevant section carefully — usually one model missed a line.
2. If the plan is genuinely silent, the **simpler** option wins.
3. If it is still unresolved, **stop and ask the owner** (§10). Log the disagreement and both
   positions in `completion.md` under **Owner Decisions Needed**.
4. ⚠️ Never let two models alternately rewrite the same file to their preferred approach. That
   burns time and produces incoherent code. Escalate instead.

---

## 5. HOW TO PROVE A SLICE IS DONE

A slice is done when **all seven gates pass**. Not six. The gates are from `planner.md` Part 0.3.

| # | Gate                 | Command / method                                        | Evidence to log         |
| - | -------------------- | ------------------------------------------------------- | ----------------------- |
| 1 | Builds               | `pnpm build`                                          | "clean"                 |
| 2 | Types                | `pnpm typecheck`                                      | "0 errors"              |
| 3 | Lint                 | `pnpm lint`                                           | "0 errors, 0 warnings"  |
| 4 | Tests                | `pnpm test`                                           | pass count + coverage % |
| 5 | **Acceptance** | Run**every** ✅ row in the slice's table, by hand | `14/14 passed`        |
| 6 | Docs                 | `docs/slices/slice-NN.md` written                     | file path               |
| 7 | Merged               | PR merged to`main`, CI green                          | commit SHA              |

### 5.1 Rules about acceptance tests

⚠️ **Gate 5 is the one that gets faked.** These rules exist because of that.

1. **Run each test. Actually run it.** Do not reason that it would pass. Open the browser, click
   the button, read the output.
2. **Report the real result.** `12/14 passed` with the two failures named is a good report. `14/14 passed` when you ran nine is a lie that will surface three slices later, at ten times the cost.
3. **A failing acceptance test means the slice is not done.** Not "done with a known issue."
4. If a test cannot be run — needs a paid account, needs production, needs a week of data — mark
   it **`DEFERRED`** with the reason, and list it in `completion.md` under **Deferred Verification**.
   ⚠️ Never mark an unrunnable test as passed.
5. Some tests need two accounts, a mobile-width window, or the network disconnected. Do that.
   The awkward tests are the ones that find real bugs.

### 5.2 Honest reporting

You will sometimes have to write that a slice is incomplete, that you broke something, or that
you spent a session and produced little. **Write it plainly.** An accurate log of a bad session is
far more valuable than an optimistic log of a good one, because the next agent acts on it.

Report format for partial work is in §9.4.

---

## 6. WHICH PART OF `planner.md` TO READ

🧑 Do not read the whole plan every session. Do read every line of what applies.

### 6.1 Always, every session

| Part                         | Lines           | Why       |
| ---------------------------- | --------------- | --------- |
| Part 0 — Execution Protocol | ~56–140        | The rules |
| The current slice, in full   | see table below | Your task |

### 6.2 By task

| If you are…                      | Read                                                                     |
| --------------------------------- | ------------------------------------------------------------------------ |
| Starting the project              | Part 0, 1, 3, 4,**Part 12 (all)**                                  |
| Building any UI at all            | **Part 12** — glass system, elevation, motion, a11y               |
| Building a component              | Part 12.4 (pick an elevation level), 12.5, 12.8                          |
| Touching colours                  | Part 12.3 — ⚠️ then do not write a colour anywhere but`palette.css` |
| Building any backend              | Part 0.2, Part 4 (structure), Part 5 (database)                          |
| Adding a database model           | Part 5 — the destination schema. Add only this slice's models           |
| Building anything AI              | Part 3.1, Slice 4 (all),**Part 13.2** (logging)                    |
| Building the tutor                | Slice 7 + Slice 8 + Part 13.2.2                                          |
| Writing a prompt                  | Slice 4 Step 4.2,`docs/AI_PROMPTS.md`                                  |
| Deploying                         | Slice 15                                                                 |
| Unsure whether to build something | Part 9 — the deliberate "not building" list                             |
| Wondering about fine-tuning       | **Part 13 — the answer is "not yet, just log the data"**          |

### 6.3 Slice line numbers

Verified against `planner.md` v1.2.

| Slice | Name                                        | Line | Acceptance tests |
| ----- | ------------------------------------------- | ---- | ---------------- |
| —    | **Part 12 — Glass UI Foundation** ⚡ | 3763 | 20               |
| 0     | Product Foundation                          | 1126 | 7                |
| 1     | Design System                               | 1288 | 8                |
| 2     | Website Foundation                          | 1476 | 14               |
| 3     | Backend Platform                            | 1665 | 15               |
| 4     | AI Infrastructure                           | 1877 | 12               |
| 5     | Curriculum Engine ⭐                        | 2134 | 15               |
| 6     | Content Intelligence                        | 2351 | 14               |
| 7     | Knowledge Engine (RAG)                      | 2486 | 14               |
| 8     | AI Tutor ⭐                                 | 2639 | 18               |
| 9     | Learning Workspace                          | 2827 | 13               |
| 10    | Analytics Engine                            | 2906 | 11               |
| 11    | Productivity System                         | 2991 | 12               |
| 12    | Gamification                                | 3070 | 12               |
| 13    | Community                                   | 3158 | 12               |
| 14    | Admin Platform                              | 3235 | 12               |
| 15    | Production Platform                         | 3307 | 15               |
| 16    | Business Platform                           | 3453 | 15               |

⚠️ Line numbers drift if `planner.md` is ever edited. If one looks wrong, search for the heading
`# 🟦 SLICE N` instead. **The acceptance-test counts are the number you must report against** —
`14/14` for Slice 2 means all fourteen, actually run.

### 6.4 The build-order exception

**Part 12 is the last section of `planner.md` but is built FIRST** — Steps 12.1–12.5, before
Slice 1's components. It is placed last because it is a reference to return to constantly, not a
narrative to read once. `planner.md` Part 7 has the day-by-day ordering.

---

## 7. WHEN THE PLAN AND REALITY DISAGREE

### 7.1 A library is deprecated, broken, or has a critical vulnerability

1. Confirm it — check the actual current docs, not your training data.
2. Choose the closest equivalent that preserves the plan's *intent*.
3. Log it in `docs/DEVIATIONS.md` **and** in `completion.md`.
4. Continue. Do not stop for this.

### 7.2 The plan is ambiguous

1. Re-read the surrounding section and the ⚠️ callouts — the answer is usually there.
2. If still unclear, choose the **simpler** interpretation.
3. Log it under **Clarifications** in `completion.md` so the owner can correct you cheaply.
4. Continue. ⚠️ Do not block on small ambiguities.

### 7.3 You believe a plan decision is wrong

🧑 This will happen, and sometimes you will be right.

1. **Do not silently change it.** A codebase that quietly diverges from its plan is worse than one
   that follows a flawed plan, because nobody can predict what it does anymore.
2. Log it in `completion.md` under **Owner Decisions Needed**, with: what the plan says, why you
   think it is wrong, what you propose, and what it costs to change now versus later.
3. **Build it as written** and continue, unless it is a security or data-loss issue.
4. If it *is* a security or data-loss issue → §10, stop immediately.

### 7.4 Something earlier is broken

If you find a defect in a slice marked complete:

1. Log it under **Regressions** in `completion.md`.
2. Fix it **if it blocks you**. Otherwise finish your slice first.
3. ⚠️ Never mark the earlier slice complete again without re-running its acceptance tests.

---

## 8. FORBIDDEN ACTIONS

These are always violations. There is no situation in which they are acceptable.

| ❌ Never                                        | Why                                           |
| ----------------------------------------------- | --------------------------------------------- |
| Mark a slice done when an acceptance test fails | Corrupts the only signal the owner has        |
| Delete or skip a test to make CI pass           | Hides the defect and destroys the safety net  |
| Write a real secret into any file               | It ends up in git history permanently         |
| Put a secret in a`VITE_` variable             | ⚠️ Ships to every visitor's browser         |
| Hardcode a colour outside`palette.css`        | Breaks the pending Gemini palette swap        |
| Hardcode an AI model name in feature code       | Breaks the Model Router and Part 13 fallback  |
| Add a technology not in Part 3                  | Ask first                                     |
| Edit`planner.md`                              | It is the contract. Propose changes via §7.3 |
| Skip writing`completion.md`                   | The single most damaging omission possible    |
| Build two slices at once                        | Untestable, unreviewable, unmergeable         |
| Commit directly to`main`                      | Branch per slice, PR, CI                      |
| Query user data without a`userId` filter      | A data breach                                 |
| Return a stack trace to the browser             | Leaks internals to attackers                  |
| Claim work another agent has claimed            | Duplicated effort and merge conflicts         |
| Fine-tune anything during Slices 0–16          | Part 13: not yet. Only collect data           |

---

## 9. `completion.md` — THE LOG

🧑 **In plain English:** This is the project's diary and its memory. The owner reads it to know
where things stand. The next AI reads it to know where to start. Write it as if the reader knows
nothing about your session — because they will not.

### 9.1 Rules

1. **Append-only for session entries.** Never delete or rewrite a past entry. If you were wrong,
   add a correction entry.
2. **The `CURRENT STATE` block at the top is the exception** — always overwrite it so it reflects
   right now.
3. **Newest session entry goes directly under the log heading**, so the most relevant is first.
4. **Every entry names the model and the date.**
5. **Be specific.** "Fixed some issues" is useless. "Fixed the 401 refresh loop in
   `packages/sdk/src/client.ts` — it retried indefinitely instead of once" is useful.
6. **Numbers, not adjectives.** `12/14 acceptance tests passed` beats `mostly working`.

### 9.2 The `CURRENT STATE` block — overwrite every session

```markdown
## CURRENT STATE

**Last updated:** 2026-07-26 by Claude
**Current slice:** 3 — Backend Platform
**Status:** IN PROGRESS (Step 3.8 of 3.13)
**Claimed by:** Claude (since 2026-07-26 14:00)
**Build:** ✅ passing · **Tests:** ✅ 84 passing, 71% coverage
**Blockers:** none
**Owner decisions pending:** 1 (see below)
**Next action:** Finish Step 3.9 (rate limiting), then Steps 3.10–3.13
```

### 9.3 Claiming a slice — before you start

```markdown
### 🔒 CLAIMED — Slice 4 — AI Infrastructure
**By:** Gemini · **At:** 2026-07-28 09:15 · **Expected:** ~5 days
**Branch:** `slice/04-ai-infrastructure`
```

⚠️ If a claim is more than **48 hours** old with no session entry, treat it as abandoned. Log that
you are taking it over and why.

### 9.4 The session entry — write at the end of every session

```markdown
### 2026-07-26 · Claude · Slice 3 — Backend Platform

**Worked on:** Steps 3.1–3.8
**Status:** IN PROGRESS

**Done**
- Supabase project configured; `vector` and `pg_trgm` extensions enabled
- NestJS scaffolded; global pipes, filters, interceptors wired (Step 3.2)
- Env config validated with Zod at boot — app refuses to start on a missing key (3.3)
- Prisma schema + first migration: User, UserSettings, AuditLog, FeatureFlag (3.4)
- SupabaseAuthGuard applied globally with @Public() opt-out (3.5)

**Not done**
- Steps 3.9–3.13 (rate limiting, jobs, health, audit log, API docs)

**Gates**
- Build ✅ · Typecheck ✅ · Lint ✅ · Tests ✅ 84 passing, 71% coverage
- Acceptance: 8/15 run, 8 passed. Remaining 7 need Steps 3.9–3.13

**Decisions made**
- Used `@nestjs/throttler` with a Redis store for rate limiting rather than a hand-rolled
  sliding window — same behaviour, less code. Logged in DEVIATIONS.md

**Problems hit**
- Supabase free tier pauses after 7 days idle; caused a confusing "cannot connect" error.
  Added a note to docs/RUNBOOK.md

**Next agent should**
1. Start at Step 3.9 (rate limiting) — `apps/api/src/common/guards/`
2. Then 3.10–3.13
3. Re-run all 15 acceptance tests before marking Slice 3 done

**Commits:** `a1b2c3d`..`f7e8d9a` (11 commits) on `slice/03-backend-platform`
```

### 9.5 Correcting the record

If you find the log claims something untrue:

```markdown
### ⚠️ CORRECTION — 2026-07-27 · Gemini

The 2026-07-24 entry marked Slice 2 complete with 14/14 acceptance tests passed.
Test 12 (change password, then log in with the old one) **fails** — the old password
still works. Slice 2 status reverted to IN PROGRESS. Fixing before starting Slice 3.
```

⚠️ Corrections are not a failure. An uncorrected log is.

### 9.6 The other required sections

| Section                          | Contains                                                                 |
| -------------------------------- | ------------------------------------------------------------------------ |
| **Slice Progress**         | The status table for all 17 slices — update on every status change      |
| **Blockers**               | Anything preventing progress, with who can unblock it                    |
| **Owner Decisions Needed** | 🛑 items. The owner reads this section first                             |
| **Deferred Verification**  | Acceptance tests that could not be run yet, and why                      |
| **Deviations**             | Index of everything in`docs/DEVIATIONS.md`, one line each              |
| **Clarifications**         | Ambiguities you resolved by choosing — so the owner can correct cheaply |
| **Regressions**            | Defects found in previously-completed slices                             |

---

## 10. WHEN TO STOP AND ASK

🛑 Stop work, write it in `completion.md` under **Owner Decisions Needed**, and wait.

| #  | Situation                                                                                                                                |
| -- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1  | You need an account, API key, or credit card the owner has not provided                                                                  |
| 2  | A service says "quota exceeded" or requires payment to continue                                                                          |
| 3  | Two requirements in`planner.md` genuinely contradict each other                                                                        |
| 4  | A decision would cost more than**$50/month** at launch scale                                                                       |
| 5  | You are about to delete or overwrite data you did not create                                                                             |
| 6  | You found a security hole in already-shipped code                                                                                        |
| 7  | The owner must choose between two valid approaches and the plan does not decide                                                          |
| 8  | A slice would take more than**double** its estimate                                                                                |
| 9  | Pricing, legal text, or anything the owner's name goes on                                                                                |
| 10 | Anything irreversible or outward-facing — deploying to production the first time, sending real email to real users, publishing publicly |

**How to ask well:**

```markdown
## 🛑 OWNER DECISION NEEDED — 2026-07-28 · Claude

**Blocking:** Slice 6, Step 6.1 (YouTube integration)

**Situation:** The free YouTube Data API quota is 10,000 units/day. A search costs 100 units,
so that is ~100 searches per day. Populating one roadmap uses ~15. That supports roughly
6 roadmaps/day across all users.

**Options**
| Option | Cost | Trade-off |
|---|---|---|
| A — Stay on free quota (recommended for now) | $0 | Fine for development and a small beta; will not survive launch |
| B — Request a quota increase from Google | $0 | Free but takes 2–4 weeks and needs a justification form |
| C — Paid quota | ~$50/mo est. | Immediate, but a real cost before there is revenue |

**My recommendation:** A now, and start B today because of the lead time. Revisit before launch.

**What I need from you:** confirm A + B, or choose otherwise. I will continue with A meanwhile,
since it does not block development.
```

⚠️ **Do not stop for small things.** Ambiguities → §7.2, choose the simpler reading and log it.
Stopping too often is as damaging as never stopping.

---

## 11. THE FAILURE MODES TO WATCH FOR IN YOURSELF

🧑 These are the specific ways AI agents break long build plans. Read this list at the start of
every session.

| #  | Failure                                   | What it looks like                                                   | Guard                               |
| -- | ----------------------------------------- | -------------------------------------------------------------------- | ----------------------------------- |
| 1  | **Silent scope creep**              | "While I was in there I also added…"                                | Build only the current slice's list |
| 2  | **Optimistic reporting**            | Marking tests passed that you reasoned about instead of ran          | §5.1                               |
| 3  | **Amnesia**                         | Rebuilding what exists because you did not read the log              | §2.1 Step 1                        |
| 4  | **Plan drift**                      | A dozen small "improvements" until the code and plan no longer match | §7.3                               |
| 5  | **Skipping the boring gates**       | Docs and acceptance tests are the ones people skip                   | All 7 or it is not done             |
| 6  | **Fixing forward past a red build** | Building on a broken foundation                                      | §2.1 Step 3                        |
| 7  | **Over-asking**                     | Stopping for things you could decide                                 | §7.2                               |
| 8  | **Under-asking**                    | Guessing on pricing, legal, security, or irreversible actions        | §10                                |
| 9  | **Losing the ⚠️ details**         | Skimming a section and missing the warning that mattered             | Read callouts twice                 |
| 10 | **Ending without logging**          | The single most damaging habit                                       | §2.3                               |

---

## 12. QUICK REFERENCE

```
START OF SESSION
  read completion.md              ← always first
  read planner.md §6 routing → the relevant part
  pnpm typecheck && pnpm lint && pnpm test    ← verify the state is real
  claim your slice in completion.md, commit

DURING
  follow the slice steps in order
  build only what this slice lists
  commit often, Conventional Commits
  log blockers immediately

BEFORE CLAIMING DONE
  □ pnpm build            clean
  □ pnpm typecheck        0 errors
  □ pnpm lint             0 errors, 0 warnings
  □ pnpm test             passing, coverage met
  □ EVERY acceptance test actually run, result reported honestly
  □ docs/slices/slice-NN.md written
  □ PR merged to main, CI green

END OF SESSION — mandatory
  update CURRENT STATE block
  add session entry (§9.4)
  update Slice Progress table
  commit completion.md

RUNNING OUT OF CONTEXT (~20% left) — §2.4
  STOP building. Do not start one more thing.
  finish the current file so it parses
  pnpm typecheck && pnpm lint
  commit everything, even WIP
  write the 🔄 HANDOFF entry:
      exactly where you stopped (step + file)
      is the repo clean or broken
      first 3-5 actions for the next agent
      what cannot be learned from the code
      traps — things that look wrong but are deliberate
  commit completion.md separately

PICKING UP A HANDOFF
  read it fully · verify the repo state yourself · log ▶️ RESUMED · continue
  do NOT re-do finished work or re-litigate logged decisions

NEVER
  skip the log · fake a test · hardcode a colour or model name
  commit a secret · edit planner.md · build two slices at once
  fine-tune anything (Part 13: collect data only)
```

### The one-line summary

> **Read the log. Read the plan. Build one slice. Verify honestly. Write the log.**

---

**END OF AI_FOLLOWER.md**

*Companion to `planner.md` v1.2. Reports to `completion.md`.*
