import { test, expect } from "@playwright/test";

test("investigation cites memory, compares baseline, and exposes raw logs", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".hypothesis h3").first()).toHaveText(
    "Database connection pool exhausted",
  );
  await expect(
    page.getByText("Restart all application pods", { exact: true }),
  ).toBeVisible();
  await page.locator(".hypothesis .citation").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Engineer marked: failed")).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("switch", { name: "Use incident memory" }).click();
  await expect(
    page.getByRole("heading", { name: "Upstream dependency degradation" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "A fresh pair of eyes" }),
  ).toBeVisible();
  await page.getByRole("switch", { name: "Use incident memory" }).click();
  await expect(page.locator(".hypothesis h3").first()).toHaveText(
    "Database connection pool exhausted",
  );
  await page.getByRole("tab", { name: /Raw logs/ }).click();
  await expect(
    page.getByText(/HikariPool-1 - Connection is not available/),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Activity", exact: true }).click();
  await expect(
    page.getByText("Incident received", { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Investigation", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "artifacts/workspace-desktop.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test("mobile layout fits, navigation and dialogs are accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".hypothesis h3").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "artifacts/workspace-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("button", { name: "Failure patterns", exact: true })
    .click();
  await expect(page.locator("h1")).toHaveText(
    "See the pattern. Break the cycle.",
  );
  await page.getByRole("button", { name: "New incident", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("records a lesson and recalls it for a related new alert", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New incident", exact: true }).click();
  await page.getByRole("button", { name: "Use example alert" }).click();
  await page.getByLabel("Incident title").fill("E2E payment pool timeout");
  await page.getByRole("button", { name: "Create & investigate" }).click();
  await expect(page.locator(".investigation-title h2")).toHaveText(
    "E2E payment pool timeout",
  );
  await expect(
    page.getByRole("button", { name: "Record outcome" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Record outcome" }).click();
  await page
    .getByLabel("Fix attempted")
    .fill("Release connections with the payment finalizer");
  await page
    .getByLabel("What happened?")
    .fill("Verified idle connection recovery and payment success rate.");
  await page.getByRole("button", { name: "Save to memory" }).click();
  await expect(
    page.getByRole("button", { name: "Remembered", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "New incident", exact: true }).click();
  await page.getByRole("button", { name: "Use example alert" }).click();
  await page.getByLabel("Incident title").fill("E2E related payment outage");
  await page.getByRole("button", { name: "Create & investigate" }).click();
  await expect(
    page
      .locator(".memory-list")
      .getByText("E2E payment pool timeout", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Release connections with the payment finalizer",
    }),
  ).toBeVisible();
});

test("history filters, memory search, patterns, evaluation, and keyboard search work", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".stats-grid")).toBeVisible();
  await page
    .getByRole("button", { name: "Incident history", exact: true })
    .click();
  await page.getByLabel("Filter by service").selectOption("auth-service");
  await expect(page.locator("tbody tr")).toHaveCount(9);
  await page.getByLabel("Search incidents").fill("certificate");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page
    .getByRole("button", { name: /Memory bank/ })
    .first()
    .click();
  await page.getByLabel("Search incidents").fill("nothing-matches-12345");
  await expect(
    page.getByRole("heading", { name: "No matching incidents" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Failure patterns", exact: true })
    .click();
  await page.getByRole("button", { name: "Find patterns" }).click();
  await expect(page.locator(".pattern-card")).toHaveCount(4);
  await page.getByRole("button", { name: "Evaluation", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "How to read these numbers" }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await page
    .getByRole("textbox", { name: "Search workspace" })
    .fill("INC-1001");
  await page.locator(".search-results>button").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
