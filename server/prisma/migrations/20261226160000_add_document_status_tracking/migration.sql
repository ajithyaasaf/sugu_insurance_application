-- AlterTable
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "agentAccount" TEXT;

-- AlterTable
ALTER TABLE "Policy" ADD COLUMN IF NOT EXISTS "agentAccount" TEXT;
ALTER TABLE "Policy" ADD COLUMN IF NOT EXISTS "documentStatus" TEXT;
ALTER TABLE "Policy" ADD COLUMN IF NOT EXISTS "documentSubmittedAt" TIMESTAMP(3);
ALTER TABLE "Policy" ADD COLUMN IF NOT EXISTS "documentNotes" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Policy_companyId_documentStatus_idx" ON "Policy"("companyId", "documentStatus");
