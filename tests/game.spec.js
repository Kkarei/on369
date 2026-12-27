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
// Make 369 show a chosen string right now.
const show = async (page, text) => {
  await page.evaluate((t) => { g3.force = t; g3.showing = false; g3.nextAt = 0; }, text);
  await page.waitForFunction((t) => g3 && g3.showing && g3.text === t, text);
};
const tap = (page) => page.keyboard.press("Space");
const g3get = (page, k) => page.evaluate((k) => g3[k], k);
const letPass = async (page) => { const t = await g3get(page, "text"); await page.evaluate(() => { gameClockOffset += 8000; }); await page.waitForFunction((t) => !g3.showing || g3.text !== t, t); };

test("Games is in Settings > More; the Games screen shows the four games; the logo flips; Esc closes and the focus returns", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await expect(page.locator("#gameOverlay")).toHaveAttribute("role", "dialog");
  await expect(page.locator("#gameTitle")).toHaveText("Games");
  await expect(page.locator(".gm-card .gm-name")).toHaveText(["369", "Pairs", "Tab Snake", "Icon Runner"]);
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

test("369: right taps flip the card, light O N 3 6 9 in order, and start the next level", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await expect(page.locator("#gameTitle")).toHaveText("Level 1 · Calm");
  // the first tap goes through the keyboard; the rest are read in the same instant as the tap, so a busy computer cannot miss a short-lived effect
  await show(page, "12345"); await tap(page);
  await expect.poll(() => g3get(page, "lit")).toBe(1);
  let i = 1;
  for (const t of ["24678", "12579", "11311"]) {
    await show(page, t);
    const r = await page.evaluate(() => { g3Tap(); return { up: document.getElementById("g3Card").classList.contains("up"), lit: g3.lit, on: document.querySelectorAll("#gameLogo .g-l.on").length }; });
    i++;
    expect(r).toEqual({ up: true, lit: i, on: i });
  }
  await show(page, "15162");
  const win = await page.evaluate(() => { g3Tap(); return { win: document.getElementById("gameOverlay").classList.contains("game-win"), locked: g3.locked }; });
  expect(win).toEqual({ win: true, locked: true });
  await expect(page.locator("#gameTitle")).toHaveText("Level 2 · Calm", { timeout: 6000 });
  expect(await g3get(page, "lit")).toBe(0);
  const note = await page.evaluate(() => document.getElementById("g3Note").textContent);
  expect(note).toContain("Level up! Level 2");
  expect(note).toContain("6 characters");
});

test("369: strings are random, start at 5 digits and grow by one digit per level; letters only from level 5", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  const r = await page.evaluate(() => {
    const out = { digits: [], letters: [] };
    for (let n = 1; n <= 8; n++) { const L = g3Level(n); out.digits.push(L.digits); out.letters.push(L.letters); }
    const sample = (n) => { const L = g3Level(n), list = []; for (let i = 0; i < 400; i++) list.push(g3Make(L)); return list; };
    const l1 = sample(1), l6 = sample(6);
    out.l1 = { len: [...new Set(l1.map((x) => x.length))], bad: l1.filter((x) => /[^1-9]/.test(x) || /0/.test(x)).length, tap: l1.filter((x) => g3Needs(x, false)).length / l1.length, uniq: new Set(l1).size };
    out.l6 = { len: [...new Set(l6.map((x) => x.length))], alpha: [...new Set(l6.map((x) => x.replace(/[^A-Za-z]/g, "").length))], zero: l6.filter((x) => /[0Il]/.test(x)).length, tap: l6.filter((x) => g3Needs(x, true)).length / l6.length,
      onSeen: ["O", "o", "N", "n"].every((c) => l6.some((x) => x.includes(c))) };
    return out;
  });
  expect(r.digits).toEqual([5, 6, 7, 8, 9, 10, 10, 10]);
  expect(r.letters).toEqual([0, 0, 0, 0, 2, 2, 3, 3]);
  expect(r.l1.len).toEqual([5]); expect(r.l1.bad).toBe(0); expect(r.l1.uniq).toBeGreaterThan(300);
  expect(r.l1.tap).toBeGreaterThan(0.35); expect(r.l1.tap).toBeLessThan(0.65);
  expect(r.l6.len).toEqual([10]); expect(r.l6.alpha).toEqual([2]); expect(r.l6.zero).toBe(0);
  expect(r.l6.tap).toBeGreaterThan(0.35); expect(r.l6.tap).toBeLessThan(0.7);
  expect(r.l6.onSeen).toBe(true);
  const first = await g3get(page, "text");
  await page.waitForFunction(() => g3.showing);
  expect((await g3get(page, "text")).length).toBe(5);
  expect(first === "" || first.length === 5).toBe(true);
});

