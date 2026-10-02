---
name: prisma-orm
description: Prisma ORM best practices, Supabase connection pooling, migrations, transactions, and index patterns for LUMORA V2.
metadata:
  origin: lumora-v2
---

# Prisma ORM Patterns for Lumora V2

Best practices for database operations, migrations, and schema design in `apps/api/prisma`.

## Connection Configuration

Lumora connects to Supabase PostgreSQL using two connection strings:
- `DATABASE_URL`: Port 6543 pooled connection (pgBouncer transaction mode) for runtime application queries.
- `DIRECT_URL`: Port 5432 direct connection for Prisma migrations (`prisma migrate deploy`).

In Prisma 7, connection URLs are configured via `prisma.config.ts` or database driver adapters.

## Migration Rules

1. **Production & Staging Deployments**:
   - Always run `prisma migrate deploy` (never `prisma migrate dev` on a database with live user data).
   - Verify migrations on a local/staging environment first.

2. **Schema Conventions**:
   - Primary keys: UUIDs (`@id @default(uuid()) @db.Uuid`).
   - Timestamps: Always include `createdAt DateTime @default(now())` and `updatedAt DateTime @updatedAt`.
   - Soft deletes: Use `deletedAt DateTime?` with an index `@@index([deletedAt])`.
   - User relations: Every user-owned entity must link to `User` and cascade delete:
     ```prisma
     user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
     userId String @db.Uuid
     ```

3. **Required PostgreSQL Extensions (Supabase)**:
   Ensure these extensions are enabled in Supabase SQL editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;    -- For 1536-dim RAG embeddings
   CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- For trigram fuzzy text search
   CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- For cryptographic UUID generation
   ```

4. **Performance & Query Optimization**:
   - Always specify `select` or `include` explicitly; avoid fetching entire relational trees.
   - For batch inserts, use `createMany` instead of looping `create`.
   - Use interactive transactions (`this.prisma.$transaction(async (tx) => { ... })`) for multi-step atomic operations.
