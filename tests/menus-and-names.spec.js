// Menus: flyouts open when you point at them (several levels deep), the Add widget menu groups on369's own widgets,
// "Utility apps" is now "Generic On369 Apps", and the two on369 apps are featured in Discover Apps.
const { test, expect } = require("./fixtures");

const labels = (page) => page.locator(".ctx-menu").last().locator(".ctx-item").allTextContents().then((a) => a.map((t) => t.replace(/\s+/g, " ").trim()));
const menuCount = (page) => page.locator(".ctx-menu").count();
const rightClick = (page) => page.mouse.click(700, 600, { button: "right" });

test("flyouts open when you point at their parent, without clicking", async ({ openApp }) => {
  const page = await openApp("laptop");
  await rightClick(page);
  expect(await menuCount(page)).toBe(1);
  await page.locator(".ctx-item", { hasText: "Add widget" }).hover();
  await expect(page.locator(".ctx-menu")).toHaveCount(2);
  const sub = await labels(page);
  expect(sub.some((l) => l.startsWith("Generic On369 widgets"))).toBe(true);
  // pointing at another parent swaps the flyout
  await page.locator(".ctx-item", { hasText: "Sort by" }).hover();
  await expect.poll(async () => (await labels(page)).some((l) => l.startsWith("Name"))).toBe(true);
  await expect(page.locator(".ctx-menu")).toHaveCount(2);
  // pointing at an ordinary row closes the flyout
  await page.locator(".ctx-item", { hasText: "Refresh" }).hover();
  await expect(page.locator(".ctx-menu")).toHaveCount(1);
  // clicking a parent still works too
  await page.locator(".ctx-item", { hasText: "View" }).first().click();
  await expect(page.locator(".ctx-menu")).toHaveCount(2);
});

test("a flyout of a flyout keeps its parent open and sits beside it", async ({ openApp }) => {
  const page = await openApp("laptop");
  await rightClick(page);
  await page.locator(".ctx-item", { hasText: "Add widget" }).hover();
  await expect(page.locator(".ctx-menu")).toHaveCount(2);
  await page.locator(".ctx-menu").nth(1).locator(".ctx-item", { hasText: "App widgets" }).hover();
  await expect(page.locator(".ctx-menu")).toHaveCount(3);
  await page.locator(".ctx-menu").nth(2).locator(".ctx-item", { hasText: /^\s*Media\s*$/ }).hover();
  await expect(page.locator(".ctx-menu")).toHaveCount(4);
  const boxes = await page.locator(".ctx-menu").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; }));
  for (let i = 1; i < boxes.length; i++) {
    const prev = boxes[i - 1], me = boxes[i];
    expect(me.l >= prev.r - 14 || me.r <= prev.l + 14, "flyout " + i + " sits beside its parent (right, or left when there's no room)").toBe(true);
    expect(me.l).toBeGreaterThanOrEqual(0); expect(me.r).toBeLessThanOrEqual(1280); expect(me.t).toBeGreaterThanOrEqual(0); expect(me.b).toBeLessThanOrEqual(800);
  }
  await page.locator(".ctx-menu").nth(3).locator(".ctx-item", { hasText: "YouTube" }).click();
  await expect(page.locator(".ctx-menu")).toHaveCount(0);
  expect(await page.evaluate(() => state.icons.some((i) => i.tileType === "app-youtube"))).toBe(true);
  // an outside click closes everything
  await rightClick(page);
  await page.locator(".ctx-item", { hasText: "Add widget" }).hover();
  await expect(page.locator(".ctx-menu")).toHaveCount(2);
  await page.mouse.click(100, 300);
  await expect(page.locator(".ctx-menu")).toHaveCount(0);
});

