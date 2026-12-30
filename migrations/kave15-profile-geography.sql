ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "workCity" text;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "travelAreas" jsonb;
