/// <reference types="vite/client" />

/**
 * Typed browser environment contract (`.env.example`, `planner.md` Part 3.4).
 * Without this, `import.meta.env.*` is `any` and every read is unsafe.
 *
 * ⚠️ `VITE_`-prefixed values ship to every visitor. Never add a secret here.
 */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_SUPABASE_URL?: string
  /** The anon/publishable key. Public by design — it is not a secret. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
