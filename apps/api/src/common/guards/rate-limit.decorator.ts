/**
 * `@RateLimit()` — planner.md Slice 3, Step 3.9.
 *
 * The guard selects a tier automatically (anonymous or authenticated), but
 * endpoints that belong to a specific tier must say so explicitly. `'none'` is
 * the escape hatch for health checks and public routes where counting would be
 * misleading noise.
 *
 * Works on a single handler or on a whole controller (same convention as
 * `@Public()` and `@Roles()`).
 */

import { SetMetadata, type CustomDecorator } from '@nestjs/common'

/**
 * The tiers a handler can opt into. `'none'` opts out entirely.
 *
 * ⚠️ `'anonymous'` and `'authenticated'` are deliberate omissions: those are
 * the defaults, not options. A decorator that chose them would do nothing, and
 * a reader who saw it would reasonably wonder what default it was overriding.
 */
export type ExplicitTier = 'none' | 'ai' | 'auth' | 'upload'

export const RATE_LIMIT_KEY = 'lumora:rateLimit'

export const RateLimit = (tier: ExplicitTier): CustomDecorator => SetMetadata(RATE_LIMIT_KEY, tier)
