# Kave (CLAUDE.md)
Coffee-matching for professionals across Israel. Live: kave-seven.vercel.app. Solo non-dev owner on Windows PowerShell; free tiers only.

## Stack
Next.js 15 App Router (plain JS) · Auth.js v5 (JWT sessions, Drizzle adapter, email magic link via Gmail/nodemailer; LinkedIn/Google buttons appear only if AUTH_* keys exist) · Neon Postgres: `db` (drizzle) and `client` (raw tagged SQL) from `db.js` · Vercel · OSM (Nominatim, Overpass, Leaflet) · Google Maps links only (no API key).

## Layout
`app/actions.js` all server actions · `lib/` helpers (match, gate, rewards, impact, members, growthLoop, community, complete, cities, avail, mail, track, cheat) · `app/api/cron/*` jobs (Bearer CRON_SECRET) · `migrations/*.sql` · `public/badges/*.svg` · `tests/db.test.mjs`.

## Conventions
- Schema changes: add to `schema.js` AND a SQL file in `migrations/`; owner runs it in Neon SQL Editor (drizzle-kit push is unreliable). Keep migrations idempotent.
- Member = photo, city, headline, 18+ (`missing()` in `lib/complete.js`; server re-checks in `saveProfile`). About, skills, canHelp, lookingFor are progressive (`depth()`), never gating. ONE definition of who is a member, in `lib/members.js` (`memberIds`/`memberCount`/`accountCount`; excludes demo, test emails, duplicate emails; deleted users have no row). The `complete_member` view (kave9-growth2.sql) mirrors it. Never count members with ad-hoc queries.
- Growth loop (kave9-growth2.sql): `share` (initiated vs published, LinkedIn is self-reported), `referral_visit`, `story` (admin-approved; details need a second consent), `user.referralChannel`. One share UI: `app/ShareMoment.jsx` (moments: profile, booked, coffee, milestone, invite); cards at `/api/share-card`; links are `/s/<code>?src=<channel>&m=<moment>`. Achievements (`lib/rewards.js`) need friends who joined AND coffees had. Reports: `lib/growthLoop.js` on /admin/analytics; stories at /admin/stories.
- Location is city-only from `lib/cities.js` presets; `neighborhood` is stored equal to `city`. Never store coordinates.
- Kave 2.0: no referral gating. `lib/gate.js` still returns invite counts (for prompts) but `locked` is always false and `open` always true; discovery, names and requests are free. Match reasons come from `reasons()` in `lib/match.js` (real data only). Nav is an async server component with badge counts (pending = requests + proposals + intros; upcoming = future confirmed). Funnel events: signup_started (PostHog only, pre-login), signup_completed (Auth.js createUser), profile_started, profile_completed, discover_viewed, profile_opened, coffee_requested, match_created, coffee_proposed, coffee_confirmed, coffee_completed, referral_shared, referral_completed, written to `event` and forwarded to PostHog when NEXT_PUBLIC_POSTHOG_KEY is set (`lib/posthog.js`, optional NEXT_PUBLIC_POSTHOG_HOST).
- Founding 50 is retired: no badge, copy or award code remains. The `profile.foundingNo` column and `migrations/kave2.sql` are kept as historical data only. Referral credit set once at first `saveProfile` (`invitedBy`), never on update; no self-referral.
- Demo users have ids `demo-*`; exclude from all stats. Never delete production records except user-initiated `deleteAccount`.
- Emails: `sendMail` returns true/false. Marketing emails honor `optout` table and signed `/unsubscribe` link.
- Analytics: `track(userId, name)` into `event` (never throws).
- UI (2.1): navy #101b33 / cream #f5f0e4 / orange #e8590c, Young Serif headlines + Instrument Sans UI, one 8px radius, no shadows except menus, no emoji. One stylesheet, `app/globals.css`, with tokens at the top (type, spacing, radius). Buttons: default, `.primary`, `.accent` (one headline action), `.sm`. Cards: `.card` (+ `state-action|upcoming|waiting|past`), `.flat`. Shared `MemberCard` (Discover, People). Panel `.reasons` = "Why you two should meet". `.sticky.bleed` = action bar that docks above the mobile tab bar. `<Nav minimal />` while a profile is unfinished. Never put backdrop-filter/filter/transform on `nav` (it breaks the fixed mobile tab bar).

- Growth numbers: use views `complete_member` and `member_activity` (migrations/kave8-growth.sql) and `lib/growth.js`, never event counts. Source captured at first /profile load from cookies (`ref`, `circle`, `src` via /go/<source>).

## Commands
Build check: `DATABASE_URL=postgres://u:p@localhost/db AUTH_SECRET=x npx next build`
DB logic tests: `npm i --no-save @electric-sql/pglite && node tests/db.test.mjs`
Deploy: `npx vercel --prod` (project folder `kave-full-new\kave`; GitHub push is out of sync, do not push from old folder).

## Env (Vercel Production)
DATABASE_URL, AUTH_SECRET, GMAIL_USER, GMAIL_APP_PASSWORD, ADMIN_EMAIL, CRON_SECRET, UNLOCK_INVITES. Optional: NEXT_PUBLIC_POSTHOG_KEY, NEXT_PUBLIC_POSTHOG_HOST, APP_URL, MILESTONES, ANTHROPIC_API_KEY, AUTH_LINKEDIN_*, AUTH_GOOGLE_*.

## Security
Admin pages gate on `ADMIN_EMAIL`. Public share pages expose first name + headline only. 18+ required. Free plans only; no Supabase.
