// Service worker: versioned scripts/styles come from the cache; pages stay network-first; cloud/outside requests are untouched.
const base = require("@playwright/test");
const { expect } = base;
const fs = require("fs");
const path = require("path");
const test = base.test;

const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");

test("the worker only handles our own GET requests, and only caches versioned js/css first", () => {
  expect(sw).toMatch(/url\.origin !== self\.location\.origin\) return/);       // Supabase, Google, APIs: never touched
  expect(sw).toMatch(/req\.method !== "GET"\) return/);
  expect(sw).toMatch(/req\.mode !== "navigate" && url\.searchParams\.has\("v"\)/);
});

test("repeat visits load versioned files from the cache and still work offline", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ serviceWorkers: "allow" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(baseURL + "/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();                                   // now controlled by the worker, files get stored
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.reload();
  const cachedVersioned = await page.evaluate(async () => {
    const keys = await caches.keys();
    const c = await caches.open(keys[0]);
    return (await c.keys()).map((r) => r.url).filter((u) => /\.js\?v=[a-z0-9]+$/.test(u)).length;
  });
  expect(cachedVersioned).toBeGreaterThan(process.env.ON369_ROOT ? 0 : 50);   // one bundle when running on the built copy
  await context.setOffline(true);
  await page.reload();                                   // offline: HTML from the fallback, scripts from the cache
  await expect(page.locator("#fab")).toBeVisible();
  await context.setOffline(false);
  expect(errors).toEqual([]);
  await context.close();
});
