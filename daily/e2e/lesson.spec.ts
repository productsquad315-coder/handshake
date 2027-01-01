import { expect, test, type Page } from "@playwright/test";

const LESSON = "/lesson/w1-d1/";

async function currentIndex(page: Page) {
  return Number(await page.getByTestId("current-slide").getAttribute("data-index"));
}

/** Real touch events through Chrome DevTools, so the app sees pointerType "touch". */
async function touchDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, opts: { steps?: number; release?: boolean } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const steps = opts.steps ?? 12;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= steps; i++) {
    const p = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] });
    await page.waitForTimeout(16);
  }
  if (opts.release !== false) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  return cdp;
}

async function openLesson(page: Page) {
  await page.goto(LESSON);
  await expect(page.getByTestId("current-slide")).toBeVisible();
}

test("opens on the hook", async ({ page }) => {
  await openLesson(page);
  expect(await currentIndex(page)).toBe(0);
  await expect(page.getByTestId("current-slide")).toContainText("milkshake");
  await expect(page.getByTestId("time-left")).toContainText("min left");
});

test("swipe follows the finger, then snaps", async ({ page }) => {
  await openLesson(page);
  const vp = page.viewportSize()!;
  const x = vp.width / 2;
  // Drag up 120px and hold: the slide should move with the finger.
  const cdp = await touchDrag(page, { x, y: vp.height * 0.7 }, { x, y: vp.height * 0.7 - 120 }, { release: false });
  const ty = await page.getByTestId("current-slide").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
  expect(ty).toBeLessThan(-100);
  expect(ty).toBeGreaterThan(-140);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  // 120px on a ~900px screen, slowly: past the 18% threshold? No: snaps to the next screen only if far or fast enough.
  await page.waitForTimeout(400);
  const afterSmall = await currentIndex(page);

  // A short, slow drag snaps back.
  await page.goto(LESSON);
  await touchDrag(page, { x, y: vp.height * 0.6 }, { x, y: vp.height * 0.6 - 40 }, { steps: 20 });
  await page.waitForTimeout(400);
  expect(await currentIndex(page)).toBe(afterSmall === 1 ? 1 : 0);
  const settled = await page.getByTestId("current-slide").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
  expect(Math.abs(settled)).toBeLessThan(1);

  // A long swipe up goes forward; a long swipe down goes back.
  const start = await currentIndex(page);
  await touchDrag(page, { x, y: vp.height * 0.8 }, { x, y: vp.height * 0.2 });
  await expect.poll(() => currentIndex(page)).toBe(start + 1);
  await touchDrag(page, { x, y: vp.height * 0.2 }, { x, y: vp.height * 0.8 });
  await expect.poll(() => currentIndex(page)).toBe(start);
});

test("tap right goes forward, tap left goes back", async ({ page }) => {
  await openLesson(page);
  const vp = page.viewportSize()!;
  await page.touchscreen.tap(vp.width * 0.6, vp.height * 0.5);
  await expect.poll(() => currentIndex(page)).toBe(1);
  await page.touchscreen.tap(vp.width * 0.6, vp.height * 0.5);
  await expect.poll(() => currentIndex(page)).toBe(2);
  await page.touchscreen.tap(vp.width * 0.15, vp.height * 0.5);
  await expect.poll(() => currentIndex(page)).toBe(1);
});

test("keyboard and the Next button work", async ({ page }) => {
  await openLesson(page);
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => currentIndex(page)).toBe(1);
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => currentIndex(page)).toBe(0);
  await page.getByRole("button", { name: "Next screen" }).click();
  await expect.poll(() => currentIndex(page)).toBe(1);
});

test("closing mid-lesson loses nothing", async ({ page }) => {
  await openLesson(page);
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
  await expect.poll(() => currentIndex(page)).toBe(6);
  await page.getByRole("button", { name: /Save/ }).click();
  await expect(page.getByRole("button", { name: /Save/ })).toHaveAttribute("aria-pressed", "true");

  // Leave the app entirely, then come back.
  await page.goto("about:blank");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Resume" })).toBeVisible();
  await page.getByRole("link", { name: "Resume" }).click();
  await expect.poll(() => currentIndex(page)).toBe(6);
  await expect(page.getByRole("button", { name: /Save/ })).toHaveAttribute("aria-pressed", "true");
});

test("a drill shows the reaction and why, and remembers the choice", async ({ page }) => {
  await openLesson(page);
  // Jump to the first drill with the keyboard.
  for (let i = 0; i < 120; i++) {
    if (await page.getByTestId("current-slide").getByText("Priya runs a dental clinic").isVisible()) break;
    await page.keyboard.press("ArrowDown");
  }
  const slide = page.getByTestId("current-slide");
  await slide.getByRole("button", { name: /Tell me about the last day/ }).click();
  await expect(slide).toContainText("Best choice.");
  await expect(slide).toContainText("Last Monday");
  const idx = await currentIndex(page);
  await page.reload();
  await expect.poll(() => currentIndex(page)).toBe(idx);
  await expect(page.getByTestId("current-slide")).toContainText("Best choice.");
});

test("Core ends with a clear stop", async ({ page }) => {
  await openLesson(page);
  for (let i = 0; i < 120; i++) {
    if (await page.getByTestId("current-slide").getByText("That's a full day.").isVisible()) break;
    await page.keyboard.press("ArrowDown");
  }
  await expect(page.getByTestId("current-slide")).toContainText("Core done");
  await page.getByRole("link", { name: "Finish for today" }).click();
  await expect(page.getByText("Core done. Today counts.")).toBeVisible();
});

test("works offline after the first visit", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Reload so the service worker controls the page.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto(LESSON);
  await expect(page.getByTestId("current-slide")).toContainText("milkshake");
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => currentIndex(page)).toBe(1);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ask about the past");
});

test.describe("small phone", () => {
  test.use({ viewport: { width: 360, height: 640 } });
  test("a long screen scrolls before the swipe moves on", async ({ page }) => {
    await openLesson(page);
    for (let i = 0; i < 150; i++) {
      if (await page.getByTestId("current-slide").getByText("Build a fact-or-opinion checker").isVisible()) break;
      await page.keyboard.press("ArrowDown");
    }
    const idx = await currentIndex(page);
    const screen = page.getByTestId("current-slide").locator(".screen");
    const overflow = await screen.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(overflow).toBeGreaterThan(0);
    const vp = page.viewportSize()!;
    await touchDrag(page, { x: vp.width / 2, y: vp.height * 0.7 }, { x: vp.width / 2, y: vp.height * 0.3 }, { steps: 20 });
    await page.waitForTimeout(300);
    // First drag scrolls the screen; we're still on it.
    expect(await currentIndex(page)).toBe(idx);
    expect(await screen.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    // Keep swiping: once at the bottom, it moves on.
    for (let i = 0; i < 4 && (await currentIndex(page)) === idx; i++) {
      await touchDrag(page, { x: vp.width / 2, y: vp.height * 0.8 }, { x: vp.width / 2, y: vp.height * 0.2 }, { steps: 10 });
      await page.waitForTimeout(300);
    }
    expect(await currentIndex(page)).toBe(idx + 1);
  });
});

test("weekend days open and are listed in the Library (draft build only)", async ({ page }) => {
  await page.goto("/library/");
  const weekends = page.getByText("Weekends");
  test.skip((await weekends.count()) === 0, "weekend days are not approved, so the production build hides them");
  await page.getByRole("link", { name: /Week 1 · Saturday/ }).click();
  await expect(page.getByTestId("current-slide")).toContainText("Saturday simulation");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("current-slide")).toContainText("The week in one call");
});
