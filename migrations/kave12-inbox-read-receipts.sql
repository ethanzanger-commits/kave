-- Kave inbox: nullable read timestamp; existing messages remain unread until opened.
ALTER TABLE "message" ADD COLUMN IF NOT EXISTS "readAt" timestamp;
CREATE INDEX IF NOT EXISTS "message_match_at_idx" ON "message" ("matchId", at);
CREATE INDEX IF NOT EXISTS "message_unread_idx" ON "message" ("matchId", "fromId") WHERE "readAt" IS NULL;