test("369: strings without a 3, 6 or 9 pass quietly; tapping one is a miss that costs nothing in the early levels", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await show(page, "12345"); await tap(page);
  expect(await g3get(page, "lit")).toBe(1);
  await show(page, "12457");
  await letPass(page);
  expect(await g3get(page, "misses")).toBe(0);
  await show(page, "12457"); await tap(page);
  await expect(page.locator("#g3Card")).toHaveClass(/g3-miss/);
  expect(await g3get(page, "lit")).toBe(1);
  expect(await g3get(page, "level")).toBe(1);
  await show(page, "1245O"); await tap(page);                                    // a letter O does not count yet
  expect(await g3get(page, "lit")).toBe(1);
});

test("369: from level 5 the letters O and N count, big or small, and the rule line says so", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await expect(page.locator("#g3Rule")).toHaveText("Tap if the number has a 3, 6 or 9.");
  await page.evaluate(() => { g3.level = 5; g3View(""); });
  await expect(page.locator("#g3Rule")).toContainText("letter O or N (big or small)");
  let lit = 0;
  for (const t of ["1245abcdO", "1245abcdo", "1245abcdN", "1245abcdn"]) {
    await show(page, t); await tap(page); lit++;
    expect(await g3get(page, "lit")).toBe(lit);
  }
  await page.evaluate(() => { g3.lit = 0; });
  await show(page, "1245abcdm"); await tap(page);                                // m is not N
  expect(await g3get(page, "lit")).toBe(0);
});

test("369: from level 5 a mistake drops a letter, two in a row go down a level, and a note says what changed", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await page.evaluate(() => { g3.level = 5; g3.lit = 3; g3.streak = 3; g3View(""); });
  await show(page, "12345abcd"); await letPass(page);
  expect(await g3get(page, "lit")).toBe(2);
  expect(await g3get(page, "streak")).toBe(0);
  await show(page, "12345abcd"); await letPass(page);
  await page.waitForFunction(() => g3.level === 4);
  await expect(page.locator("#gameTitle")).toHaveText("Level 4 · Warm");
  await expect(page.locator("#g3Note")).toContainText("Level down: back to level 4");
  await expect(page.locator("#g3Note")).toContainText("No letters for now");
  await expect(page.locator("#g3Rule")).toHaveText("Tap if the number has a 3, 6 or 9.");
});

test("369: going up to level 5 announces the new letter rule", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await page.evaluate(() => { g3.level = 4; g3.lit = 4; g3View(""); });
  await show(page, "12345"); await tap(page);
  await expect(page.locator("#gameTitle")).toHaveText("Level 5 · Charged", { timeout: 4000 });
  await expect(page.locator("#g3Note")).toContainText("Level up! Level 5");
  await expect(page.locator("#g3Note")).toContainText("letter O or N, big or small");
  await expect(page.locator("#gameLive")).toContainText("Level 5");
});

test("369: the best streak is kept, shown on the Games screen and survives a reload", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await expect(page.locator("#g3Rule")).toBeVisible();
  await show(page, "12345"); await tap(page);
  await show(page, "24678"); await tap(page);
  await expect(page.locator("#gameBestEl")).toHaveText("Best 2");
  await page.keyboard.press("Escape");
  await expect(page.locator('.gm-card[data-id="369"] .gm-best')).toHaveText("Best streak 2");
  await page.reload();
  await openGames(page);
  await expect(page.locator('.gm-card[data-id="369"] .gm-best')).toHaveText("Best streak 2");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best["369"])).toBe(2);
});

