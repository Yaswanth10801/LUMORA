/**
 * Supabase Storage — planner.md Slice 3, Step 3.8 (`src/infra/storage/`):
 * "Upload, delete, and **signed URL generation**. Browser uploads directly to
 * Supabase using a short-lived URL our API issues — files never pass through our
 * server."
 *
 * That last clause is the whole design. A 5 MB avatar routed through this
 * process occupies a Node worker for the duration of a stranger's upload speed,
 * which is a denial-of-service anyone can perform with a slow connection and a
 * large file. Issuing a URL takes milliseconds; the bytes go straight to
 * Supabase.
 *
 * ⚠️ The security of that arrangement rests entirely on **who chooses the object
 * path**, and the answer must never be the caller. A signed upload URL is a
 * capability to write to exactly one path — so a handler that signs a path the
 * client supplied has handed that client the ability to overwrite any object in
 * the bucket, including another user's avatar. `objectPathFor()` below is the
 * only sanctioned way to produce one, and it derives the path from the
 * authenticated user id.
 *
 * ⚠️ Plain `fetch`, not `@supabase/supabase-js`, for the reason
 * `SupabaseAdminService` gives: these are four HTTP calls, and the client
 * library brings an auth state machine and a realtime websocket stack with it.
 * Step 3.8's note in that file said storage was where the library might start to
 * earn its place. It does not — the signed-URL endpoints are one POST each.
 */

import { randomUUID } from 'node:crypto'
import { extname } from 'node:path'

import { Injectable, Logger } from '@nestjs/common'

import { ExternalServiceError, ValidationError } from '../../common/errors/app-error'
import { getEnv } from '../../config/env.config'

/** The buckets Step 3.1 creates. `avatars` is public; `uploads` is not. */
export const STORAGE_BUCKET = {
  AVATARS: 'avatars',
  UPLOADS: 'uploads',
} as const

export type StorageBucket = (typeof STORAGE_BUCKET)[keyof typeof STORAGE_BUCKET]

/**
 * ⚠️ An allowlist, never a blocklist. A blocklist of dangerous extensions is a
 * list of the ones somebody thought of; every format not yet invented is
 * permitted by default. Anything not named here cannot be uploaded.
 *
 * `.svg` is deliberately absent from the avatar list. An SVG is a document that
 * can carry `<script>`, and an avatar is served from our own origin — so an
 * uploaded SVG is stored cross-site scripting against every page that renders
 * it. It is an image format in the same sense that HTML is.
 */
export const ALLOWED_EXTENSIONS: Record<StorageBucket, readonly string[]> = {
  avatars: ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  uploads: ['.pdf', '.txt', '.md', '.docx', '.pptx', '.csv', '.json', '.png', '.jpg', '.jpeg'],
}

/**
 * How long a signed URL stays usable.
 *
 * Uploads get longer than downloads because the clock covers the transfer, and
 * a large file on a hotel connection is slow. Both are short enough that a URL
 * leaked into a log, a referrer header, or a screenshot is worthless by the time
 * anyone reads it.
 */
export const SIGNED_URL_TTL = {
  UPLOAD_SECONDS: 300,
  DOWNLOAD_SECONDS: 60,
} as const

const REQUEST_TIMEOUT_MS = 10_000

/**
 * ⚠️ Narrower than `RequestInit` on purpose. `RequestInit['headers']` is
 * `Headers | string[][] | Record<string, string>`, and `call()` spreads it to
 * add the service-role key — spreading a `Headers` instance yields `{}` and
 * spreading `string[][]` yields numeric indices, so in either case the
 * authorization header would silently vanish and every request would 401. Only
 * a plain record is accepted, so the shape that works is the only one that
 * compiles.
 */
interface StorageRequest {
  method: string
  headers?: Record<string, string>
  body?: string
}

export interface SignedUpload {
  /** Where the browser PUTs the bytes. Single-use, expires. */
  url: string
  /** The path the object will occupy — persist this, not the URL. */
  path: string
}

/**
 * A storage path for a user's file: `<userId>/<uuid><ext>`.
 *
 * ⚠️ The original filename is **discarded**, not sanitised. Sanitising is a
 * losing game — `../`, `..%2f`, unicode dot lookalikes, overlong UTF-8, a name
 * that is 4 KB long, a name that collides with another user's — and each
 * variant has to be thought of in advance. A UUID has none of those properties
 * by construction. The display name belongs in a database column, where it is
 * data rather than a path.
 *
 * ⚠️ The user id prefix is what makes per-user access enforceable at all: a
 * storage policy can say "the first path segment must equal your uid", which is
 * a rule Supabase itself applies, rather than a rule our code remembers to.
 *
 * @throws ValidationError if the extension is not allowed for the bucket.
 */
