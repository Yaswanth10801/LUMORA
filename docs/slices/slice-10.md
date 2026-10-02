# Slice 10 — Analytics Engine

**Status:** ✅ COMPLETE
**Branch:** `slice/10-analytics`

## Overview
Slice 10 delivers Lumora's **Analytics Engine**, closing the loop between learner activity and curriculum adaptation. It computes evidence-weighted skill mastery (with recency decay), generates GitHub-style study heatmaps, ranks weak topics with one-click practice, provides predictive completion dates and drop-off risk mitigation, and drafts personalized AI weekly summaries.

## Delivered Features
1. **Prisma Schema Models (`SkillMastery`, `MasterySnapshot`, `DailyStat`, `WeeklyReport`):**
   - `SkillMastery`: Composite 0–100 score with 4 weighted inputs and level thresholds (`NOT_STARTED`, `LEARNING`, `FAMILIAR`, `PROFICIENT`, `MASTERED`).
   - `MasterySnapshot`: Append-only historical log supporting temporal comparisons and retention forecasting.
   - `DailyStat`: Exact calendar day activity tracking (`studyMinutes`, `lessonsCompleted`, `quizzesAttempted`, `flashcardsReviewed`, `xpEarned`).
   - `WeeklyReport`: AI weekly digest storing skills learned, improved, slipping, next week's focus, and genuine personalized encouragement.
2. **NestJS Analytics Module (`apps/api/src/modules/analytics/`):**
   - `SkillMasteryService`: Step 10.1 weighted formula (`20% content + 40% quiz + 25% flashcards + 15% recency`), ~2%/week decay without practice, and retention curves.
   - `DailyStatsService`: Daily study activity logging, streak calculation (current + personal best), and 365-day intensity calendar generation.
   - `PredictionsService`: Verified learning velocity (skills/week), completion date forecasting, drop-off risk assessment with intervention actions, and optimal concentration time window.
   - `WeeklyReportService`: Weekly report generator synthesizing performance metrics, advanced topics, fading retention, and encouragement.
   - `AnalyticsController`: REST endpoints under `/api/v1/analytics/*` (`dashboard`, `heatmap`, `mastery`, `weak-topics`, `retention-curve`, `weekly-report`, `activity`, `mastery/evidence`).
3. **Frontend Analytics & Dashboard (`apps/web/`):**
   - `analyticsService`: Typed API client for all analytics endpoints.
   - `StudyHeatmap`: GitHub-style 52-week interactive calendar grid with hover tooltips, streak badges, and intensity shading.
   - `WeakTopicsCard`: Ranked weak skills (<70% or >14d untouched) with mastery progress bar and one-click "Practise" button.
   - `RetentionVelocityCard`: Real velocity trend, projected finish date, peak concentration hour, retention sparkline curve, and retention risk status.
   - `WeeklyReportCard`: AI-generated personalized weekly summary with skills advanced and slipping retention tags.
   - `DashboardPage`: Full integration connecting real analytics data with Hero metrics, streak counters, and curriculum views.

## Verification
- Unit tests:
  - `skill-mastery.service.spec.ts` (6 tests passing)
  - `daily-stats.service.spec.ts` (3 tests passing)
  - `predictions.service.spec.ts` (3 tests passing)
- Monorepo check:
  - `pnpm typecheck` passed (9/9 packages green)
  - `pnpm test` passed (460 tests passing across `@lumora/api` and `@lumora/web`)
  - `pnpm ui:tokens` passed (0 color token violations)
  - `pnpm ui:contrast` passed (42/42 WCAG contrast pairs satisfied)
