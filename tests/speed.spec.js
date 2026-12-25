// Page speed: no script may block the first paint, and running them later must not change how the app starts.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("./fixtures");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

test("every app script is deferred, so the page can paint before they download", () => {
  const tags = [...html.matchAll(/<script\b[^>]*\bsrc=[^>]*>/g)].map((m) => m[0]);
  expect(tags.length).toBeGreaterThan(60);
  for (const t of tags) expect(t, t).toMatch(/\bdefer\b/);
  expect(html).not.toMatch(/<script\b(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>/);   // still no inline scripts
});

test("deferred scripts still run in order and the app starts cleanly", async ({ openApp }) => {
  const page = await openApp("laptop");
  const info = await page.evaluate(() => ({
    icons: document.querySelectorAll("#gridLayer .icon").length,
    ready: typeof render === "function" && typeof startProductTour === "function" && typeof AppManager === "object",
    state: document.readyState
  }));
  expect(info.ready).toBe(true);
  expect(info.icons).toBeGreaterThan(0);
  expect(info.state).toBe("complete");
});

test("the extension page build keeps its scripts after the app scripts", () => {
  const b = fs.readFileSync(path.join(__dirname, "..", "extension", "build.js"), "utf8");
  expect(b).toMatch(/<script defer src="ext\/ext-bridge\.js">/);
});
