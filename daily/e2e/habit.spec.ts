import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const LESSON = "/lesson/w1-d1/";
const idx = async (page: Page) => Number(await page.getByTestId("current-slide").getAttribute("data-index"));

async function advanceUntil(page: Page, text: string, max = 120) {
  for (let i = 0; i < max; i++) {
    if (await page.getByTestId("current-slide").getByText(text).first().isVisible()) return;
    await page.keyboard.press("ArrowDown");
  }
  throw new Error(`never reached "${text}"`);
}

test("Use it → next day asks what happened → Progress shows it", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-05T10:00:00"));
  await page.goto(LESSON);
  await page.getByRole("button", { name: /Use it/ }).click();
  await expect(page.getByRole("status")).toContainText("When did this last happen?");
  await page.goto("/");
  await expect(page.getByText("Did you try it?")).toHaveCount(0); // same day: no follow-up yet

  await page.clock.setFixedTime(new Date("2027-01-06T08:30:00"));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Did you try it? What happened?" })).toBeVisible();
  await page.getByRole("button", { name: "Yes, I tried it" }).click();
  await page.getByText("Worked", { exact: true }).click();
  await page.getByLabel("What happened? What did they say?").fill("Asked a clinic owner about last Monday. She described 40 missed calls.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ask about the past"); // back to today's lesson

  await page.goto("/progress/");
  await expect(page.locator(".count")).toHaveText("1");
  await expect(page.getByText("40 missed calls")).toBeVisible();
  await expect(page.getByText("Worked")).toBeVisible();
});

test("'Not yet' asks again the following day", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-05T10:00:00"));
  await page.goto(LESSON);
  await page.getByRole("button", { name: /Use it/ }).click();
  await page.clock.setFixedTime(new Date("2027-01-06T09:00:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "Not yet, ask tomorrow" }).click();
  await expect(page.getByText("Did you try it?")).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2027-01-07T09:00:00"));
  await page.goto("/");
  await expect(page.getByText("Did you try it? What happened?")).toBeVisible();
});

test("finishing Core adds review cards; grading clears them", async ({ page }) => {
  await page.goto("/review/");
  await expect(page.getByText("Cards arrive here when you finish")).toBeVisible();
  await page.goto(LESSON);
  await advanceUntil(page, "That's a full day.");
  await page.goto("/");
  await page.goto("/review/");
  await expect(page.getByText("5 due")).toBeVisible();
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: /^Easy/ }).click();
  }
  await expect(page.getByRole("heading", { name: /Nothing due/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: /Nothing due/ })).toBeVisible();
  await page.goto("/");
  await expect(page.getByText(/review cards? due/)).toHaveCount(0);
});

test("track feed: fixed batch, double-tap saves, then it ends", async ({ page }) => {
  await page.goto("/library/");
  await page.getByRole("link", { name: /Sales/ }).first().click();
  await expect(page.getByRole("heading", { name: "Sales" })).toBeVisible();
  const posts = page.locator(".post[data-post-id]");
  await expect(posts).toHaveCount(10);
  // Double-tap the first post to save it.
  const first = posts.first();
  const box = (await first.locator(".post-meta").boundingBox())!;
  await page.touchscreen.tap(box.x + 20, box.y + 60);
  await page.touchscreen.tap(box.x + 20, box.y + 60);
  await expect(first.getByRole("button", { name: /Saved/ })).toBeVisible();
  // Scroll to the end: there is an end, and nothing loads after it.
  await page.getByTestId("feed-end").scrollIntoViewIfNeeded();
  await expect(page.getByText("You're caught up.")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(posts).toHaveCount(10);
  // The saved post shows in Review → Saved.
  await page.goto("/review/");
  await expect(page.locator(".saved-list li")).toHaveCount(1);
});

test("the next feed visit starts with posts you haven't seen", async ({ page }) => {
  await page.goto("/library/sales/");
  const firstId = await page.locator(".post[data-post-id]").first().getAttribute("data-post-id");
  for (const p of await page.locator(".post[data-post-id]").all()) {
    await p.scrollIntoViewIfNeeded();
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
  await page.reload();
  const again = await page.locator(".post[data-post-id]").first().getAttribute("data-post-id");
  expect(again).not.toBe(firstId);
});

test("notes persist on the phone", async ({ page }) => {
  await page.goto("/notes/");
  await page.getByRole("button", { name: "New note" }).click();
  await page.getByLabel("Source").fill("The Mom Test");
  await page.getByLabel("Idea in my words").fill("Ask what they did last time, not what they would do.");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Ask what they did last time")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ask what they did last time")).toBeVisible();
});

test("export a backup, then restore it on a fresh phone", async ({ page, browser }, info) => {
  await page.goto(LESSON);
  await expect(page.getByTestId("current-slide")).toBeVisible();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  await expect.poll(() => idx(page)).toBe(5);
  await page.getByRole("button", { name: /Save/ }).click();
  await page.goto("/progress/");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export backup" }).click()]);
  const file = info.outputPath("backup.json");
  await download.saveAs(file);
  expect(JSON.parse(fs.readFileSync(file, "utf8")).app).toBe("daily-founder-skills");

  const fresh = await browser.newContext({ ...info.project.use });
  const p2 = await fresh.newPage();
  await p2.goto("/");
  await expect(p2.getByRole("link", { name: "Start" })).toBeVisible();
  await p2.goto("/progress/");
  p2.once("dialog", (d) => d.accept());
  await p2.getByTestId("import-file").setInputFiles(file);
  await expect(p2.getByText("Backup restored.")).toBeVisible();
  await p2.goto("/");
  await p2.getByRole("link", { name: "Resume" }).click();
  await expect.poll(() => idx(p2)).toBe(5);
  await expect(p2.getByRole("button", { name: /Save/ })).toHaveAttribute("aria-pressed", "true");

  // A damaged file is refused and changes nothing.
  const bad = info.outputPath("bad.json");
  fs.writeFileSync(bad, "{}");
  await p2.goto("/progress/");
  await p2.getByTestId("import-file").setInputFiles(bad);
  await expect(p2.getByText("isn't a backup")).toBeVisible();
  await fresh.close();
});

test("feed, review and progress work offline", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  for (const [url, text] of [["/library/sales/", "Sales"], ["/review/", "Review"], ["/progress/", "Progress"], ["/notes/", "My notes"]]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(text);
  }
});
