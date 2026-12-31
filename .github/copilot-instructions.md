# Kave repository instructions for coding agents

## Mandatory scope and release safety

- The active Kave 3.0 release-candidate branch is `kave-3-integration-2026-12-30`.
- Make Kave 3.0 changes on that branch. Do not create extra release branches or pull requests unless the repository owner explicitly asks.
- The existing release-validation pull request is PR #17, from `kave-3-integration-2026-12-30` to `main`. It is draft-only and must never be merged by an agent. Do not open another PR to `main`.
- Never commit to, push to, merge into, or change `main` or any production branch.
- Never deploy to production, promote a deployment, change production environment variables, or run production database migrations.
- Preview deployments and tests against isolated Preview resources are allowed.
- If the agent UI or task runner cannot select `kave-3-integration-2026-12-30` as the working branch, stop and report the limitation. Do not silently fall back to `main`.
- Do not add paid APIs, paid services, billing-enabled resources, or new third-party credentials. Stop and ask before any action that could incur a charge.
- Never print, copy into logs, or expose secrets, environment files, tokens, or personal data.

## Engineering rules

- Read the relevant code and existing tests before editing.
- Make the smallest safe change that solves the issue. Avoid unrelated refactors and scope creep.
- Preserve authentication, authorization, validation, rate limits, and privacy protections. Never weaken security to make a test pass.
- Do not run destructive operations or production database writes.
- Add or update tests for behavior changes. Run the relevant tests and the production build locally/CI where possible.
- Report exact commands and outcomes. Never claim a test, build, deployment, or manual QA passed unless its result was observed.
- Do not replace user-supplied brand or share assets with generated substitutes.
- For café discovery, let members choose their meeting location and open Google Maps; do not recommend specific cafés.

## Pull request and release reporting

- Keep all Kave 3.0 implementation commits on `kave-3-integration-2026-12-30`.
- PR #17 is the sole release-validation PR. Keep it draft and unmerged until the repository owner explicitly approves release.
- Include a concise summary, files changed, tests run with actual results, Preview URL/status if available, risks, and any manual QA still required.
- If the change needs a production secret, production data, a paid service, or a production action, leave it unimplemented and explain the blocker.
- Keep the release candidate and production deployment separate. The repository owner must explicitly approve any production release.
