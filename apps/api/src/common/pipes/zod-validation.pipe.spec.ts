/**
 * Validation pipe tests — planner.md Slice 3, Step 3.6.
 *
 * ⚠️ The test that matters most here is the boring one: *what the pipe does with
 * a metatype that carries no schema*. A global pipe that threw on those would
 * break every endpoint that has not been given a schema yet; a global pipe that
 * passes them through — which is what this one does — means a DTO that loses its
 * `zodSchema` property silently stops being validated. Both halves are asserted
 * below, because only the pair of them describes the behaviour.
 */

import { HttpStatus } from '@nestjs/common'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { ValidationError } from '../errors/app-error'

import { ROOT_FIELD, ZodValidationPipe, fieldPathOf, fieldsFromIssues } from './zod-validation.pipe'

import type { ArgumentMetadata } from '@nestjs/common'

const schema = z.object({
  name: z.string({ error: 'must be text' }).trim().min(1, 'cannot be empty'),
  age: z.number({ error: 'must be a number' }).int('must be a whole number').optional(),
  settings: z.object({ theme: z.enum(['light', 'dark'], { error: 'must be light or dark' }) }),
  tags: z.array(z.string({ error: 'must be text' })).optional(),
})

class BodyDto {
  static readonly zodSchema = schema
}

class PlainDto {}

function bodyOf(metatype: unknown): ArgumentMetadata {
  return { type: 'body', metatype: metatype as ArgumentMetadata['metatype'] }
}

const pipe = new ZodValidationPipe()

/** A body that passes, so each test can change one thing about it. */
function valid(): Record<string, unknown> {
  return { name: 'Ada', settings: { theme: 'dark' } }
}

/** The exception the pipe throws, narrowed — `expect().toThrow` cannot read it. */
function rejectionFor(value: unknown): ValidationError {
  try {
    pipe.transform(value, bodyOf(BodyDto))
  } catch (error) {
    if (error instanceof ValidationError) return error
    throw error
  }

  throw new Error('expected the pipe to reject this value, and it did not')
}

describe('ZodValidationPipe', () => {
  describe('when the metatype carries no schema', () => {
    it('passes a plain class through untouched', () => {
      const value = { anything: 'at all' }

      expect(pipe.transform(value, bodyOf(PlainDto))).toBe(value)
    })

    /* Nest supplies `String`, `Number` and friends as the metatype for
       primitives, and `undefined` when a parameter has no type at all. */
    it('passes a primitive metatype through untouched', () => {
      expect(pipe.transform('47', { type: 'param', metatype: String, data: 'id' })).toBe('47')
      expect(pipe.transform(undefined, { type: 'query' })).toBeUndefined()
    })
  })

  describe('when the value parses', () => {
    it("returns Zod's parsed output, not the input", () => {
      const parsed = pipe.transform(
        { name: '  Ada  ', settings: { theme: 'dark' } },
        bodyOf(BodyDto),
      )

      expect(parsed).toEqual({ name: 'Ada', settings: { theme: 'dark' } })
    })

    /* ⚠️ `z.object` strips unknown keys, and the handler receives the stripped
       object — so a client cannot smuggle a field the schema never declared into
       whatever the service does with the body. */
    it('drops keys the schema does not declare', () => {
      const parsed = pipe.transform({ ...valid(), role: 'ADMIN' }, bodyOf(BodyDto))

      expect(parsed).not.toHaveProperty('role')
    })
  })

  describe('when the value does not parse', () => {
    /* ⚠️ Read off typed properties rather than out of a response body. Step 3.7
       moved this onto `AppError`, so the status and the code are declared fields
       the compiler checks against `ApiErrorCode` — not strings assembled into an
       `HttpException` payload where a typo was a runtime mystery. */
    it('throws a 400 whose code is the one the browser switches on', () => {
      const rejection = rejectionFor({ ...valid(), name: 12345 })

      expect(rejection.httpStatus).toBe(HttpStatus.BAD_REQUEST)
      expect(rejection.code).toBe('VALIDATION_FAILED')
    })

    it('names the exact field that was wrong', () => {
      expect(rejectionFor({ ...valid(), name: 12345 }).fields).toEqual({ name: 'must be text' })
    })

    it('names every wrong field at once, not just the first', () => {
      const rejection = rejectionFor({ name: '', settings: { theme: 'purple' } })

      expect(Object.keys(rejection.fields).sort()).toEqual(['name', 'settings.theme'])
    })

    /* ⚠️ Dotted and bracketed, matching an input's `name` attribute — the form
       layer looks a message up by that key rather than parsing anything. */
    it('keys a nested field by its path', () => {
      expect(rejectionFor({ ...valid(), settings: { theme: 'purple' } }).fields).toEqual({
        'settings.theme': 'must be light or dark',
      })
    })

    it('keys an array element by its index', () => {
      expect(rejectionFor({ ...valid(), tags: ['ok', 7] }).fields).toEqual({
        'tags[1]': 'must be text',
      })
    })

    /* One input shows one message, so a field failing several checks has to
       collapse to one — the first, which is the most fundamental. */
    it('reports one message per field', () => {
      expect(rejectionFor({ ...valid(), age: 1.5 }).fields).toEqual({
        age: 'must be a whole number',
      })
    })

    /* ⚠️ The whole-value failure. Without a key for it, the single most
       confusing thing a client can do — send the wrong thing entirely — would
       return an empty map, which reads as "nothing was wrong". */
    it('keys a body that is not an object at all under a root key', () => {
      expect(Object.keys(rejectionFor('not an object').fields)).toEqual([ROOT_FIELD])
      expect(Object.keys(rejectionFor(null).fields)).toEqual([ROOT_FIELD])
    })

    it('carries a summary message that is safe to show verbatim', () => {
      expect(rejectionFor({}).message).toBe('Some of the details you entered need fixing.')
    })
  })

  /* ⚠️ `safeParse`, not `parse` in a `try`. A catch would republish a crash in
     our own schema as "your input is invalid" — a 400 blaming the caller for our
     bug, and one that no error tracker would ever show us. */
  it('lets a crash inside the schema itself escape as a crash', () => {
    class ExplodingDto {
      static readonly zodSchema = z.string().transform(() => {
        throw new Error('the schema itself is broken')
      })
    }

    expect(() => pipe.transform('anything', bodyOf(ExplodingDto))).toThrow(
      'the schema itself is broken',
    )
  })
})

describe('fieldPathOf', () => {
  it.each([
    [[], ''],
    [['name'], 'name'],
    [['settings', 'theme'], 'settings.theme'],
    [['tags', 0], 'tags[0]'],
    [['blocks', 2, 'title'], 'blocks[2].title'],
  ])('%j → %s', (path, expected) => {
    expect(fieldPathOf(path)).toBe(expected)
  })
})

describe('fieldsFromIssues', () => {
  it('is empty for no issues, rather than throwing', () => {
    expect(fieldsFromIssues([])).toEqual({})
  })

  it('keeps the first message for a field and ignores later ones', () => {
    const issues = [
      { code: 'custom' as const, path: ['name'], message: 'first' },
      { code: 'custom' as const, path: ['name'], message: 'second' },
    ]

    expect(fieldsFromIssues(issues)).toEqual({ name: 'first' })
  })
})
