/**
 * @lumora/types — the shared request/response contract between the browser,
 * the SDK, and the API.
 *
 * ⚠️ This package is consumed by an ESM app (`apps/web`, via Vite) *and* by a
 * CommonJS one (`apps/api`, which is CJS because Nest's DI needs
 * `emitDecoratorMetadata`). It is therefore published as a real dual build —
 * `dist/esm` and `dist/cjs` — rather than as raw `.ts`. Two consequences for
 * anyone editing this directory:
 *
 *   1. **Relative imports need a `.js` extension.** The ESM output is loaded by
 *      Node directly, and Node does not guess extensions. `tsconfig.json` uses
 *      `moduleResolution: NodeNext` so a missing extension is a compile error
 *      here rather than a `ERR_MODULE_NOT_FOUND` in production.
 *   2. **It must be built before it can be imported.** `turbo.json` makes every
 *      task, `dev` included, depend on `^build`.
 *
 * ⚠️ It no longer holds types only — `isApiFailure()`, `ONBOARDING_STEP_COUNT`,
 * the `ROLES`/`THEME_PREFERENCES`/`DENSITIES` tuples and the Zod schemas in
 * `user.schema.ts` are all runtime values, and Zod is a runtime dependency.
 * Anything imported from here reaches the browser bundle.
 */

export * from './api.js'
export * from './user.js'
export * from './user.schema.js'
export * from './onboarding.js'
