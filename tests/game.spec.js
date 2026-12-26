// Games: the shared Games screen, "369" and "Pairs". They are calm to start with, they save the best score,
// they are offered (not forced) when the browser goes offline, and they fit every screen.
const { test, expect } = require("./fixtures");

const openGames = async (page) => {
  await page.locator("#settingsBtn").click();
  await page.locator('#settingsTabs [data-tab="more"]').click();
  await page.locator("#playGameBtn").click();
  await expect(page.locator("#gameOverlay")).toBeVisible();
};
const play369 = async (page) => { await openGames(page); await page.locator('.gm-card[data-id="369"]').click(); await expect(page.locator("#g3Card")).toBeVisible(); };
const playPairs = async (page) => { await openGames(page); await page.locator('.gm-card[data-id="pairs"]').click(); await expect(page.locator("#gpGrid")).toBeVisible(); };
// Make 369 show a chosen number right now, then (optionally) tap.
const show = async (page, n) => {
  await page.evaluate((n) => { g3.n = n - 1; g3.showing = false; g3.nextAt = 0; }, n);
  await page.waitForFunction((n) => g3 && g3.showing && g3.n === n, n);
};
const tap = (page) => page.keyboard.press("Space");
const g3get = (page, k) => page.evaluate((k) => g3[k], k);

test("Games is in Settings > More; the Games screen shows 369 and Pairs; the logo flips; Esc closes and the focus returns", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await expect(page.locator("#gameOverlay")).toHaveAttribute("role", "dialog");
  await expect(page.locator("#gameTitle")).toHaveText("Games");
  await expect(page.locator(".gm-card .gm-name")).toHaveText(["369", "Pairs"]);
  await expect(page.locator("#gameCoin")).not.toHaveClass(/up/);
  await page.locator("#gameCoin").click();
  await expect(page.locator("#gameCoin")).toHaveClass(/up/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#gameOverlay")).toBeHidden();
  await expect(page.locator("#settingsBtn")).toBeFocused();
});

test("the palette opens Games, 369 and Pairs directly", async ({ openApp }) => {
  const page = await openApp("laptop");
  for (const [query, expectIn] of [["play 369", "#g3Card"], ["play pairs", "#gpGrid"], ["games", ".gm-list"]]) {
    await page.keyboard.press("Control+k");
    await expect(page.locator(".cmdk-input")).toBeFocused();
    await page.keyboard.type(query);
    await page.keyboard.press("Enter");
    await expect(page.locator(expectIn)).toBeVisible();
    await page.locator("#gameClose").click();
    await expect(page.locator("#gameOverlay")).toBeHidden();
  }
});

test("back goes to the Games screen, Esc in a game goes back too, and nothing keeps running after closing", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await expect(page.locator("#gameMenuBtn")).toBeVisible();
  await page.locator("#gameMenuBtn").click();
  await expect(page.locator(".gm-list")).toBeVisible();
  expect(await page.evaluate(() => g3)).toBeNull();
  await page.locator('.gm-card[data-id="pairs"]').click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".gm-list")).toBeVisible();
  expect(await page.evaluate(() => gp)).toBeNull();
  await page.locator('.gm-card[data-id="369"]').click();
  await expect(page.locator("#g3Card")).toBeVisible();
  await page.locator("#gameClose").click();
  expect(await page.evaluate(() => [gameRun, g3, gp])).toEqual([null, null, null]);
});

test("369: a right tap on 3, 6, 9, 13, 16 flips the card, lights O N 3 6 9 in order, and starts a faster round", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await expect(page.locator("#gameTitle")).toHaveText("Round 1 · Calm");
  let i = 0;
  for (const n of [3, 6, 9, 13]) {
    await show(page, n); await tap(page); i++;
    await expect(page.locator("#g3Card")).toHaveClass(/up/);
    await expect(page.locator(".game-word .g-l.on")).toHaveCount(i);
    expect(await g3get(page, "lit")).toBe(i);
  }
  await show(page, 16); await tap(page);
  await expect(page.locator("#gameOverlay")).toHaveClass(/game-win/);
  await expect(page.locator("#gameTitle")).toHaveText("Round 2 · Warm", { timeout: 4000 });
  expect(await g3get(page, "lit")).toBe(0);
});

