-- Slice 4 — AI Infrastructure

CREATE TYPE "AiCacheStatus" AS ENUM ('HIT', 'MISS', 'BYPASS');

CREATE TABLE "AiUsageRecord" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID,
    "tenantId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "templateId" TEXT,
    "templateVersion" INTEGER,
    "inputTokens" INTEGER NOT NULL,
    "outputTokens" INTEGER NOT NULL,
    "totalTokens" INTEGER NOT NULL,
    "costUsd" DECIMAL(10,6) NOT NULL,
    "cacheStatus" "AiCacheStatus" NOT NULL DEFAULT 'MISS',
    "latencyMs" INTEGER NOT NULL,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsageRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiVector" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenantId" TEXT NOT NULL,
    "namespace" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "userId" UUID,
    "model" TEXT NOT NULL,
    "dimensions" INTEGER NOT NULL,
    "embedding" JSONB NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiVector_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiUsageRecord_tenantId_createdAt_idx" ON "AiUsageRecord"("tenantId", "createdAt");
CREATE INDEX "AiUsageRecord_userId_createdAt_idx" ON "AiUsageRecord"("userId", "createdAt");
CREATE INDEX "AiUsageRecord_provider_model_createdAt_idx" ON "AiUsageRecord"("provider", "model", "createdAt");

CREATE UNIQUE INDEX "AiVector_tenantId_namespace_externalId_key" ON "AiVector"("tenantId", "namespace", "externalId");
CREATE INDEX "AiVector_tenantId_namespace_updatedAt_idx" ON "AiVector"("tenantId", "namespace", "updatedAt");

ALTER TABLE "AiUsageRecord" ADD CONSTRAINT "AiUsageRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiVector" ADD CONSTRAINT "AiVector_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
