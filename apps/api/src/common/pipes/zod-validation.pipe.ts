/**
 * Global validation — planner.md Slice 3, Steps 3.2 and 3.6.
 *
 * A DTO class carries the schema its instances are validated against; this pipe
 * finds it through the parameter's runtime metatype, parses, and hands the
 * handler Zod's parsed output rather than the raw body. Anything whose metatype
 * carries no schema passes through untouched.
 *
 * ⚠️ Pass-through-by-default is the right failure mode for a *global* pipe — an
 * endpoint that has not been given a schema must still work — but it is also the
 * quiet one: a DTO that loses its `zodSchema` property stops being validated and
 * nothing anywhere fails. `auth.contract.spec.ts` asserts the property exists
 * for that reason.
 *
 * ⚠️ The schemas themselves live in `@lumora/types`, not here, because planner
 * Step 3.6 asks for one thing above all: the frontend and the backend validate
 * identically. Two schemas that agree today disagree after the next edit, and
 * the disagreement is invisible from both sides.
 */

import { type ArgumentMetadata, Injectable, type PipeTransform } from '@nestjs/common'

import { ValidationFailedException } from '../errors/validation-failed.exception'

/* ⚠️ `core.$ZodIssue`, not the `ZodIssue` alias also exported from `zod` — that
   alias is marked `@deprecated` in Zod 4 and typed-linting fails the build on
   it. `core` is re-exported from the package root, so this is not a reach into
   a versioned subpath. */
import type { core, ZodType } from 'zod'

/** A DTO class that carries the schema its instances are validated against. */
interface ZodSchemaCarrier {
  readonly zodSchema: ZodType
}

function carriesZodSchema(metatype: unknown): metatype is ZodSchemaCarrier {
  return typeof metatype === 'function' && 'zodSchema' in metatype
}

/**
 * The key a form will look this message up under.
 *
 * `['settings', 'theme']` becomes `settings.theme` and `['tags', 0]` becomes
 * `tags[0]` — the same notation the input's `name` attribute uses, so the form
 * layer can match without parsing anything.
 */
export function fieldPathOf(path: readonly PropertyKey[]): string {
  return path.reduce<string>((joined, segment) => {
    if (typeof segment === 'number') return `${joined}[${String(segment)}]`
    const name = String(segment)
    return joined === '' ? name : `${joined}.${name}`
  }, '')
}

/**
 * ⚠️ A body that is not an object at all — `"hello"`, `null`, an array — fails
 * with an empty path, because the problem is the whole value rather than one
 * field in it. It still needs a key, or the single most confusing failure (the
 * client sent the wrong thing entirely) would be the one that returns an empty
 * map and therefore reads as "no problems found".
 */
export const ROOT_FIELD = '_root'

/**
 * Zod issues, flattened to one message per field.
 *
 * ⚠️ First issue wins. A field can fail several checks at once — `name: ''`
 * against a schema with `.min(1).max(80)` — and a form shows one message under
 * one input. Zod reports issues in schema order, so the first is the most
 * fundamental thing wrong: "must be text" before "cannot be empty".
 */
export function fieldsFromIssues(issues: readonly core.$ZodIssue[]): Record<string, string> {
  const fields: Record<string, string> = {}

  for (const issue of issues) {
    const key = fieldPathOf(issue.path) || ROOT_FIELD
    fields[key] ??= issue.message
  }

  return fields
}

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    const { metatype } = metadata

    if (!carriesZodSchema(metatype)) return value

    /* ⚠️ `safeParse`, not `parse` in a `try`. A catch would also swallow a
       genuine crash inside a `.refine()` — a bug in our own schema — and
       republish it to the caller as "your input is invalid". Only a parse
       failure becomes a 400; anything else still throws and becomes a 500. */
    const result = metatype.zodSchema.safeParse(value)

    if (result.success) return result.data

    throw new ValidationFailedException(fieldsFromIssues(result.error.issues))
  }
}