test("369: other numbers pass quietly, but tapping one is a miss that costs nothing in calm rounds", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await show(page, 3); await tap(page);
  expect(await g3get(page, "lit")).toBe(1);
  await show(page, 4);
  await page.evaluate(() => { gameClockOffset += 5000; });                      // let 4 pass
  await page.waitForFunction(() => !g3.showing || g3.n !== 4);
  expect(await g3get(page, "misses")).toBe(0);
  await show(page, 5); await tap(page);                                         // 5 has no 3, 6 or 9
  await expect(page.locator("#g3Card")).toHaveClass(/g3-miss/);
  expect(await g3get(page, "lit")).toBe(1);
  expect(await g3get(page, "round")).toBe(0);
});

test("369: missing a 3, 6 or 9 is a miss; in Charged rounds it drops a letter, and two in a row ease back", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await page.evaluate(() => { g3.round = 2; g3.lit = 3; g3.streak = 3; });
  await show(page, 13);
  await page.evaluate(() => { gameClockOffset += 5000; });                      // let 13 pass
  await page.waitForFunction(() => g3.lit === 2);
  expect(await g3get(page, "streak")).toBe(0);
  await show(page, 16);
  await page.evaluate(() => { gameClockOffset += 5000; });
  await page.waitForFunction(() => g3.round === 1);
  await expect(page.locator("#gameTitle")).toHaveText("Round 2 · Warm");
  await expect(page.locator("#gameLive")).toContainText("Easing back");
});

test("369: the best streak is kept, shown on the Games screen and survives a reload; the hint goes after the first hit", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await expect(page.locator("#g3Hint")).toBeVisible();
  await show(page, 3); await tap(page);
  await show(page, 6); await tap(page);
  await expect(page.locator("#g3Hint")).toBeHidden();
  await expect(page.locator("#gameBestEl")).toHaveText("Best 2");
  await page.keyboard.press("Escape");
  await expect(page.locator('.gm-card[data-id="369"] .gm-best')).toHaveText("Best streak 2");
  await page.reload();
  await openGames(page);
  await expect(page.locator('.gm-card[data-id="369"] .gm-best')).toHaveText("Best streak 2");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best["369"])).toBe(2);
});

test("Pairs: starts with 6 cards; a match stays lit, a mismatch flips back, and no card can be flipped twice", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  await expect(page.locator(".gp-card")).toHaveCount(6);
  const syms = await page.evaluate(() => gp.cards.map((c) => c.sym));
  const a = syms.indexOf(syms[0]), b = syms.lastIndexOf(syms[0]);
  const other = syms.findIndex((s) => s !== syms[0]);
  await page.locator(".gp-card").nth(other).click();
  await page.locator(".gp-card").nth(other).click();                           // same card again: ignored
  expect(await page.evaluate(() => gp.moves)).toBe(0);
  await page.locator(".gp-card").nth(a === other ? b : a).click();
  await expect(page.locator(".gp-card.up")).toHaveCount(2);
  await expect(page.locator(".gp-card.up")).toHaveCount(0, { timeout: 3000 });  // the wrong pair flipped back
  expect(await page.evaluate(() => gp.moves)).toBe(1);
  await page.locator(".gp-card").nth(a).click(); await page.locator(".gp-card").nth(b).click();
  await expect(page.locator(".gp-card.done")).toHaveCount(2);
  await expect(page.locator(".gp-card.done").first()).toHaveAttribute("aria-label", /matched/);
});

test("Pairs: finishing a level shows stars, saves the best level and deals a bigger level", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  const syms = await page.evaluate(() => gp.cards.map((c) => c.sym));
  for (const s of [...new Set(syms)]) {
    const [x, y] = syms.map((v, i) => (v === s ? i : -1)).filter((i) => i >= 0);
    await page.locator(".gp-card").nth(x).click(); await page.locator(".gp-card").nth(y).click();
  }
  await expect(page.locator("#gpStatus")).toHaveText(/Level 1 done\s+★★★/);         // 3 moves for 3 pairs
  await expect(page.locator(".gp-card")).toHaveCount(8, { timeout: 4500 });           // level 2 has 4 pairs
  await expect(page.locator("#gameTitle")).toContainText("Level 2");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best.pairs)).toBe(1);
  await page.keyboard.press("Escape");
  await expect(page.locator('.gm-card[data-id="pairs"] .gm-best')).toHaveText("Best level 1");
});

