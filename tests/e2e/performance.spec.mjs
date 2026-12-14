import { test, expect } from "@playwright/test";

test("homepage meets basic navigation and transfer budgets", async ({ page }, testInfo) => {
  const baseURL = testInfo.project.use.baseURL || process.env.KAVE_E2E_BASE_URL || "https://kave-git-kave-3-member-redesign-ezs-treet-industries.vercel.app";
  const origin = new URL(baseURL).origin;
  const failedSameOrigin = [];
  page.on("requestfailed", (request) => {
    if (new URL(request.url()).origin === origin) {
      failedSameOrigin.push({ url: request.url(), error: request.failure()?.errorText });
    }
  });

  const started = Date.now();
  const response = await page.goto("/", { waitUntil: "domcontentloaded" });
  const domContentLoadedMs = Date.now() - started;
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("main h1")).toContainText("Good people");

  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    return {
      domContentLoaded: nav?.domContentLoadedEventEnd || 0,
      load: nav?.loadEventEnd || 0,
      transferBytes: resources.reduce((sum, item) => sum + (item.transferSize || 0), 0),
    };
  });

  expect(domContentLoadedMs, "Homepage DOMContentLoaded should stay below 6 seconds").toBeLessThan(6000);
  expect(metrics.transferBytes, "Homepage transferred more than 4 MB").toBeLessThan(4 * 1024 * 1024);
  expect(failedSameOrigin, "Same-origin resources failed to load").toEqual([]);
});