export function objectPathFor(bucket: StorageBucket, userId: string, filename: string): string {
  const extension = extname(filename).toLowerCase()

  if (!ALLOWED_EXTENSIONS[bucket].includes(extension)) {
    throw new ValidationError({
      file: `must be one of: ${ALLOWED_EXTENSIONS[bucket].join(', ')}`,
    })
  }

  return `${userId}/${randomUUID()}${extension}`
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name)
  private readonly baseUrl: string
  private readonly serviceRoleKey: string
  private readonly publicBaseUrl: string

  constructor() {
    const env = getEnv()
    const origin = env.SUPABASE_URL.replace(/\/+$/, '')

    this.baseUrl = `${origin}/storage/v1`
    this.publicBaseUrl = `${origin}/storage/v1/object/public`
    this.serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY
  }

  /**
   * A short-lived URL the browser can PUT one file to.
   *
   * ⚠️ `path` must come from `objectPathFor()`. See this file's header for what
   * signing a client-supplied path costs.
   */
  async createUploadUrl(bucket: StorageBucket, path: string): Promise<SignedUpload> {
    const body = await this.call<{ url?: string }>(
      'create-upload-url',
      `${this.baseUrl}/object/upload/sign/${bucket}/${encodePath(path)}`,
      { method: 'POST' },
    )

    if (typeof body.url !== 'string') {
      throw new ExternalServiceError('storage', new Error('sign response carried no url'))
    }

    return { url: this.absolute(body.url), path }
  }

  /**
   * A short-lived URL for reading a **private** object.
   *
   * ⚠️ Never cache the result, and never put it in a response that is itself
   * cached. It is a bearer capability: whoever holds the string can read the
   * object until it expires, with no further authentication.
   */
  async createDownloadUrl(
    bucket: StorageBucket,
    path: string,
    expiresInSeconds: number = SIGNED_URL_TTL.DOWNLOAD_SECONDS,
  ): Promise<string> {
    const body = await this.call<{ signedURL?: string }>(
      'create-download-url',
      `${this.baseUrl}/object/sign/${bucket}/${encodePath(path)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ expiresIn: expiresInSeconds }),
      },
    )

    if (typeof body.signedURL !== 'string') {
      throw new ExternalServiceError('storage', new Error('sign response carried no signedURL'))
    }

    return this.absolute(body.signedURL)
  }

  /**
   * Resolves what Supabase returns — `/object/sign/…` — against the storage
   * base, which includes the `/storage/v1` path segment.
   *
   * ⚠️ Not `new URL(returned, base)`. A reference beginning with `/` is
   * *absolute from the origin*, so URL resolution throws the base's path away
   * and produces `https://project.supabase.co/object/sign/…` — a 404 that looks
   * entirely plausible in a log. The leading slash has to go before resolution,
   * not after. (Caught by a test, not by reading.)
   */
  private absolute(returned: string): string {
    if (/^https?:\/\//i.test(returned)) return returned

    return new URL(returned.replace(/^\/+/, ''), `${this.baseUrl}/`).toString()
  }

  /**
   * The permanent URL of an object in a **public** bucket.
   *
   * Synchronous and unsigned, because there is nothing to sign — a public bucket
   * is readable by anyone with the URL. Only `avatars` is public, and only
   * because an avatar behind a 60-second signed URL cannot be cached by a
   * browser, a CDN, or an `<img>` tag.
   */
  publicUrl(bucket: StorageBucket, path: string): string {
    return `${this.publicBaseUrl}/${bucket}/${encodePath(path)}`
  }

  /**
   * Removes objects.
   *
   * ⚠️ Idempotent on purpose: deleting something already gone is a success. The
   * caller is account deletion and avatar replacement, and neither has anything
   * useful to do with "it was already not there" except carry on.
   */
  async remove(bucket: StorageBucket, paths: readonly string[]): Promise<void> {
    if (paths.length === 0) return

    await this.call('remove', `${this.baseUrl}/object/${bucket}`, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prefixes: paths }),
    })
  }

  /**
   * ⚠️ Throws `ExternalServiceError`, which is a 5xx — so the filter replaces
   * its message and drops its `details` before anything ships. That matters
   * here: Supabase's error bodies quote the request, and the request carried the
   * service-role key in a header.
   */
  private async call<T>(operation: string, url: string, init: StorageRequest): Promise<T> {
    let response: Response

    try {
      response = await fetch(url, {
        ...init,
        headers: {
          ...init.headers,
          apikey: this.serviceRoleKey,
          Authorization: `Bearer ${this.serviceRoleKey}`,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
    } catch (cause) {
      throw new ExternalServiceError('storage', cause)
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => '<unreadable body>')
      this.logger.error(
        `Storage ${operation} failed with ${String(response.status)}`,
        detail.slice(0, 200),
      )
      throw new ExternalServiceError(
        'storage',
        new Error(`${operation} → ${String(response.status)}`),
      )
    }

    /* `remove` answers with a body we do not read; `T` is `unknown` there. */
    return (await response.json().catch(() => ({}))) as T
  }
}

/**
 * ⚠️ Encodes each segment but keeps the `/` separators, which `encodeURIComponent`
 * on the whole path would destroy — `a/b.png` would become `a%2Fb.png` and
 * address a single object literally named "a/b.png" rather than `b.png` inside
 * `a`. Supabase treats those as different objects, so the upload would succeed
 * and the download would 404.
 */
function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/')
}
