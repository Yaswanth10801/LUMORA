/**
 * `@Public()` — planner.md Slice 3, Step 3.5.
 *
 * The auth guard is global, so every route is protected unless it says
 * otherwise. This is the "otherwise".
 *
 * ⚠️ The direction is the whole point. Opt-*in* protection means one forgotten
 * decorator silently exposes a route, and nothing fails: the endpoint works, the
 * tests pass, and the hole is found by someone else. Opt-*out* protection means
 * a forgotten decorator produces a 401 on a route that should be open — which is
 * reported within a minute of anyone trying to use it.
 *
 * Works on a single handler or on a whole controller.
 */

import { SetMetadata, type CustomDecorator } from '@nestjs/common'

export const IS_PUBLIC_KEY = 'lumora:isPublic'

export const Public = (): CustomDecorator => SetMetadata(IS_PUBLIC_KEY, true)
