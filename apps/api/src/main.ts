/**
 * API entry point — planner.md Slice 3, Step 3.2.
 *
 * The numbered items below are configured in the order the planner fixes, and
 * the order is not cosmetic: security headers before anything can respond, CORS
 * before a cross-origin request is answered, compression before a body is
 * written, and the request-id middleware before all of them so that every log
 * line and every error response can quote the same id.
 *
 * Item 0 — everything that needs no environment configuration — lives in
 * `platform-globals.ts`, so the acceptance tests can mount the real wiring
 * without the real environment. See the note there.
 */

import 'reflect-metadata'

// Support BigInt serialization in JSON responses (e.g. viewCount, likeCount on Resource)
;(BigInt.prototype as unknown as { toJSON: (this: bigint) => number | string }).toJSON = function (
  this: bigint,
): number | string {
  const n = Number(this)
  return Number.isSafeInteger(n) ? n : this.toString()
}

import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import compression from 'compression'
import helmet from 'helmet'

import { AppModule } from './app.module'
import { REQUEST_ID_HEADER } from './common/middleware/request-id.middleware'
import { EnvValidationError, loadEnv } from './config/env.config'
import { applyPlatformGlobals } from './platform-globals'

async function bootstrap(): Promise<void> {
  /* First, before anything can partially start: every variable is present and
     well-formed, or the process exits naming what is wrong (Step 3.3). */
  const env = loadEnv()

  const app = await NestFactory.create(AppModule)

  const isProduction = env.NODE_ENV === 'production'
  const webUrl = env.WEB_URL
  const port = env.PORT ?? env.API_PORT

  /* 0. The platform globals, in one call: request correlation (first, so every
        layer after it has an id), validation, the error envelope, request
        logging, and the version prefix. They live in `platform-globals.ts`
        because the acceptance tests have to exercise this exact wiring, and
        nothing in a test can call `bootstrap()` — it exits the process when a
        secret is missing. */
  applyPlatformGlobals(app)

  /* 1. Security headers. */
  app.use(helmet())

  /* 2. CORS — an explicit allowlist of one origin.
        ⚠️ Never `origin: '*'` here. With `credentials: true` browsers reject the
        combination outright, and the reason they do is that it would let any
        site on the internet make authenticated requests as the logged-in user. */
  app.enableCors({
    origin: [webUrl],
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', REQUEST_ID_HEADER],
    /* The browser can only read headers it is told about, and the frontend needs
       both: the id for bug reports, `Retry-After` for the rate-limit toast
       (Step 3.9). */
    exposedHeaders: [REQUEST_ID_HEADER, 'Retry-After'],
  })

  /* 3. Compression. */
  app.use(compression())

  /* 4. Graceful shutdown — lets `onModuleDestroy` hooks close the database pool,
        Redis connection, and queue workers instead of the process vanishing
        mid-request. */
  app.enableShutdownHooks()

  /* 5. Swagger.
        ⚠️ Development only. In production it would publish a complete map of
        every endpoint and payload shape to anyone who asks. `setup` is not given
        `useGlobalPrefix`, so the docs stay at `/api/docs` rather than moving
        under `/api/v1`. */
  if (!isProduction) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Lumora API')
        .setDescription('The Lumora backend. Conventions are documented in `docs/API.md`.')
        .setVersion('1.0')
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'supabase-jwt')
        .build(),
    )

    SwaggerModule.setup('api/docs', app, document)
  }

  await app.listen(port, '0.0.0.0')

  const logger = new Logger('Bootstrap')
  logger.log(`API listening on http://0.0.0.0:${String(port)} (CORS origin: ${webUrl})`)
  if (!isProduction) logger.log(`Docs at http://localhost:${String(port)}/api/docs`)
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('Bootstrap')

  /* A misconfigured environment is not a crash — the message already says
     exactly which variables are wrong, and a stack trace pointing into
     `env.config.ts` only buries it. */
  if (error instanceof EnvValidationError) {
    logger.error(error.message)
  } else {
    logger.error('The API failed to start', error instanceof Error ? error.stack : String(error))
  }

  /* A failed boot must exit non-zero: a container orchestrator restarts a
     crashed process, but happily leaves a hung one in the load balancer. */
  process.exit(1)
})
