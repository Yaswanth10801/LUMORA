/**
 * Global validation — planner.md Slice 3, Step 3.2 item 4.
 *
 * ⚠️ Deliberately minimal. Step 3.6 is the real implementation: schemas move to
 * `packages/types` so the frontend and backend validate identically, and a
 * failure returns `400` with a `details` object mapping field → message. What is
 * here now is the wiring — a global pipe that validates any argument whose type
 * carries a schema, and leaves everything else untouched.
 *
 * Pass-through-by-default is the right failure mode for a *global* pipe: an
 * endpoint that has not been given a schema yet must still work, and Step 3.6
 * adds the schemas endpoint by endpoint.
 */

import { type ArgumentMetadata, Injectable, type PipeTransform } from '@nestjs/common'

import type { ZodType } from 'zod'

/** A DTO class that carries the schema its instances are validated against. */
interface ZodSchemaCarrier {
  readonly zodSchema: ZodType
}

function carriesZodSchema(metatype: unknown): metatype is ZodSchemaCarrier {
  return typeof metatype === 'function' && 'zodSchema' in metatype
}

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    const { metatype } = metadata

    if (!carriesZodSchema(metatype)) return value

    /* Step 3.6 catches this and rethrows it as a `ValidationError` carrying the
       field → message map. Until then a Zod failure surfaces as a 500 through
       the global filter, which is loud and therefore safe. */
    return metatype.zodSchema.parse(value)
  }
}
