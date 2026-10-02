# Architecture & Technical Trade-offs (Disadvantages)

**Project:** LUMORA V2
**Architecture Pattern:** Modular Monorepo (Monolith-First Client-Server Architecture)
**Last Updated:** 2026-08-11

---

## Executive Summary

LUMORA V2 is architected as a **pnpm monorepo** containing a React Single-Page Application (`apps/web`), a NestJS Modular Monolith API (`apps/api`), and shared workspace packages (`@lumora/ui`, `@lumora/sdk`, `@lumora/types`, `@lumora/config`).

While this architecture provides developer velocity, unified type safety, and lower operational overhead for early-to-mid stage products, it introduces specific technical trade-offs and disadvantages compared to isolated microservices or pure server-rendered monoliths.

---

## Major Disadvantages & Technical Trade-offs

### 1. ⚙️ Monorepo Tooling & Configuration Complexity

* **Description:** Managing multiple applications and packages in a single repository requires complex orchestration tools (`pnpm` workspaces, `Turborepo`, TypeScript project references).
* **Impact & Risks:**
  - **Hoisting & Dependency Issues:** Workspace package resolution conflicts or phantom dependencies can occasionally surface across package boundaries.
  - **Tooling Overhead:** Configuration files (`tsconfig.json`, `eslint.config.js`, `turbo.json`) must be rigorously maintained across all packages. Updating a build tool requires updating all sub-packages simultaneously.

---

### 2. 💥 Shared Runtime Resources & Single Point of Failure (Monolithic API)

* **Description:** All backend modules (`AuthModule`, `AiModule`, `KnowledgeModule`, `ContentModule`, `CurriculumModule`, `AuditModule`) execute within a single NestJS process in `apps/api`.
* **Impact & Risks:**
  - **Resource Contention:** Heavy background operations (e.g., parsing large video transcripts, computing 1536-dimensional vector embeddings, or running RRF hybrid search) share the same Node.js event loop, CPU, and memory as real-time user auth and API endpoints.
  - **Cascading Outages:** An unhandled error, memory leak, or CPU spike in one domain (e.g., Knowledge Search) can degrade or crash the entire API server for all logged-in users. Unlike microservices, failures are not isolated out of the box.

---

### 3. ⏱️ Escalating CI/CD Build Times at Scale

* **Description:** As the codebase expands with thousands of files and comprehensive unit/integration test suites (`pnpm check`), testing and building the repository requires checking the full workspace graph.
* **Impact & Risks:**
  - **Slower Pull Request Checks:** Without remote caching infrastructure (e.g., Turborepo Remote Cache), full monorepo validation pipeline execution times grow linearly with codebase size.
  - **Cache Invalidation Costs:** Changes to core shared packages (like `@lumora/types` or `@lumora/config`) invalidate the build cache for all downstream applications (`apps/web` and `apps/api`), forcing a full rebuild.

---

### 4. 🔀 Git Merge Conflicts & Lockfile Friction in Teams

* **Description:** All developers contribute to a unified Git repository.
* **Impact & Risks:**
  - **Shared File Bottlenecks:** Frequently edited core files—such as `apps/api/prisma/schema.prisma`, `pnpm-lock.yaml`, or shared package exports—experience higher collision rates and Git merge conflicts when multiple developers work concurrently.
  - **Tight Coupling Temptation:** Developers may be tempted to bypass package boundaries and directly import internal files, requiring strict ESLint rules to enforce clean boundaries.

---

### 5. 🌐 Client-Side Rendering (CSR) Performance & SEO Limitations

* **Description:** The web frontend (`apps/web`) is a React Single-Page Application (SPA) powered by Vite, rendering content on the client device.
* **Impact & Risks:**
  - **Cold-Start Latency:** The user's browser must fetch, parse, and execute the main JavaScript bundle before rendering interactive UI views. On slow mobile networks or budget hardware, initial page paint (LCP/TTFB) is slower than static HTML or Server-Side Rendered (SSR) frameworks like Next.js.
  - **Search Engine Optimization (SEO):** Indexing dynamic, authenticated SPA routes requires client-side JavaScript execution by web crawlers, requiring extra pre-rendering setup for public marketing or public lesson pages.

---

## Disadvantages vs. Lumora V2 Built-in Mitigations


| Disadvantage / Risk                  | Mitigation Built Into LUMORA V2                                                                                                                                                                                           |
| :------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monolithic Server Crash**          | **Modular NestJS Architecture:** Domain boundaries allow extracting heavy services (e.g., `KnowledgeModule` RAG or transcript processing) into separate worker processes or microservices without refactoring core logic. |
| **Slow Monorepo Builds**             | **Turborepo Caching:** Intelligent task pipelines cache unchanged packages, executing unmodified build steps in `< 0.2s`.                                                                                                 |
| **Type Drift & Contract Mismatches** | **Unified Workspace Packages:** `@lumora/types` and `@lumora/sdk` ensure 100% type agreement between frontend and backend in a single build step.                                                                         |
| **SPA Cold-Start Latency**           | **CSS Token Architecture:** Zero-runtime CSS design tokens (`@lumora/ui`), glassmorphism GPU layer acceleration, and code-split dynamic imports.                                                                          |
| **Code Structure Drift**             | **Strict Automated Guardrails:** Automated `pnpm check` script enforces TypeScript `noUncheckedIndexedAccess`, zero ESLint warnings, 100% test coverage, and strict color contrast audits.                                |
