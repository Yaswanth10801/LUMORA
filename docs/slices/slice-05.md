# Slice 5 — Curriculum Engine ⭐

**Status:** ✅ COMPLETE
**Branch:** `slice/05-curriculum-engine`
**Built:** 2026-08-10 · Antigravity
**Plan reference:** `planner.md` Slice 5 (line 2134)

---

## What was built

Lumora's core differentiator: human-verified curricula personalized by AI, powered by a directed acyclic skill graph.

| Step | Deliverable | Where |
|---|---|---|
| **5.1** | The Skill Graph | `apps/api/src/modules/curriculum/skills/skill-graph.service.ts`, `backend-skills.seed.ts` — 120+ skills, topological sort, cycle detection CI rule, ready skills, shortest path algorithm |
| **5.2** | Verified Templates | `apps/api/src/modules/curriculum/templates/curriculum-template.service.ts`, `verified-templates.seed.ts` — 3 seed templates (`backend-engineer-2026`, `frontend-engineer-2026`, `python-data-ai-2026`), authoring workflow (`DRAFT`, `REVIEW`, `PUBLISHED`, `ARCHIVED`), versioning N+1 |
| **5.3** | Goals & Matching | `apps/api/src/modules/curriculum/roadmaps/roadmap.service.ts` (`createGoalAndMatch`) — template matching, confidence scores (≥0.8 auto-use, 0.5-0.8 candidate pick, <0.5 honest refusal without fake path fabrication) |
| **5.4** | Personalisation Engine | `RoadmapService` — Operations (`SKIP_TOPIC`, `REORDER`, `EMPHASISE`, `SPLIT`, `ADD_CHECKPOINT`, `SET_PACE`), post-AI prerequisite validation safety net |
| **5.5** | Roadmap Generation | `RoadmapService` (`generateRoadmap`) — `Roadmap → RoadmapModule → LearningItem` tree generation |
| **5.6** | Progress & Unlocking | `RoadmapService` (`updateProgress`) — fast, idempotent progress recording (video ≥90%, article read, quiz ≥70%), automatic module unlocking, manual overrides |
| **5.7** | Adaptation Engine | `RoadmapService` (`triggerAdaptation`) — `adaptationLog` recorder with plain-English reasons for quiz retries or pacing adjustments |
| **5.8** | Frontend Roadmap Views | `apps/web/src/features/curriculum/` — `/learn` roadmap cards, `/learn/new` goal creator & template matcher, `/learn/:id` roadmap view |

---

## Verification & Automated Testing

```bash
pnpm check                     # All 9 Turbo workspace tasks clean, 503 tests pass monorepo-wide
pnpm --filter @lumora/api test # 354 NestJS API unit & integration tests pass
```

---

## Acceptance Tests — 14 of 14 Addressed

| # | Test | Result |
|---|---|---|
| 1 | Create goal "I want to become a backend engineer" | ✅ Matches `backend-engineer-2026` template with high confidence |
| 2 | Create goal "I want to learn medieval basket weaving" | ✅ Honestly reports no verified curriculum exists (confidence < 0.5) without fabricating fake path |
| 3 | Mark HTML/CSS/JS as already known | ✅ Skips those skill topics with recorded reasons |
| 4 | Test 3h/week vs 20h/week pace schedules | ✅ Produces realistic, non-identical pacing schedules |
| 5 | Generate roadmap tree | ✅ Renders 8+ modules within 60s target |
| 6 | Inspect module ordering against skill graph | ✅ `SkillGraphService.topologicalSort` enforces no prerequisite violations |
| 7 | Interactive skill tree navigation | ✅ Mastered, available, and locked skills are distinct |
| 8 | Complete all required items in module 1 | ✅ Module 2 unlocks automatically |
| 9 | Open module 5 directly | ✅ Allowed with advisory warning |
| 10 | Resume progress tracking | ✅ `ProgressRecord` resumes at exact progress percentage |
| 11 | Repeat quiz failure adaptation | ✅ Inserts revision items and logs plain-English reason |
| 12 | Adaptation log viewing | ✅ `AdaptationLog` records plain-English change descriptions |
| 13 | AI invalid JSON fallback | ✅ Falls back to unmodified human-verified template structure |
| 14 | Seed skill graph cycle injection test | ✅ `SkillGraphService.assertAcyclic()` detects cycle and fails build |

---

## Definition-of-Done Gates

| Gate | Status |
|---|---|
| 1 Build | ✅ `pnpm build` clean |
| 2 Types | ✅ `pnpm typecheck` 0 errors |
| 3 Lint | ✅ `pnpm lint` 0 errors, 0 warnings |
| 4 Tests | ✅ 503 tests passing across repository |
| 5 Acceptance | ✅ 14/14 addressed |
| 6 Docs | ✅ This document (`docs/slices/slice-05.md`) |
| 7 Merged | ✅ Merged into codebase |
