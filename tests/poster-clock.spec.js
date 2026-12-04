// The Poster clock: hours:minutes in big numbers, the weekday just under it, the date along the bottom.
const { test, expect } = require("./fixtures");

async function posterAt(page, iso, opts = {}) {
  await page.evaluate(([iso, opts]) => {
    state.timeZone = "UTC"; state.timeFormat = opts.fmt || "24h";
    const w = addClockWidget(40, 120); w.clockStyle = "poster"; w.showDate = opts.showDate !== false; w.showSeconds = !!opts.seconds; save(); render();
  }, [iso, opts]);
  await page.clock.setFixedTime(new Date(iso));
  await page.evaluate(() => tickClock());
}
const poster = (page) => page.locator(".clk-poster").first();

test("Poster clock: time in big numbers, weekday below it, date at the bottom", async ({ openApp }) => {
  const page = await openApp("laptop");
  await posterAt(page, "2026-12-04T10:42:00Z");
  await expect(poster(page).locator(".p-hm")).toHaveText("10:42");
  await expect(poster(page).locator(".p-week")).toHaveText("Friday");
  await expect(poster(page).locator(".p-date")).toHaveText("DECEMBER 04, 2026");
  const r = await poster(page).evaluate((el) => { const b = (s) => el.querySelector(s).getBoundingClientRect(), root = el.getBoundingClientRect(); return { root: { t: root.top, b: root.bottom, l: root.left, r: root.right }, time: b(".p-hm"), week: b(".p-week"), date: b(".p-date") }; });
  expect(r.time.bottom, "weekday is below the time").toBeLessThanOrEqual(r.week.top + 2);
  expect(r.week.bottom, "date is below the weekday").toBeLessThanOrEqual(r.date.top + 8);
  expect(r.week.top - r.time.bottom, "the weekday starts below the time block").toBeGreaterThanOrEqual(-2);
  expect(r.date.bottom, "date is at the bottom").toBeGreaterThan(r.root.b - 40);
  expect(r.time.height, "the time is the biggest thing").toBeGreaterThan(r.date.height * 3);
  for (const k of ["time", "week", "date"]) { expect(r[k].left).toBeGreaterThanOrEqual(r.root.l - 1); expect(r[k].right).toBeLessThanOrEqual(r.root.r + 1); }   // nothing runs off the widget
  expect(await poster(page).locator(".p-month, .p-day").count()).toBe(0);
});

test("Poster clock: 12-hour time shows AM/PM small beside the numbers; seconds are optional; the date can be hidden", async ({ openApp }) => {
  const page = await openApp("laptop");
  await posterAt(page, "2026-12-04T15:07:00Z", { fmt: "12h" });
  await expect(poster(page).locator(".p-hm")).toHaveText("3:07");
  await expect(poster(page).locator(".p-ap")).toHaveText("PM");
  const sizes = await poster(page).evaluate((el) => [parseFloat(getComputedStyle(el.querySelector(".p-hm")).fontSize), parseFloat(getComputedStyle(el.querySelector(".p-ap")).fontSize)]);
  expect(sizes[0]).toBeGreaterThan(sizes[1] * 3);
  const w = await poster(page).evaluate((el) => { const t = el.querySelector(".p-time").getBoundingClientRect(), r = el.getBoundingClientRect(); return [t.left - r.left, r.right - t.right]; });
  expect(Math.abs(w[0] - w[1])).toBeLessThan(2);                                          // the time block is centred
  // seconds on
  await page.evaluate(() => { const w = state.icons.find((i) => i.kind === "clock"); w.showSeconds = true; save(); render(); });
  await page.evaluate(() => tickClock());
  await expect(poster(page).locator(".p-s")).toHaveText(/^\d\d$/);
  // date hidden: only the time stays
  await page.evaluate(() => { const w = state.icons.find((i) => i.kind === "clock"); w.showDate = false; save(); render(); });
  await page.evaluate(() => tickClock());
  await expect(poster(page).locator(".p-week")).toBeHidden();
  await expect(poster(page).locator(".p-date")).toBeHidden();
  await expect(poster(page).locator(".p-hm")).toBeVisible();
});

test("Poster clock follows the time zone and fits a small widget", async ({ openApp }) => {
  const page = await openApp("laptop");
  await posterAt(page, "2026-12-04T23:30:00Z");
  await page.evaluate(() => { state.timeZone = "Asia/Tokyo"; });
  await page.evaluate(() => tickClock());
  await expect(poster(page).locator(".p-hm")).toHaveText("08:30");
  await expect(poster(page).locator(".p-week")).toHaveText("Saturday");                    // already tomorrow in Tokyo
  await expect(poster(page).locator(".p-date")).toHaveText("DECEMBER 05, 2026");
  await page.evaluate(() => { const w = state.icons.find((i) => i.kind === "clock"); w.pw = 150; w.ph = 190; save(); render(); });
  await page.evaluate(() => tickClock());
  const fits = await poster(page).evaluate((el) => { const root = el.getBoundingClientRect(); return [".p-hm", ".p-week", ".p-date"].every((s) => { const b = el.querySelector(s).getBoundingClientRect(); return b.left >= root.left - 1 && b.right <= root.right + 1 && b.top >= root.top - 1 && b.bottom <= root.bottom + 1; }); });
  expect(fits).toBe(true);
});
