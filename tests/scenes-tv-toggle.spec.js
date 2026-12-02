// 1. Scenes: save the current look, switch with one click (Settings, right-click menu, Ctrl+K), keep across reloads.
// 2. TradingView tiles: the quick sun/moon button flips dark/light.
const { test, expect } = require("./fixtures");

const look = (page) => page.evaluate(() => ({ theme: state.theme, font: state.fontFamily, fs: state.fontScale, is: state.iconScale, hide: state.hideIcons, wt: state.activeWebtop, attr: document.documentElement.getAttribute("data-theme") }));
const openLook = async (page) => { await page.locator("#settingsBtn").click(); await expect(page.locator("#settingsPop")).toHaveClass(/open/); };

test("a scene saves the current look and one click brings it back", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openLook(page);
  await expect(page.locator("#sceneList .row-sub")).toBeVisible();                 // empty-state hint
  await page.evaluate(() => { state.theme = "daylight"; state.fontScale = 1.2; state.iconScale = 0.8; applyAppearance(); applyIconScale(); });
  await page.locator("#sceneName").fill("Bright");
  await page.locator("#sceneSaveBtn").click();
  await expect(page.locator("#sceneList .scene-chip")).toHaveCount(1);
  await expect(page.locator("#sceneList .scene-chip.active")).toHaveCount(1);       // it matches what is showing
  await page.evaluate(() => { state.theme = "dune"; state.fontScale = 1; state.iconScale = 1; applyAppearance(); applyIconScale(); });
  await page.locator("#sceneList .scene-go").click();
  expect(await look(page)).toMatchObject({ theme: "daylight", fs: 1.2, is: 0.8, attr: "daylight" });
  await expect(page.locator("#sceneList .scene-chip.active")).toHaveCount(1);
});

test("saving under an existing name updates it; the list is capped; a scene can be deleted", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openLook(page);
  const save = async (name) => { await page.locator("#sceneName").fill(name); await page.locator("#sceneSaveBtn").click(); };
  await save("One"); await page.evaluate(() => { state.theme = "graphite"; applyAppearance(); });
  await save("one");
  expect(await page.evaluate(() => state.scenes.map((s) => [s.name, s.theme]))).toEqual([["one", "graphite"]]);
  for (let i = 0; i < 14; i++) await save("S" + i);
  expect(await page.evaluate(() => state.scenes.length)).toBe(12);
  await page.locator('#sceneList .scene-x').first().click();
  expect(await page.evaluate(() => state.scenes.length)).toBe(11);
});

test("scenes come back after a reload", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => { state.theme = "noctis"; sceneSaveCurrent("Night"); });
  await page.waitForTimeout(400);
  await page.reload();
  await page.waitForFunction(() => typeof state !== "undefined" && state.icons && state.icons.length);
  expect(await page.evaluate(() => state.scenes.map((s) => [s.name, s.theme]))).toEqual([["Night", "noctis"]]);
});

test("a scene also switches webtop, and the right-click menu and Ctrl+K list it", async ({ openApp }) => {
  const page = await openApp("laptop");
  const second = await page.evaluate(() => { const id = addWebtop("Second", "\u2B50"); renderWebtopTabs(); save(); return id; });
  await page.evaluate((id) => { switchWebtop(id); state.theme = "dune"; applyAppearance(); sceneSaveCurrent("Evening"); }, second);
  await page.evaluate(() => { switchWebtop("main"); state.theme = "verdant"; applyAppearance(); });
  expect((await look(page)).wt).toBe("main");
  // right-click menu
  await page.mouse.click(700, 600, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Scenes" }).click();
  await page.locator(".ctx-item", { hasText: "Evening" }).click();
  expect(await look(page)).toMatchObject({ theme: "dune", wt: second });
  // Ctrl+K
  await page.evaluate(() => { state.theme = "verdant"; applyAppearance(); });
  await page.keyboard.press("Control+k");
  await page.locator(".cmdk-input").fill("evening");
  await expect.poll(() => page.evaluate(() => cmdkRows[0] && cmdkRows[0].title)).toBe("Scene: Evening");
  await page.keyboard.press("Enter");
  expect((await look(page)).theme).toBe("dune");
});

test("scene names are shown as text, and damaged saved scenes are cleaned up", async ({ openApp }) => {
  const page = await openApp("laptop");
  const clean = await page.evaluate(() => normalizeScenes([{ id: "a", name: "<img src=x onerror=alert(1)>", theme: "nope", fontScale: 99, iconScale: "x" }, { id: "a", name: "dup" }, null, 5]));
  expect(clean.length).toBe(1);
  expect(clean[0]).toMatchObject({ theme: "verdant", fontScale: 1.5, iconScale: 1, fontFamily: "default" });
  await page.evaluate((c) => { state.scenes = c; }, clean);
  await page.mouse.click(700, 600, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Scenes" }).click();
  expect(await page.locator(".ctx-menu img").count()).toBe(0);
});

/* ---------- TradingView quick toggle ---------- */
const stubTV = (page) => page.context().route("https://s3.tradingview.com/**", (r) => r.fulfill({ status: 200, contentType: "application/javascript",
  body: "window.__tvLoads = (window.__tvLoads || 0) + 1; (window.__tvCfg = window.__tvCfg || []).push(JSON.parse(document.currentScript.textContent));" }));
const loads = (page) => page.evaluate(() => window.__tvLoads || 0);

test("the sun/moon button on a TradingView tile flips dark and light and remembers it", async ({ openApp }) => {
  const page = await openApp("laptop"); await stubTV(page);
  const boardId = await page.evaluate(() => { state.icons.length = 0; const b = makeBoard({ id: "t", name: "Test", cols: 8, tiles: [["tvchart", 0, 0, 4, 3, { mode: "quotes" }]] }); state.icons.push(b); save(); render(); return b.id; });
  await expect.poll(() => loads(page)).toBe(1);
  const wasDark = await page.evaluate(() => window.__tvCfg[0].colorTheme === "dark");
  await page.locator("#tvLayer .tv-host").hover();
  const btn = page.locator("#tvLayer .tv-theme-btn");
  await expect(btn).toBeVisible();
  await btn.click();
  await expect.poll(() => loads(page)).toBe(2);
  const cfg = await page.evaluate(() => window.__tvCfg.at(-1));
  expect(cfg.colorTheme).toBe(wasDark ? "light" : "dark");
  expect(cfg.isTransparent).toBe(false);                                            // now a fixed colour, no longer "match on369"
  expect(await page.evaluate((id) => state.icons.find((x) => x.id === id).tiles[0].p.theme, boardId)).toBe(wasDark ? "light" : "dark");
  await page.locator("#tvLayer .tv-host").hover();
  await page.locator("#tvLayer .tv-theme-btn").click();                             // and back again
  await expect.poll(() => loads(page)).toBe(3);
  expect((await page.evaluate(() => window.__tvCfg.at(-1))).colorTheme).toBe(wasDark ? "dark" : "light");
  expect(await page.locator("#tvLayer .tv-theme-btn").count()).toBe(1);             // one button, not piling up
});