test("the ON369 logo is at the top of both games, above the play area, and is hidden on the Games screen", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await expect(page.locator("#gameLogo")).toBeHidden();
  await page.locator('.gm-card[data-id="369"]').click();
  await expect(page.locator("#gameLogo")).toBeVisible();
  await expect(page.locator("#gameLogo .g-l")).toHaveCount(5);
  await expect(page.locator("#gameLogo .g-l.on")).toHaveCount(0);
  await show(page, "12345"); await tap(page);
  await expect(page.locator("#gameLogo .g-l.on")).toHaveCount(1);          // in 369 the logo shows your progress
  const logo = await page.locator("#gameLogo").boundingBox(), card = await page.locator("#g3Card").boundingBox();
  expect(logo.y + logo.height).toBeLessThanOrEqual(card.y);
  await page.locator("#gameMenuBtn").click();
  await expect(page.locator("#gameLogo")).toBeHidden();
  await page.locator('.gm-card[data-id="pairs"]').click();
  await expect(page.locator("#gameLogo")).toBeVisible();
  await expect(page.locator("#gameLogo .g-l.on")).toHaveCount(5);
  const l2 = await page.locator("#gameLogo").boundingBox(), grid = await page.locator("#gpGrid").boundingBox();
  expect(l2.y + l2.height).toBeLessThanOrEqual(grid.y);
});

test("How to play: an icon before the sound button, a tooltip on hover, and the instructions on click", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await expect(page.locator("#gameHelpBtn")).toBeHidden();                  // nothing to explain on the Games screen
  await page.locator('.gm-card[data-id="369"]').click();
  const help = page.locator("#gameHelpBtn");
  await expect(help).toBeVisible();
  await expect(help).toHaveAttribute("aria-label", "How to play");
  const order = await page.evaluate(() => [...document.querySelectorAll(".game-bar button")].filter((b) => !b.hidden).map((b) => b.id));
  expect(order.indexOf("gameHelpBtn")).toBe(order.indexOf("gameSound") - 1);
  await help.hover();
  const tip = await help.evaluate((e) => { const c = getComputedStyle(e, "::after"); return { text: c.content, opacity: c.opacity }; });
  expect(tip.text).toBe('"How to play"');
  await expect.poll(() => help.evaluate((e) => getComputedStyle(e, "::after").opacity)).toBe("1");
  await help.click();
  const panel = page.locator("#gameHelp");
  await expect(panel).toBeVisible();
  await expect(panel.locator("h2")).toHaveText("How to play 369");
  await expect(panel.locator("li")).toHaveCount(6);
  await expect(panel).toContainText("Tap (click, or press Space) if it has a 3, 6 or 9");
  expect(await page.evaluate(() => g3.paused > 0)).toBe(true);              // the game waits while you read
  await page.keyboard.press("Escape");                                       // Esc closes the help, not the game
  await expect(panel).toBeHidden();
  await expect(page.locator("#g3Card")).toBeVisible();
  expect(await page.evaluate(() => g3.paused)).toBe(0);
  await expect(help).toBeFocused();
  await help.click();
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(panel).toBeHidden();
});

test("How to play 369 follows the level (letters are mentioned once they are in the game), and Pairs has its own", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await page.locator("#gameHelpBtn").click();
  await expect(page.locator("#gameHelp")).not.toContainText("letter O or N");
  await page.keyboard.press("Escape");
  await page.evaluate(() => { g3.level = 5; });
  await page.locator("#gameHelpBtn").click();
  await expect(page.locator("#gameHelp")).toContainText("letter O or N, big or small");
  await page.keyboard.press("Escape");
  await page.locator("#gameMenuBtn").click();
  await page.locator('.gm-card[data-id="pairs"]').click();
  await page.locator("#gameHelpBtn").click();
  await expect(page.locator("#gameHelp h2")).toHaveText("How to play Pairs");
  await expect(page.locator("#gameHelp li")).toHaveCount(8);
  await expect(page.locator("#gameHelp")).toContainText("stopwatch counts up");
  await expect(page.locator("#gameHelp")).toContainText("clock counts down");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.locator("#gpGrid")).toBeVisible();
});

