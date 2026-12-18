// The first-visit tour, the two hands-on tutorials and the quick tips (js/ui/tour.js).
const { test, expect, press } = require("./fixtures");

const KEY = "on369_onboarding_v1";
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "null"), KEY);
const count = (page) => page.evaluate(() => state.icons.length);

test("a first-time visitor sees the intro tour once; finishing it is remembered", async ({ openApp }) => {
  const page = await openApp("laptop", { tour: true });
  const pop = page.locator(".tour-pop");
  await expect(pop).toBeVisible();
  await expect(pop).toContainText("Welcome to your webtop");
  for (let i = 0; i < 4; i++) await pop.getByRole("button", { name: "Next" }).click();
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(pop).toHaveCount(0);
  expect((await stored(page)).tours.introduction).toBe("completed");
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.locator(".tour-pop")).toHaveCount(0);   // a returning visitor is left alone
});

test("closing the intro (X or Escape) is remembered and never forced again", async ({ openApp }) => {
  const page = await openApp("laptop", { tour: true });
  await expect(page.locator(".tour-pop")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".tour-pop")).toHaveCount(0);
  expect((await stored(page)).tours.introduction).toBe("dismissed");
  await page.reload(); await page.waitForTimeout(1500);
  await expect(page.locator(".tour-pop")).toHaveCount(0);
});

test("the intro can be replayed from Help & tutorials, and only one tour runs at a time", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.locator("#settingsBtn").click();
  await page.locator('#settingsTabs [data-tab="more"]').click();
  await page.locator('[data-tour="help-trigger"]').click();
  await page.getByRole("menuitem", { name: /Replay the tour/ }).click();
  await expect(page.locator(".tour-pop")).toContainText("Welcome");
  await page.evaluate(() => { startTutorial("organizeDesktop"); startProductTour(); });
  await expect(page.locator(".tour-root")).toHaveCount(1);
});

test("Add your first website: moves on only when the site is really added", async ({ openApp }) => {
  const page = await openApp("laptop");
  const before = await count(page);
  await page.evaluate(() => startTutorial("addWebsite"));
  const pop = page.locator(".tour-pop");
  await expect(pop).toContainText("Open the add menu");
  await page.locator("#fab").click();
  await page.getByRole("menuitem", { name: /Add New App/ }).click();
  await expect(pop).toContainText("Type a web address");
  const next = pop.getByRole("button", { name: "Next" });
  await expect(next).toBeDisabled();                       // nothing typed yet
  await page.locator("#itemUrl").fill("wikipedia.org");
  await expect(next).toBeEnabled();
  await next.click();
  await expect(pop).toContainText("Save it");
  await page.locator("#itemUrl").fill("");                 // a failed save must not advance
  await page.locator("#itemSave").click();
  await expect(pop).toContainText("Save it");
  expect(await count(page)).toBe(before);
  await page.locator("#itemUrl").fill("wikipedia.org");
  await page.locator("#itemSave").click();
  await expect(pop).toContainText("Your website is here");
  expect(await count(page)).toBe(before + 1);              // exactly one new icon
  await pop.getByRole("button", { name: "Finish" }).click();
  expect((await stored(page)).tours.addWebsite).toBe("completed");
});

test("Organize your desktop: advances only after the folder exists, with no duplicates", async ({ openApp }) => {
  const page = await openApp("laptop");
  const before = await count(page);
  await page.evaluate(() => startTutorial("organizeDesktop"));
  const pop = page.locator(".tour-pop");
  await page.locator("#fab").click();
  await page.getByRole("menuitem", { name: /^Folder/ }).click();
  await expect(pop).toContainText("Name your folder");
  await page.locator("#itemLabel").fill("Work");
  await pop.getByRole("button", { name: "Next" }).click();
  await page.locator("#itemSave").click();
  await expect(pop).toContainText("Your folder is ready");
  expect(await count(page)).toBe(before + 1);
  await pop.getByRole("button", { name: "Finish" }).click();
  expect((await stored(page)).tours.organizeDesktop).toBe("completed");
});

test("a tutorial can be left at any point; it is not marked completed and nothing is added", async ({ openApp }) => {
  const page = await openApp("laptop");
  const before = await count(page);
  await page.evaluate(() => startTutorial("addWebsite"));
  await page.locator("#fab").click();
  await page.getByRole("menuitem", { name: /Add New App/ }).click();
  await page.locator(".tour-x").click();
  await expect(page.locator(".tour-pop")).toHaveCount(0);
  expect((await stored(page)).tours.addWebsite).toBe("dismissed");
  expect(await count(page)).toBe(before);
  await page.locator("#itemCancel").click();                 // the desktop is fully usable afterwards
});

test("closing the form during a tutorial sends it back to the first step", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => startTutorial("addWebsite"));
  await page.locator("#fab").click();
  await page.getByRole("menuitem", { name: /Add New App/ }).click();
  await expect(page.locator(".tour-pop")).toContainText("Type a web address");
  await page.locator("#itemCancel").click();
  await expect(page.locator(".tour-pop")).toContainText("Open the add menu");
});

test("quick tips open from the Help menu, a missing target does not crash, unknown names are ignored", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => showFeatureHint("widgets"));
  await expect(page.locator(".tour-pop")).toContainText("Widgets");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.locator(".tour-pop")).toHaveCount(0);
  await page.evaluate(() => { document.getElementById("discoverBtn").style.display = "none"; showFeatureHint("discover"); });
  await expect(page.locator(".tour-pop")).toBeVisible();     // shown in the middle instead
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => startTutorial("nope"))).toBe(false);
});

test("reset puts every tour back to not started", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => resetOnboarding());
  expect(await stored(page)).toBeNull();
});

test("a blocked localStorage does not break the app or force the tour", async ({ openApp }) => {
  const page = await openApp("laptop", { tour: true, context: {} });
  await page.keyboard.press("Escape");
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("blocked"); }; });
  await page.evaluate(() => startProductTour());
  await expect(page.locator(".tour-pop")).toBeVisible();
  await page.keyboard.press("Escape");
});

for (const device of ["phone390", "tablet", "laptop"]) {
  test(`the tour stays on screen and covers nothing important on ${device}`, async ({ openApp }) => {
    const page = await openApp(device);
    await page.evaluate(() => startProductTour());
    const pop = page.locator(".tour-pop");
    for (let i = 0; i < 5; i++) {
      await expect(pop).toBeVisible();
      const b = await pop.boundingBox(), v = page.viewportSize();
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(v.width + 1); expect(b.y + b.height).toBeLessThanOrEqual(v.height + 1);
      const btn = pop.locator(".tour-btn.primary");
      if (i < 4 && await btn.isVisible()) await btn.click(); else break;
    }
    await page.keyboard.press("Escape");
  });
}

test("the tour works in light and dark themes", async ({ openApp }) => {
  const page = await openApp("laptop");
  for (const mode of ["light", "dark"]) {
    await page.evaluate((m) => { document.documentElement.dataset.mode = m; startProductTour(); }, mode);
    const c = await page.locator(".tour-pop").evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(c).not.toBe("rgba(0, 0, 0, 0)");
    await page.keyboard.press("Escape");
  }
});