test("sound is off until switched on, and the choice is remembered", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await expect(page.locator("#gameSound")).toHaveText("Sound off");
  await expect(page.locator("#gameSound")).toHaveAttribute("aria-pressed", "false");
  await page.locator("#gameSound").click();
  await expect(page.locator("#gameSound")).toHaveText("Sound on");
  await page.keyboard.press("Escape"); await page.reload(); await openGames(page);
  await expect(page.locator("#gameSound")).toHaveText("Sound on");
});

test("saved game data that was tampered with is ignored", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => localStorage.setItem("on369_game_v1", JSON.stringify({ sound: "yes", best: { "369": -5, pairs: "x", "<img>": 3 }, seen: { "369": "true" }, last: "<script>" })));
  await page.reload();
  await openGames(page);
  await expect(page.locator("#gameSound")).toHaveText("Sound off");
  await expect(page.locator('.gm-card[data-id="369"] .gm-best')).toHaveText("Not played yet");
  await expect(page.locator('.gm-card[data-id="pairs"] .gm-best')).toHaveText("Not played yet");
  await expect(page.locator(".gm-card.last")).toHaveCount(0);
});

test("going offline offers the games in a small card; Play opens the Games screen; coming back online says so", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  const card = page.locator("#gameOfflineCard");
  await expect(card).toBeVisible();
  await expect(page.locator("#fab")).toBeVisible();                           // it does not take over the page
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(card).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await card.getByRole("button", { name: "Play" }).click();
  await expect(page.locator(".gm-list")).toBeVisible();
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
  test(`every game screen fits and its buttons are easy to hit on ${device}`, async ({ openApp }) => {
    const page = await openApp(device);
    await openGames(page);
    const v = page.viewportSize();
    const inside = async (sel) => {
      for (const el of await page.locator(sel).all()) {
        const b = await el.boundingBox();
        expect(b.x, sel).toBeGreaterThanOrEqual(0); expect(b.x + b.width, sel).toBeLessThanOrEqual(v.width + 1);
        expect(b.y, sel).toBeGreaterThanOrEqual(0); expect(b.y + b.height, sel).toBeLessThanOrEqual(v.height + 1);
      }
    };
    const noScroll = () => page.evaluate(() => { const o = document.getElementById("gameOverlay"); return o.scrollWidth <= o.clientWidth + 1 && o.scrollHeight <= o.clientHeight + 1; });
    await inside(".gm-card, #gameCoin, #gameClose, #gameSound");
    expect(await noScroll()).toBe(true);
    expect((await page.locator("#gameClose").boundingBox()).height).toBeGreaterThanOrEqual(32);
    await page.locator('.gm-card[data-id="369"]').click();
    await inside("#g3Card, .game-word, #gameMenuBtn");
    expect(await noScroll()).toBe(true);
    await page.locator("#gameMenuBtn").click();
    await page.locator('.gm-card[data-id="pairs"]').click();
    await page.evaluate(() => { gp.level = 3; gpDeal(); });                    // the biggest board: 16 cards
    await expect(page.locator(".gp-card")).toHaveCount(16);
    await inside(".gp-card, #gpStatus");
    expect(await noScroll()).toBe(true);
    const size = await page.locator(".gp-card").first().boundingBox();
    expect(size.width).toBeGreaterThanOrEqual(40);
  });
}

test("with reduced motion the flips still show the face (no animation needed)", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await play369(page);
  await show(page, 3); await tap(page);
  await expect(page.locator("#g3Card .g3-back")).toBeVisible();
  await expect(page.locator("#g3Card .g3-front")).toBeHidden();
});

test("a click or tap anywhere on 369 plays", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await show(page, 3);
  await page.mouse.click(60, 500);
  expect(await g3get(page, "lit")).toBe(1);
});
