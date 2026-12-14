import fs from "node:fs";
import { test, expect } from "@playwright/test";

const statePath = process.env.KAVE_E2E_STORAGE_STATE_PATH || "tests/e2e/.auth/member.json";
const hasMemberSession = fs.existsSync(statePath);

test.describe("authenticated member journey", () => {
  test.skip(!hasMemberSession, "Provide a dedicated Preview test account storage state to run authenticated journey tests.");
  test.use({ storageState: hasMemberSession ? statePath : undefined });

  test("member can move through profile, discovery, coffees and inbox", async ({ page }) => {
    const routes = [
      { path: "/profile", heading: null },
      { path: "/discover", heading: "Discover" },
      { path: "/matches", heading: "My Coffees" },
      { path: "/inbox", heading: "Your inbox" },
    ];

    for (const route of routes) {
      const response = await page.goto(route.path);
      expect(response?.status(), route.path).toBeLessThan(500);
      await expect(page.locator("main")).toBeVisible();
      if (route.heading) await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();
      expect(page.url()).not.toMatch(/\/login(?:\?|$)/);
    }
  });

  test("inbox empty state or conversation list is usable", async ({ page }) => {
    await page.goto("/inbox");
    await expect(page.getByRole("heading", { name: "Your inbox" })).toBeVisible();
    const empty = page.getByRole("heading", { name: /a little quiet in here/i });
    const list = page.locator(".inbox-list");
    await expect(empty.or(list)).toBeVisible();
    if (await list.isVisible()) await expect(list.locator("a.inbox-row").first()).toBeVisible();
  });

  test("authenticated pages fit the mobile viewport", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "Mobile viewport check");
    for (const path of ["/profile", "/discover", "/matches", "/inbox"]) {
      await page.goto(path);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        page: document.documentElement.scrollWidth,
      }));
      expect(dimensions.page, `Horizontal overflow on ${path}: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  });
});
