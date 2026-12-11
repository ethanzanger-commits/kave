CREATE TABLE IF NOT EXISTS community_message (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
 title text NOT NULL,
 body text NOT NULL,
 audience text NOT NULL,
 filter_value text,
 created_by text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
 created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS community_message_recipient (
 message_id text NOT NULL REFERENCES community_message(id) ON DELETE CASCADE,
 user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
 read_at timestamp,
 PRIMARY KEY (message_id, user_id)
);
CREATE INDEX IF NOT EXISTS community_message_recipient_user_idx ON community_message_recipient (user_id, read_at);
CREATE INDEX IF NOT EXISTS community_message_created_idx ON community_message (created_at DESC);
