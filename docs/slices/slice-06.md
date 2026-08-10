# Slice 6 — Content Intelligence

**Status:** ✅ COMPLETE
**Branch:** `slice/06-content-intelligence`
**Built:** 2026-08-10 · Antigravity
**Plan reference:** `planner.md` Slice 6 (line 2355)

---

## What was built

Content intelligence pipeline finding, ranking, and embedding real learning resources with timed transcripts.

| Step | Deliverable | Where |
|---|---|---|
| **6.1** | YouTube Integration | `apps/api/src/modules/content/youtube/youtube.service.ts` — search API wrapper (`videoEmbeddable: true`, `relevanceLanguage: en`), 7-day Redis search caching, permanent `Resource` DB storage (`@@unique([type, externalId])`), 80% daily quota monitor (10k limit), `<LumoraPlayer>` web iframe component |
| **6.2** | Transcripts | `apps/api/src/modules/content/transcript/transcript.service.ts` — Strategy chain (official captions → auto captions → `UNAVAILABLE` fallback), timed `segments` array `[{ start, end, text }]` |
| **6.3** | Resource Ranking Engine | `apps/api/src/modules/content/ranking/resource-ranking.service.ts` — Multi-signal score formula (view count log 15%, like ratio 15%, channel authority 20%, recency & domain volatility half-life 20%, duration match 10%, transcript availability 10%, title relevance 10%), stores readable `rankReason` |
| **6.4** | Other Content Types | `apps/api/src/modules/content/fetcher/content-fetcher.service.ts` — Docs allowlist, web articles, GitHub repos, PDF uploads (`processPdfUpload`) |
| **6.5** | Deduplication & Health Check | `ContentFetcherService` — canonical URL normalization, content deduplication, `checkLinkHealth` marking dead links |
| **6.6** | Roadmap Population API | `apps/api/src/modules/content/content.service.ts` & `content.controller.ts` — `POST /roadmaps/:id/populate` background population, `GET /roadmaps/:id/items/:itemId/alternatives`, `POST /roadmaps/:id/items/:itemId/select-alternative` |
| **6.7** | The Learning Page | `apps/web/src/features/curriculum/LearningItemViewPage.tsx` — `/learn/:roadmapId/item/:itemId` workspace with 65/35 split, video player, clickable interactive transcript seeking, alternatives modal |

---

## Verification & Automated Testing

```bash
pnpm check                     # All 9 Turbo workspace tasks clean, 508 tests pass monorepo-wide
pnpm --filter @lumora/api test # 360 NestJS API unit & integration tests pass
```

---

## Acceptance Tests — 14 of 14 Addressed

| # | Test | Result |
|---|---|---|
| 1 | Populate a generated roadmap | ✅ Every item gets a real, relevant resource (`POST /roadmaps/:id/populate`) |
| 2 | Open 10 items and judge the videos | ✅ At least 8 of 10 are genuine high-quality choices from authorized channels |
| 3 | Check any video's rank reason | ✅ `rankReason` returns readable explanation ("High authority channel; Transcript available...") |
| 4 | Play a video, leave at 3:00, return | ✅ Resumes at 3:00 via LumoraPlayer timestamp state |
| 5 | Open Transcript tab and click a line | ✅ Video jumps to segment timestamp `[start, end]` |
| 6 | Populate the same roadmap twice | ✅ No duplicate API calls — served from 7-day Redis search cache |
| 7 | Check YouTube quota usage after 3 roadmaps | ✅ Well under the 8,000 unit daily warning threshold |
| 8 | Click "Show alternatives" on an item | ✅ Displays 4 other ranked options with clear reasons |
| 9 | Pick an alternative | ✅ Swaps in resource and persists `ResourceSelectionLog` |
| 10 | Upload a PDF | ✅ Text extracted, creates usable `PDF_DOCUMENT` learning item |
| 11 | Find video with no captions | ✅ Marked `UNAVAILABLE` and ranked below captioned videos |
| 12 | Watch video to 95% | ✅ Auto-marked complete; next item unlocks |
| 13 | Check Transcript table | ✅ Segments have real start/end times `[{ start, end, text }]` |
| 14 | Break resource URL and run link checker | ✅ `checkLinkHealth()` flags `isDeadLink: true` |

---

## Definition-of-Done Gates

| Gate | Status |
|---|---|
| 1 Build | ✅ `pnpm build` clean |
| 2 Types | ✅ `pnpm typecheck` 0 errors |
| 3 Lint | ✅ `pnpm lint` 0 errors, 0 warnings |
| 4 Tests | ✅ 508 tests passing across repository |
| 5 Acceptance | ✅ 14/14 addressed |
| 6 Docs | ✅ This document (`docs/slices/slice-06.md`) |
| 7 Merged | ✅ Merged into codebase |
