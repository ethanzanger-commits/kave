# Kave Preview browser tests

These tests are deliberately restricted to localhost and Vercel Preview hosts. The Playwright config blocks production domains.

## Run locally

```powershell
npm install --no-save --package-lock=false @playwright/test
npx playwright install chromium
$env:KAVE_E2E_BASE_URL = "https://YOUR-VERCEL-PREVIEW-URL"
npx playwright test
```

## Public checks

The public suite covers the landing page, email-code login entry point, public help/legal routes, mobile horizontal overflow, failed same-origin resources, navigation timing, and transferred bytes.

## Authenticated member journey

The member suite is skipped unless a dedicated test-account Playwright storage state exists at `tests/e2e/.auth/member.json` (or the path in `KAVE_E2E_STORAGE_STATE_PATH`). Do not use a personal account or production session. Use a disposable account on an isolated Preview database.

To enable the authenticated suite in GitHub Actions, add a repository Actions secret named `KAVE_E2E_STORAGE_STATE` containing the base64-encoded JSON Playwright storage state for that disposable Preview account. Optionally set `KAVE_E2E_BASE_URL` to the exact Preview URL. The workflow runs manually or on weekday mornings; it does not deploy or modify production.

The current authenticated checks validate access to Profile, Discover, My Coffees and Inbox, inbox rendering, and mobile layout. They do not create coffee requests or send messages; destructive or state-changing scenarios should only be added once a dedicated two-member Preview fixture can be reset between runs.

## Performance interpretation

The current browser performance test is a smoke budget, not a Lighthouse score or a substitute for field Core Web Vitals. It checks DOMContentLoaded, transferred resource bytes, and same-origin request failures on desktop and mobile Chromium.
