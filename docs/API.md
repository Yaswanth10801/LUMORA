# API Conventions

**Base URL:** `/api/v1`

Interactive documentation auto-generated from decorators and Zod schemas is served at `/api/docs` in development (Step 3.13). This file covers the conventions that apply to *every* endpoint.

---

## Response shape

Every endpoint returns exactly one of these two shapes. No exceptions.

### Success

```json
{
  "data": { },
  "meta": { "page": 1, "limit": 20, "total": 137, "hasMore": true }
}
```

`meta` is present only on list endpoints.

### Failure

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Some of the details you entered need fixing.",
    "fields": { "name": "cannot be empty", "settings.theme": "must be light or dark" },
    "requestId": "req_01H..."
  }
}
```

| Field | Purpose |
|---|---|
| `code` | Stable, machine-readable. Frontend switches on this |
| `message` | Safe to show a user directly. Plain language, no jargon |
| `fields` | Optional. Field → message, for inline form errors |
| `details` | Optional. Anything else the failure carries. Not read by the form layer |
| `requestId` | Correlates to server logs and Sentry. Include it in bug reports |

⚠️ **`fields`, not `details`, is what a form reads.** `packages/sdk` populates `ApiError.fields`
from `error.fields` and from nothing else, so a field map published under any other key leaves
every form blank while the response still looks correct in a log. The planner's Step 3.6 says
`details`; the SDK it has to interoperate with says `fields` — see **D-007** in `DEVIATIONS.md`.

Keys are the field's path, in the notation an input's `name` attribute uses: `settings.theme`,
`tags[0]`. A body that is not an object at all is reported under `_root`. One message per field —
the first thing wrong with it.

⚠️ Never returns a stack trace, SQL error, file path, or third-party error message. A `5xx` forwards
neither `fields` nor `details`, even when the exception carried them.

---

## Error codes

This table is the whole list. `error.code` is **always** one of these ten values — it is the
`ApiErrorCode` union in `packages/types/src/api.ts`, and both the API's exception filter and the
SDK's fallback are typed against it. There is no `HTTP_499`, no `INTERNAL_SERVER_ERROR`, and no
status phrase; a status with no dedicated code below is mapped onto one of these.

| Code | Status | What happened | What the browser should do |
|---|---|---|---|
| `UNAUTHENTICATED` | `401` | No session, or it expired | Refresh the token once, retry, then sign in |
| `FORBIDDEN` | `403` | Signed in, but not allowed | Show the message; do not retry |
| `NOT_FOUND` | `404` | No such thing, or none you may see | Show an empty state |
| `VALIDATION_FAILED` | `400` | The request was wrong | Read `fields`, put each message under its input |
| `CONFLICT` | `409` | Collides with something that exists | Show the message; the user must change something |
| `RATE_LIMITED` | `429` | Too many requests, too fast | Toast, and retry after `Retry-After` |
| `AI_BUDGET_EXCEEDED` | `429` | The period's AI allowance is spent | Offer an upgrade. **Do not retry** |
| `TIMEOUT` | `408` | Took too long | Offer a retry |
| `NETWORK` | — | The request never reached us | Client-only; the API never emits this |
| `SERVER_ERROR` | `5xx` | Our bug | Generic apology + `requestId`. Reported to Sentry |

⚠️ `RATE_LIMITED` and `AI_BUDGET_EXCEEDED` are both `429` and are deliberately **not** the same
code. One clears in seconds and the remedy is to wait; the other clears when the billing period
resets and the remedy is to upgrade. Behind a single code the browser could only tell them apart by
parsing the message, which is the exact thing this union exists to prevent.

⚠️ Every `5xx` reports `SERVER_ERROR`, whatever the status. A `502` from a failing vendor does not
report `BAD_GATEWAY` — that would be a code no client handles, and it names a dependency of ours to
someone who has no business knowing our topology.

The API raises these by throwing an `AppError` subclass (`apps/api/src/common/errors/app-error.ts`),
where `code` is union-typed. A code that is not in the table above is a compile error at the throw
site, not a surprise in the browser.

---

## Authentication

Every endpoint requires a valid JWT unless explicitly marked `@Public()`.

```
Authorization: Bearer <token>
```

⚠️ Auth is **global with opt-out**, not opt-in. Forgetting to protect an endpoint is therefore
impossible; forgetting to *unprotect* one is merely inconvenient.

| Status | Meaning |
|---|---|
| `401` | No token, expired token, or invalid token |
| `403` | Valid token, insufficient permission |

The SDK refreshes the token once on a `401` and retries the original request before giving up.

---

## HTTP methods

| Method | Use | Idempotent |
|---|---|---|
| `GET` | Read | Yes |
| `POST` | Create, or an action | No |
| `PATCH` | Partial update | No |
| `PUT` | Full replace (rare) | Yes |
| `DELETE` | Remove | Yes |

---

## Status codes

| Code | When |
|---|---|
| `200` | Success |
| `201` | Created |
| `204` | Success, no body (deletes) |
| `400` | Validation failed — `fields` names the fields |
| `401` | Not authenticated |
| `403` | Not authorised |
| `404` | Not found, **or another user's row** |
| `409` | Conflict (duplicate) |
| `422` | Semantically invalid but well-formed |
| `429` | Rate limited — see `Retry-After` |
| `500` | Our bug. Reported to Sentry |
| `503` | A dependency is down |

⚠️ Another user's row returns `404`, not `403`. `403` would confirm the row exists.

---

## Pagination

Every list endpoint is paginated. There are no unbounded queries.

```
GET /api/v1/roadmaps?page=1&limit=20
```

| Param | Default | Max |
|---|---|---|
| `page` | 1 | — |
| `limit` | 20 | 100 |

---

## Filtering and sorting

```
GET /api/v1/roadmaps?status=ACTIVE&sort=-createdAt
```

`-` prefix means descending. Only whitelisted fields are sortable — ⚠️ never interpolate a
client-supplied string into an `ORDER BY`.

---

## Validation

Every request body, query, and param is validated with a Zod schema from `@lumora/types` before
it reaches any business logic. The same schemas run in the browser, so client and server agree.

A failure returns `400` with:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Some of the details you entered need fixing.",
    "fields": { "title": "cannot be shorter than 3 characters" },
    "requestId": "req_01H..."
  }
}
```