test("Settings: the Help & tutorials and Games buttons have their own icons and keep their names", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.locator("#settingsBtn").click();
  await page.locator('#settingsTabs [data-tab="more"]').click();
  const help = page.getByRole("button", { name: "Help & tutorials" }), games = page.getByRole("button", { name: "Games" });
  await expect(help.locator("svg")).toBeVisible();
  await expect(games.locator("svg")).toBeVisible();
  const [a, b] = await Promise.all([help.locator("svg").evaluate((e) => e.innerHTML), games.locator("svg").evaluate((e) => e.innerHTML)]);
  expect(a).not.toBe(b);
  await expect(help.locator("svg")).toHaveAttribute("aria-hidden", "true");
  await games.click();
  await expect(page.locator(".gm-list")).toBeVisible();
});

test("Pairs: starts with 6 cards; a match stays lit, a mismatch flips back, and no card can be flipped twice", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  await expect(page.locator(".gp-card")).toHaveCount(6);
  const syms = await page.evaluate(() => gp.cards.map((c) => c.pic));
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
  const syms = await page.evaluate(() => gp.cards.map((c) => c.pic));
  for (const s of [...new Set(syms)]) {
    const [x, y] = syms.map((v, i) => (v === s ? i : -1)).filter((i) => i >= 0);
    await page.locator(".gp-card").nth(x).click(); await page.locator(".gp-card").nth(y).click();
  }
  await expect(page.locator("#gpStatus")).toHaveText(/Level 1 done\s+★★★/);         // 3 moves for 3 pairs
  await expect(page.locator(".gp-card")).toHaveCount(8, { timeout: 4500 });           // level 2 has 4 pairs
  await expect(page.locator("#gameTitle")).toContainText("Level 2");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best.pairs)).toBe(1);
  await page.keyboard.press("Escape");
  await expect(page.locator('.gm-card[data-id="pairs"] .gm-best')).toHaveText(/^Best level 1 · Fastest L1 \d:\d\d\.\d$/);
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
    await inside("#g3Card, #gameLogo, #gameMenuBtn, #gameHelpBtn, #g3Rule");
    await page.evaluate(() => { g3.level = 8; g3View(""); });
    await show(page, "1245abcdOh");                                                // the longest string, at a high level
    const nb = await page.locator("#g3Num").boundingBox(), cb = await page.locator("#g3Card").boundingBox();
    expect(nb.x).toBeGreaterThanOrEqual(cb.x - 1); expect(nb.x + nb.width).toBeLessThanOrEqual(cb.x + cb.width + 1);
    expect(await noScroll()).toBe(true);
    await page.locator("#gameMenuBtn").click();
    await page.locator('.gm-card[data-id="pairs"]').click();
    await page.evaluate(() => { gp.level = 3; gpDeal(); });                    // the biggest board: 16 cards
    await expect(page.locator(".gp-card")).toHaveCount(16);
    await inside(".gp-card, #gpStatus");
    expect(await noScroll()).toBe(true);
    const size = await page.locator(".gp-card").first().boundingBox();
    expect(size.width).toBeGreaterThanOrEqual(40);
    await page.evaluate(() => { gp.level = 9; gpDeal(); });                    // level 10: 30 cards and a countdown
    await expect(page.locator(".gp-card")).toHaveCount(30);
    await inside(".gp-card, #gpTimer, #gpStatus");
    expect(await noScroll()).toBe(true);
    expect((await page.locator(".gp-card").first().boundingBox()).width).toBeGreaterThanOrEqual(36);
  });
}

test("with reduced motion the flips still show the face (no animation needed)", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await play369(page);
  await show(page, "12345"); await tap(page);
  await expect(page.locator("#g3Card .g3-back")).toBeVisible();
  await expect(page.locator("#g3Card .g3-front")).toBeHidden();
});

test("a click or tap anywhere on 369 plays", async ({ openApp }) => {
  const page = await openApp("laptop");
  await play369(page);
  await show(page, "12345");
  await page.mouse.click(60, 500);
  expect(await g3get(page, "lit")).toBe(1);
});

