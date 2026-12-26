// The "Switch" game: opens from Settings and the palette, plays by the rules, saves the best streak,
// is calm to start with, and offers itself (without taking over) when the browser goes offline.
const { test, expect } = require("./fixtures");

const open = async (page) => {
  await page.locator("#settingsBtn").click();
  await page.locator('#settingsTabs [data-tab="more"]').click();
  await page.locator("#playGameBtn").click();
  await expect(page.locator("#gameOverlay")).toBeVisible();
};
// Jump the game's clock to the exact moment the first ring meets the icon (offset: ms from the perfect moment), then tap.
const tapAt = async (page, offset = 0) => {
  await page.waitForFunction(() => gameRun && gameRun.rings.length && !gameRun.locked);
  await page.evaluate((o) => { const g = gameRun, r = GAME_ROUNDS[g.round]; gameClockOffset += (g.rings[0].t0 + r.dur + o) - gameNow(); }, offset);
  await page.keyboard.press("Space");
};
const lit = (page) => page.evaluate(() => gameRun.lit);

test("Play a game is in Settings > More and in the palette; the game opens as a dialog and closes with Esc, giving the focus back", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await expect(page.locator("#gameOverlay")).toHaveAttribute("role", "dialog");
  await expect(page.locator("#gameRound")).toHaveText("Round 1 · Calm");
  await page.keyboard.press("Escape");
  await expect(page.locator("#gameOverlay")).toBeHidden();
  expect(await page.evaluate(() => gameRun)).toBeNull();                        // nothing keeps running
  await page.keyboard.press("Control+k");
  await expect(page.locator(".cmdk-input")).toBeFocused();
  await page.keyboard.type("play a game");
  await expect(page.locator(".cmdk-row .cmdk-title").first()).toHaveText("Play a game");
  await page.keyboard.press("Enter");
  await expect(page.locator("#gameOverlay")).toBeVisible();
  await page.locator("#gameClose").click();
  await expect(page.locator("#gameOverlay")).toBeHidden();
});

test("good taps light the logo in order O N 3 6 9; five lit starts a faster round", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  expect(await lit(page)).toBe(0);
  await expect(page.locator("#gameOverlay")).not.toHaveClass(/game-on/);
  for (let i = 1; i <= 4; i++) {
    await tapAt(page);
    await expect.poll(() => lit(page)).toBe(i);
    await expect(page.locator("#gameOverlay .g-l.on")).toHaveCount(i);
  }
  await expect(page.locator("#gameOverlay")).toHaveClass(/game-on/);
  await tapAt(page);
  await expect(page.locator("#gameOverlay")).toHaveClass(/game-win/);
  await expect(page.locator("#gameRound")).toHaveText("Round 2 · Warm", { timeout: 4000 });
  expect(await lit(page)).toBe(0);
});

test("calm rounds cannot be lost: a stray early tap is ignored and a miss costs nothing", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await tapAt(page); await expect.poll(() => lit(page)).toBe(1);
  await page.waitForFunction(() => gameRun.rings.length === 1);
  await page.evaluate(() => { const g = gameRun; gameClockOffset += (g.rings[0].t0 + 100) - gameNow(); });      // ring just started
  await page.keyboard.press("Space");
  expect(await lit(page)).toBe(1);                                                                              // ignored
  await tapAt(page, -1000);                                                                                     // a clear miss
  await expect(page.locator("#gameOverlay")).toHaveClass(/game-miss/);
  expect(await lit(page)).toBe(1);
  expect(await page.evaluate(() => gameRun.round)).toBe(0);
});

