---
name: nestjs-patterns
description: NestJS modular architecture, dependency injection, guards, pipes, exception filters, DTO validation, and testing patterns for LUMORA V2.
metadata:
  origin: lumora-v2
---

# NestJS Patterns for Lumora V2

Best practices and patterns for developing backend services within `apps/api`.

## Core Conventions

1. **Modular Architecture**:
   - Each domain feature resides in `apps/api/src/modules/<feature>/`.
   - Feature modules export their services so other modules can consume them via `imports: [FeatureModule]`.
   - Do NOT import internal service files across module boundaries without registering the module.

2. **Validation & Pipes**:
   - Every input payload must be validated with Zod or `class-validator` DTOs.
   - Global `ZodValidationPipe` and `HttpExceptionFilter` ensure consistent API responses matching `Part 4.2` error format:
     ```json
     {
       "statusCode": 400,
       "error": "Bad Request",
       "message": "Validation failed",
       "details": [...]
     }
     ```

3. **Authentication & Authorization**:
   - Use `@UseGuards(SupabaseAuthGuard)` or global guard.
   - Use `@Public()` decorator to bypass authentication for public endpoints (e.g. `/health`, `/marketing`).
   - Extract the authenticated user with `@CurrentUser()` or `@Req() req: AuthenticatedRequest`.
   - Never trust client-supplied `userId`. Always enforce server-side user filtering:
     ```typescript
     where: { userId: user.id }
     ```

4. **Background Jobs & Queues**:
   - Long-running tasks (transcripts, RAG embeddings, AI report generations) must be dispatched to BullMQ / Redis queues in `apps/api/src/workers/`.
   - Never block the HTTP request thread with slow AI API calls or heavy batch operations.

5. **Testing**:
   - Every service must have a corresponding `.spec.ts` unit test.
   - Mock PrismaService, RedisService, and AI providers in unit tests.
