ALTER TABLE "match" ADD COLUMN IF NOT EXISTS "proposedAt" timestamp;
ALTER TABLE "match" ADD COLUMN IF NOT EXISTS "proposalReminded" boolean DEFAULT false;
UPDATE "match" SET "proposalReminded" = false WHERE "proposalReminded" IS NULL;