test("in charged rounds a miss drops a letter, and two misses in a row ease back a round", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await page.evaluate(() => { const g = gameRun; g.round = 2; g.lit = 3; g.streak = 3; g.rings.slice().forEach(() => gameDropRing()); gameFill(); gameView(true); });
  await tapAt(page, -800);
  await expect.poll(() => lit(page)).toBe(2);
  expect(await page.evaluate(() => gameRun.streak)).toBe(0);
  await tapAt(page, -800);
  await expect.poll(() => page.evaluate(() => gameRun.round)).toBe(1);
  await expect(page.locator("#gameRound")).toHaveText("Round 2 · Warm");
  await expect(page.locator("#gameLive")).toContainText("Easing back");
});

test("the best streak is kept after closing and reloading, and the hint goes away after the first hit", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await expect(page.locator("#gameHint")).toBeVisible();
  await tapAt(page); await expect.poll(() => lit(page)).toBe(1);
  await tapAt(page); await expect.poll(() => lit(page)).toBe(2);
  await expect(page.locator("#gameHint")).toBeHidden();
  await expect(page.locator("#gameBest")).toHaveText("Best streak 2");
  await page.keyboard.press("Escape");
  await page.reload();
  await open(page);
  await expect(page.locator("#gameBest")).toHaveText("Best streak 2");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best)).toBe(2);
});

test("sound is off until switched on, and the choice is remembered", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await expect(page.locator("#gameSound")).toHaveText("Sound off");
  await expect(page.locator("#gameSound")).toHaveAttribute("aria-pressed", "false");
  await page.locator("#gameSound").click();
  await expect(page.locator("#gameSound")).toHaveText("Sound on");
  await page.keyboard.press("Escape"); await page.reload(); await open(page);
  await expect(page.locator("#gameSound")).toHaveText("Sound on");
});

test("going offline offers the game in a small card; Play opens it; coming back online says so", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  const card = page.locator("#gameOfflineCard");
  await expect(card).toBeVisible();
  await expect(page.locator("#fab")).toBeVisible();                           // it does not take over the page
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(card).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await card.getByRole("button", { name: "Play" }).click();
  await expect(page.locator("#gameOverlay")).toBeVisible();
  await expect(card).toBeHidden();
  await expect(page.locator("#gameOnline")).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator("#gameOnline")).toBeVisible();
  await page.getByRole("button", { name: "Back to your webtop" }).click();
  await expect(page.locator("#gameOverlay")).toBeHidden();
});

test("the offline card disappears by itself when the connection returns", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await expect(page.locator("#gameOfflineCard")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator("#gameOfflineCard")).toBeHidden();
});

for (const device of ["phone320", "phone390", "tablet", "laptop"]) {
  test(`the game fits the screen and its buttons are easy to hit on ${device}`, async ({ openApp }) => {
    const page = await openApp(device);
    await open(page);
    const v = page.viewportSize();
    const box = async (sel) => page.locator(sel).boundingBox();
    for (const sel of [".game-stage", ".game-word", "#gameClose", "#gameSound"]) {
      const b = await box(sel);
      expect(b.x, sel).toBeGreaterThanOrEqual(0); expect(b.x + b.width, sel).toBeLessThanOrEqual(v.width + 1);
      expect(b.y, sel).toBeGreaterThanOrEqual(0); expect(b.y + b.height, sel).toBeLessThanOrEqual(v.height + 1);
    }
    expect((await box("#gameClose")).height).toBeGreaterThanOrEqual(32);
    const noScroll = await page.evaluate(() => { const o = document.getElementById("gameOverlay"); return o.scrollWidth <= o.clientWidth + 1 && o.scrollHeight <= o.clientHeight + 1; });
    expect(noScroll).toBe(true);
  });
}

test("tapping or clicking anywhere on the game plays, and the game works with reduced motion", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.waitForFunction(() => gameRun.rings.length);
  await page.evaluate(() => { const g = gameRun, r = GAME_ROUNDS[g.round]; gameClockOffset += (g.rings[0].t0 + r.dur) - gameNow(); });
  await page.mouse.click(40, 400);                                           // far from the icon
  await expect.poll(() => lit(page)).toBe(1);
});