test("Add widget: on369's own widgets are in one submenu, and the market tiles are only under App widgets", async ({ openApp }) => {
  const page = await openApp("laptop");
  for (const open of [
    async () => { await rightClick(page); await page.locator(".ctx-item", { hasText: "Add widget" }).click(); },
    async () => { await page.locator("#fab").click(); await page.locator(".ctx-item", { hasText: /^\s*Widget\s*$/ }).click(); },
  ]) {
    await open();
    const top = await labels(page);
    expect(top.some((l) => l.startsWith("Generic On369 widgets"))).toBe(true);
    expect(top.some((l) => l.startsWith("App widgets"))).toBe(true);                       // in both menus
    for (const gone of ["Clock", "Calendar", "To-do list", "Tasks", "Note", "Forecast", "Countdown", "Habits", "Headlines", "Market prices", "Market chart"]) expect(top.some((l) => l.startsWith(gone)), gone + " is no longer at the top").toBe(false);
    expect(top.some((l) => l.startsWith("Most used"))).toBe(true);
    await page.locator(".ctx-menu").last().locator(".ctx-item", { hasText: "Generic On369 widgets" }).click();
    const inside = (await labels(page)).map((l) => l.replace(/^\S+\s+/, ""));
    const want = ["Clock", "Calendar", "To-do", "Tasks", "Note", "Forecast", "Countdown", "Habits", "Headlines"];
    expect(inside.length).toBe(want.length);
    want.forEach((n, i) => expect(inside[i].startsWith(n), "item " + i + " should be " + n + ", got " + inside[i]).toBe(true));
    expect(inside.some((l) => /Market/.test(l))).toBe(false);
    await page.keyboard.press("Escape"); await page.mouse.click(100, 300);
  }
  await rightClick(page); await page.locator(".ctx-item", { hasText: "Add widget" }).click();
  await page.locator(".ctx-menu").last().locator(".ctx-item", { hasText: "App widgets" }).click();
  await page.locator(".ctx-menu").last().locator(".ctx-item", { hasText: /^\s*Finance\s*$/ }).click();
  const fin = await labels(page);
  expect(fin.some((l) => l.includes("TradingView: prices"))).toBe(true);
  expect(fin.some((l) => l.includes("CoinGecko"))).toBe(true);
});

test("Generic On369 widgets still adds each widget", async ({ openApp }) => {
  const page = await openApp("laptop");
  const add = async (name) => { await rightClick(page); await page.locator(".ctx-item", { hasText: "Add widget" }).click(); await page.locator(".ctx-item", { hasText: "Generic On369 widgets" }).click(); await page.locator(".ctx-menu").last().locator(".ctx-item", { hasText: name }).first().click(); await page.keyboard.press("Escape"); };
  await add("Clock"); await add("Calendar"); await add("Note"); await add("Habits");
  const kinds = await page.evaluate(() => state.icons.filter((i) => i.type === "widget").map((i) => i.kind + ":" + (i.tileType || "")));
  expect(kinds.length).toBe(4);
  expect(kinds.filter((k) => k.startsWith("tile:")).sort()).toEqual(["tile:habits", "tile:note"]);
});

test("Utility apps is now called Generic On369 Apps in the menus, the palette and the picker", async ({ openApp }) => {
  const page = await openApp("laptop");
  await rightClick(page);
  let l = await labels(page);
  expect(l.some((x) => x.startsWith("Generic On369 Apps"))).toBe(true); expect(l.some((x) => /Utility/i.test(x))).toBe(false);
  await page.locator(".ctx-item", { hasText: "Generic On369 Apps" }).click();
  await expect(page.locator("#appPickerTitle")).toHaveText("Add Generic On369 App");
  await page.keyboard.press("Escape");
  await page.locator("#fab").click();
  l = await labels(page);
  expect(l.some((x) => x.startsWith("Generic On369 Apps"))).toBe(true); expect(l.some((x) => /Utility/i.test(x))).toBe(false);
  await page.keyboard.press("Escape");
  // the picker lists on369's own simple apps, not the Discover window
  await page.evaluate(() => openAppPicker(null));
  const names = await page.locator("#appPickerList").innerText();
  expect(names.length).toBeGreaterThan(5);
  expect(names).not.toContain("Discover Apps");
});

test("Discover Apps: Featured includes Pencraft and Beartly, and the on369 category has its new name", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.locator("#discoverBtn").click();
  await expect(page.locator(".wap-inline")).toBeVisible();
  const featured = await page.locator(".wap-inline .wap-card b").allTextContents();
  expect(featured).toEqual(expect.arrayContaining(["Pencraft Notes", "Beartly UI Builder", "Google Docs"]));
  await page.locator(".wap-inline .wap-pill", { hasText: "Other Apps made by On369" }).click();
  const mine = await page.locator(".wap-inline .wap-card b").allTextContents();
  expect(mine).toEqual(expect.arrayContaining(["Pencraft Notes", "Beartly UI Builder"]));
  expect(await page.evaluate(() => CATEGORY_LABELS.on369)).toBe("Other Apps made by On369");
  expect(await page.locator(".wap-inline .wap-pill", { hasText: "Other on369 Apps" }).count()).toBe(0);
});