// ---- Pairs: the timer ----
const solve = async (page) => {
  const pics = await page.evaluate(() => gp.cards.map((c) => c.pic));
  for (const p of [...new Set(pics)]) {
    const [x, y] = pics.map((v, i) => (v === p ? i : -1)).filter((i) => i >= 0);
    await page.locator(".gp-card").nth(x).click(); await page.locator(".gp-card").nth(y).click();
  }
};
const clock = (page) => page.locator("#gpClock");

test("Pairs levels: from level 5 there are more cards and less time every level; before that there is no limit", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  const r = await page.evaluate(() => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20].map((n) => { const L = gpLevel(n); return [L.num, L.cards, L.limit]; }));
  expect(r.map((x) => x[1])).toEqual([6, 8, 12, 16, 20, 22, 24, 26, 28, 30, 30, 30]);
  expect(r.map((x) => x[2])).toEqual([0, 0, 0, 0, 90, 85, 80, 75, 70, 65, 60, 40]);
  const pics = await page.evaluate(() => { gp.level = 9; gpDeal(); const keys = gp.cards.map((c) => { const p = gpPicture(c.pic); return p.shape + "/" + p.tint; }); const count = {}; keys.forEach((k) => { count[k] = (count[k] || 0) + 1; }); return { distinct: Object.keys(count).length, onlyPairs: Object.values(count).every((v) => v === 2) }; });
  expect(pics).toEqual({ distinct: 15, onlyPairs: true });
  expect(await page.locator(".gp-dots").count()).toBeGreaterThan(0);           // tinted pictures carry dots, not only colour
});

test("Pairs levels 1-4: a stopwatch counts up from the first flip, shows the best time, and keeps it", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  await expect(clock(page)).toHaveText("0:00.0");
  await expect(page.locator("#gpTLabel")).toHaveText("time");
  await expect(page.locator("#gpTBest")).toHaveText("Best —");
  await page.waitForTimeout(400);
  await expect(clock(page)).toHaveText("0:00.0");                               // not started until the first flip
  await page.locator(".gp-card").first().click();
  await page.evaluate(() => { gameClockOffset += 4000; });
  await expect.poll(async () => (await clock(page).textContent())).toMatch(/^0:0[4-5]\.\d$/);
  await page.evaluate(() => { gp.t0 = gameNow() - 100; });                     // make the run a fast one
  await page.locator(".gp-card").first().click().catch(() => {});
  const syms = await page.evaluate(() => gp.cards.map((c) => c.pic));
  await page.evaluate(() => { gp.first = -1; gp.cards.forEach((c) => { c.up = false; }); gp.body.querySelectorAll(".gp-card").forEach((_, i) => gpLabel(i)); });
  for (const p of [...new Set(syms)]) {
    const [x, y] = syms.map((v, i) => (v === p ? i : -1)).filter((i) => i >= 0);
    await page.locator(".gp-card").nth(x).click(); await page.locator(".gp-card").nth(y).click();
  }
  await expect(page.locator("#gpStatus")).toContainText("New best time!");
  const first = await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best.pt1);
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(40);                                                // under 4 seconds
  await page.evaluate(() => { gameBestLowSet("pt1", 999); });                    // a slower time never replaces it
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best.pt1)).toBe(first);
  await page.keyboard.press("Escape");
  await expect(page.locator('.gm-card[data-id="pairs"] .gm-best')).toContainText("Fastest L1 0:0");
});