The handler never runs — validation happens during argument resolution, so an invalid body is
rejected before anything reaches the database. A field with several problems reports one message,
the first: a single input shows a single line of text.

⚠️ A schema that has not been attached to an endpoint validates nothing, silently — the global pipe
passes an argument through when its type carries no schema, because the alternative is that every
endpoint without a schema returns 500. Attaching one is a per-endpoint act, and forgetting is not
an error anything can raise.

---

## Rate limits

| Scope | Limit |
|---|---|
| Anonymous, per IP | 30/min |
| Authenticated, per user | 120/min |
| AI endpoints, per user | 20/min |
| Auth endpoints, per IP | 5 per 15 min |
| Uploads, per user | 20/hour |

`429` includes `Retry-After` in seconds.

---

## Streaming *(Slice 4+)*

AI responses stream over Server-Sent Events at `POST /api/v1/ai/stream`:

```
{ "type": "start",     "messageId": "..." }
{ "type": "token",     "text": "..." }
{ "type": "citation",  "chunkId": "...", "quote": "...", "startSec": 272 }
{ "type": "done",      "usage": { "inputTokens": 0, "outputTokens": 0, "costUsd": 0 } }
{ "type": "error",     "code": "...", "message": "..." }
```

Client disconnect aborts the upstream call so we stop paying immediately.

---

## Versioning

The version is in the path: `/api/v1`. A breaking change means `/api/v2`, with `v1` supported
for at least 6 months.

Non-breaking (no new version): adding a field, adding an optional param, adding an endpoint.
Breaking: removing or renaming a field, changing a type, changing validation to be stricter.
