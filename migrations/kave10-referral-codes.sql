-- Before applying, check for duplicate non-null codes without displaying them:
-- select count(*) as duplicate_code_groups from (
--   select "refCode" from profile where "refCode" is not null
--   group by "refCode" having count(*) > 1
-- ) duplicates;
-- Resolve any collisions before creating the unique index. Existing shared links
-- may already be ambiguous where duplicate codes exist.
create unique index if not exists profile_ref_code_unique
on profile ("refCode");
