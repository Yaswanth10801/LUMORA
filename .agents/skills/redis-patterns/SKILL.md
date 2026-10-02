---
name: redis-patterns
description: Redis caching strategies, rate limiting sliding window, BullMQ job queues, and pub/sub patterns for LUMORA V2.
metadata:
  origin: lumora-v2
---

# Redis Patterns for Lumora V2

Best practices for Redis operations, caching, and rate limiting in `apps/api`.

## Core Use Cases

1. **Sliding Window Rate Limiter**:
   - Protects AI endpoints and expensive LLM queries from abuse.
   - Implemented via Redis sorted sets (`ZADD`, `ZREMRANGEBYSCORE`, `ZCARD`).

2. **AI Response & Embedding Caching**:
   - Cache deterministic AI calls (summaries, translations, embeddings) by content hash.
   - Key format: `ai:cache:<provider>:<model>:<sha256(prompt)>`.
   - Set sensible TTLs (e.g. 7 days or 30 days) to minimize external API costs.

3. **Background Job Queues (BullMQ)**:
   - Queues: `transcripts-queue`, `embeddings-queue`, `reports-queue`.
   - Jobs must be idempotent and support automatic retry with exponential backoff.
   - Always log job failures to the dead-letter monitor.
