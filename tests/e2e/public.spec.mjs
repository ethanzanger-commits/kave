import { test, expect } from "@playwright/test";

test("homepage loads and presents the Kave proposition", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("main h1")).toContainText("Good people");
  await expect(page.getByRole("link", { name: /log in/i })).toBeVisible();
  await expect(page.getByText(/THE INTERNET'S CAFÉ/i)).toBeVisible();
});

test("login page exposes the email-code sign-in flow", async ({ page }) => {
  const response = await page.goto("/login");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.getByRole("heading", { name: /log in or join kave/i })).toBeVisible();
  await expect(page.getByText(/six-digit code/i)).toBeVisible();
  await expect(page.locator("input[type=email]")).toBeVisible();
});

test("public legal and help pages do not return server errors", async ({ page }) => {
  for (const path of ["/privacy", "/terms", "/contact", "/how-to"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(500);
    await expect(page.locator("body")).not.toContainText("Application error");
  }
});

test("mobile landing and login layouts do not overflow horizontally", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium", "Mobile viewport check");
  for (const path of ["/", "/login"]) {
    await page.goto(path);
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
    }));
    expect(dimensions.page, `Horizontal overflow on ${path}: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
});