test("Pairs level 5: the game pauses with a warning, the cards wait until Play is pressed, then the clock counts down", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  await page.evaluate(() => { gp.level = 3; gpDeal(); });                       // level 4, the last stopwatch level
  await expect(page.locator(".gp-card")).toHaveCount(16);
  await solve(page);
  const notice = page.locator("#gameHelp");
  await expect(notice).toBeVisible({ timeout: 5000 });
  await expect(notice.locator("h2")).toHaveText("Level 5: beat the clock");
  await expect(notice).toContainText("counts down");
  await expect(notice).toContainText("20 cards and 90 seconds");
  await expect(notice).toContainText("more cards and less time");
  await expect(notice).toContainText("Read this, then press Play");
  await expect(page.locator(".gp-card")).toHaveCount(20);
  await expect(clock(page)).toHaveText("1:30.0");
  expect(await page.evaluate(() => gp.lock)).toBe(true);                         // nothing can be flipped yet
  await page.evaluate(() => { gameClockOffset += 20000; });
  await expect(clock(page)).toHaveText("1:30.0");                                // and the clock has not started
  await page.locator("#gameHelpOk").click();
  await expect(notice).toBeHidden();
  expect(await page.evaluate(() => gp.lock)).toBe(false);
  await expect(page.locator("#gpTLabel")).toHaveText("time left");
  await page.locator(".gp-card").first().click();
  await page.evaluate(() => { gameClockOffset += 10000; });
  await expect.poll(async () => (await clock(page).textContent())).toMatch(/^1:(19|20)\.\d$/);
});

test("Pairs countdown: running out of time retries the level; twice in a row goes down a level", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  await page.evaluate(() => { gp.level = 4; gpDeal(); });
  await page.locator(".gp-card").first().click();
  await page.evaluate(() => { gameClockOffset += 100000; });
  await expect(page.locator("#gpStatus")).toContainText("Time's up. Let's try level 5 again");
  expect(await page.evaluate(() => gp.lock)).toBe(true);
  await expect.poll(() => page.evaluate(() => gp.over), { timeout: 5000 }).toBe(false);   // a fresh deal
  expect(await page.evaluate(() => [gp.level, gp.fails])).toEqual([4, 1]);
  await expect(clock(page)).toHaveText("1:30.0");
  await page.locator(".gp-card").first().click();
  await page.evaluate(() => { gameClockOffset += 100000; });
  await expect(page.locator("#gpStatus")).toContainText("Level down: back to level 4");
  await expect.poll(() => page.evaluate(() => gp.level), { timeout: 5000 }).toBe(3);
  await expect(page.locator(".gp-card")).toHaveCount(16);
  await expect(page.locator("#gpTLabel")).toHaveText("time");                    // the stopwatch is back
});

test("Pairs countdown: finishing in time keeps the best time left, and the next level has more cards and less time", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  await page.evaluate(() => { gp.level = 4; gpDeal(); });
  await page.locator(".gp-card").first().click();
  await page.evaluate(() => { gp.first = -1; gp.cards.forEach((c) => { c.up = false; }); gp.body.querySelectorAll(".gp-card").forEach((_, i) => gpLabel(i)); });
  await solve(page);
  await expect(page.locator("#gpStatus")).toContainText("left. New best!");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("on369_game_v1")).best.pl5)).toBeGreaterThan(300);   // plenty of time left (a slow machine needs the margin)
  await expect(page.locator(".gp-card")).toHaveCount(22, { timeout: 5000 });
  await expect(page.locator("#gpStatus")).toHaveText("Level 6 · 22 cards · 85 seconds");
  await expect(page.locator("#gameHelp")).toBeHidden();                           // only level 5 stops to warn; later levels just say what changed
});

test("Pairs: How to play stops the clock while you read it, and explains the timer", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playPairs(page);
  await page.locator(".gp-card").first().click();
  await page.evaluate(() => { gameClockOffset += 3000; });
  await page.locator("#gameHelpBtn").click();
  await expect(page.locator("#gameHelp")).toContainText("stopwatch counts up from your first flip");
  await expect(page.locator("#gameHelp")).toContainText("From level 5: the clock counts down");
  await page.waitForTimeout(250);
  const before = await clock(page).textContent();
  await page.evaluate(() => { gameClockOffset += 30000; });
  await page.waitForTimeout(300);
  expect(await clock(page).textContent()).toBe(before);                           // paused
  await page.getByRole("button", { name: "Got it" }).click();
  await page.evaluate(() => { gameClockOffset += 5000; });
  await expect.poll(async () => (await clock(page).textContent())).not.toBe(before);   // running again
  expect(await page.evaluate(() => gp.pausedAt)).toBe(0);
});
