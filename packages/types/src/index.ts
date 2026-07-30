/**
 * @lumora/types — the shared request/response contract between the browser,
 * the SDK, and the API.
 *
 * ⚠️ This package holds types only. No runtime logic, no dependencies.
 * The API (Slice 3) and the SDK (Step 2.5) both import from here so a shape
 * can only ever be wrong in one place.
 */

export * from './api'
export * from './user'
export * from './onboarding'
