// Tab Snake and Icon Runner (js/ui/game-snake.js, game-runner.js). Time is driven by hand (gsn.manual / grn.manual) so the
// rules are tested exactly; a few tests also let the real clock run.
const { test, expect } = require("./fixtures");

const openGames = async (page) => {
  await page.locator("#settingsBtn").click();
  await page.locator('#settingsTabs [data-tab="more"]').click();
  await page.locator("#playGameBtn").click();
  await expect(page.locator("#gameOverlay")).toBeVisible();
};
const playSnake = async (page) => { await openGames(page); await page.locator('.gm-card[data-id="snake"]').click(); await expect(page.locator("#gsnCanvas")).toBeVisible(); await page.evaluate(() => { gsn.manual = true; }); };
const playRunner = async (page) => { await openGames(page); await page.locator('.gm-card[data-id="runner"]').click(); await expect(page.locator("#grnCanvas")).toBeVisible(); await page.evaluate(() => { grn.manual = true; }); };
// put the snake somewhere and moving
const snakeAt = (page, cells, dir, extra = {}) => page.evaluate(([cells, dir, extra]) => { Object.assign(gsn, { snake: cells.map(([x, y]) => ({ x, y })), dir: { x: dir[0], y: dir[1] }, queue: [], ready: false, decoys: [] }, extra); }, [cells, dir, extra]);
const head = (page) => page.evaluate(() => ({ x: gsn.snake[0].x, y: gsn.snake[0].y, len: gsn.snake.length }));

test("the Games screen lists four games, each opens from the palette, and the screen fits a small phone", async ({ openApp }) => {
  const page = await openApp("phone320");
  await openGames(page);
  await expect(page.locator(".gm-card .gm-name")).toHaveText(["369", "Pairs", "Tab Snake", "Icon Runner"]);
  const v = page.viewportSize();
  for (const el of await page.locator(".gm-card, #gameCoin, #gameClose").all()) {
    const b = await el.boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width + 1);
    expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(v.height + 1);
  }
  await page.locator("#gameClose").click();
  for (const [query, sel] of [["play tab snake", "#gsnCanvas"], ["play icon runner", "#grnCanvas"]]) {
    await page.keyboard.press("Control+k");
    await expect(page.locator(".cmdk-input")).toBeFocused();
    await page.keyboard.type(query);
    await page.keyboard.press("Enter");
    await expect(page.locator(sel)).toBeVisible();
    await page.locator("#gameClose").click();
  }
  expect(await page.evaluate(() => [gameRun, gsn, grn])).toEqual([null, null, null]);
});

for (const [id, canvas, helpTitle] of [["snake", "#gsnCanvas", "How to play Tab Snake"], ["runner", "#grnCanvas", "How to play Icon Runner"]]) {
  test(`${id}: the logo is at the top, the How to play icon works and pauses the game, and Esc goes back`, async ({ openApp }) => {
    const page = await openApp("laptop");
    await openGames(page);
    await page.locator(`.gm-card[data-id="${id}"]`).click();
    await expect(page.locator("#gameLogo")).toBeVisible();
    await expect(page.locator("#gameLogo .g-l")).toHaveCount(5);
    const logo = await page.locator("#gameLogo").boundingBox(), c = await page.locator(canvas).boundingBox();
    expect(logo.y + logo.height).toBeLessThanOrEqual(c.y);
    await expect(page.locator("#gameHelpBtn")).toHaveAttribute("aria-label", "How to play");
    await page.locator("#gameHelpBtn").click();
    await expect(page.locator("#gameHelp h2")).toHaveText(helpTitle);
    await expect(page.locator("#gameHelp li").first()).toBeVisible();
    expect(await page.evaluate(() => (typeof gsn !== "undefined" && gsn ? gsn.paused : grn.paused) > 0)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator("#gameHelp")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.locator(".gm-list")).toBeVisible();
    expect(await page.evaluate(() => [gsn, grn])).toEqual([null, null]);
  });
}

/* ------------------------------ Tab Snake ------------------------------ */

test("snake: waits for the first move, never turns back into itself, and steers with keys, swipes and taps", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await page.locator('.gm-card[data-id="snake"]').click();
  const h0 = await head(page);
  await page.waitForTimeout(700);
  expect(await head(page)).toEqual(h0);                                          // still waiting
  expect(await page.evaluate(() => gsn.ready)).toBe(true);
  await page.evaluate(() => { gsn.manual = true; });
  await page.keyboard.press("ArrowDown");                                         // straight back into itself: ignored, and it does not start the game
  expect(await page.evaluate(() => [gsn.ready, gsn.queue.length])).toEqual([true, 0]);
  await page.keyboard.press("a");                                                 // a real turn starts it
  expect(await page.evaluate(() => [gsn.ready, gsn.queue])).toEqual([false, [{ x: -1, y: 0 }]]);
  await page.keyboard.press("ArrowLeft");                                         // same way again: nothing new
  await page.keyboard.press("ArrowRight");                                        // opposite of the queued turn: ignored
  expect(await page.evaluate(() => gsn.queue.length)).toBe(1);
  await page.evaluate(() => gsnStep());
  expect(await page.evaluate(() => gsn.dir)).toEqual({ x: -1, y: 0 });
  // swipe up on the board
  const b = await page.locator("#gsnCanvas").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 70, { steps: 4 }); await page.mouse.up();
  expect(await page.evaluate(() => gsn.queue)).toEqual([{ x: 0, y: -1 }]);
  await page.evaluate(() => gsnStep());
  // tap the right half: turn right (relative to going up = right)
  await page.mouse.click(b.x + b.width * 0.8, b.y + b.height * 0.5);
  expect(await page.evaluate(() => gsn.queue)).toEqual([{ x: 1, y: 0 }]);
  await page.evaluate(() => gsnStep());
  await page.mouse.click(b.x + b.width * 0.2, b.y + b.height * 0.5);              // left half: turn left (going right, left = up)
  expect(await page.evaluate(() => gsn.queue)).toEqual([{ x: 0, y: -1 }]);
});

test("snake: the real clock moves it, and it starts slow", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await page.locator('.gm-card[data-id="snake"]').click();
  await page.keyboard.press("ArrowUp");
  const y0 = (await head(page)).y;
  await expect.poll(async () => (await head(page)).y, { timeout: 4000 }).not.toBe(y0);
  expect(await page.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 8, 12].map((n) => gsnLevel(n).ms))).toEqual([230, 200, 180, 160, 150, 135, 120, 112, 80]);
});

test("snake: the edges wrap around in the calm levels and are solid walls from level 5", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playSnake(page);
  await snakeAt(page, [[0, 5], [1, 5], [2, 5]], [-1, 0]);
  await page.evaluate(() => gsnStep());
  expect(await head(page)).toEqual({ x: 11, y: 5, len: 3 });                      // came out on the other side
  await page.evaluate(() => { gsn.level = 5; });
  await snakeAt(page, [[0, 5], [1, 5], [2, 5]], [-1, 0], { lit: 3, streak: 3 });
  await page.evaluate(() => gsnStep());
  expect(await page.evaluate(() => [gsn.lit, gsn.streak, gsn.ready])).toEqual([2, 0, true]);   // crash: a letter lost, back to the start
});

test("snake: eating the glowing letter grows the snake, lights the logo and shows the next letter", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playSnake(page);
  for (let i = 0; i < 5; i++) {
    const expected = ["O", "N", "3", "6", "9"][i];
    expect(await page.evaluate(() => gsn.food.k)).toBe(expected);
    if (i === 4) break;
    await page.evaluate(() => { gsn.snake = [{ x: 5, y: 8 }, { x: 5, y: 9 }, { x: 5, y: 10 }]; gsn.dir = { x: 0, y: -1 }; gsn.queue = []; gsn.ready = false; gsn.food = { x: 5, y: 7, k: GAME_LETTERS[gsn.lit] }; gsnStep(); });
    expect(await page.evaluate(() => [gsn.lit, gsn.snake.length, gsn.food.k])).toEqual([i + 1, 4, ["N", "3", "6", "9"][i]]);
    await expect(page.locator("#gameLogo .g-l.on")).toHaveCount(i + 1);
  }
});

test("snake: free spots for letters are never on the snake or right in front of the head", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playSnake(page);
  const bad = await page.evaluate(() => { let n = 0; gsn.level = 6; for (let i = 0; i < 300; i++) { gsnPlace(); const h = gsn.snake[0]; [gsn.food, ...gsn.decoys].forEach((c) => { if (gsn.snake.some((s) => s.x === c.x && s.y === c.y) || Math.abs(c.x - h.x) + Math.abs(c.y - h.y) < 3) n++; }); const all = [gsn.food, ...gsn.decoys].map((c) => c.x + "," + c.y); if (new Set(all).size !== all.length) n++; } return n; });
  expect(bad).toBe(0);
});

test("snake: calm levels forgive a bump into yourself (the snake just gets shorter); no letter is lost", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playSnake(page);
  await page.evaluate(() => { gsn.lit = 2; gsn.streak = 2; });
  // a snake that curls into itself: head at (5,5) going right into its own body at (6,5)
  await snakeAt(page, [[5, 5], [5, 6], [6, 6], [7, 6], [7, 5], [6, 5], [6, 4]], [1, 0], { lit: 2, streak: 2 });
  await page.evaluate(() => gsnStep());
  expect(await page.evaluate(() => [gsn.snake.length, gsn.lit, gsn.streak, gsn.level])).toEqual([5, 2, 2, 1]);
  await expect(page.locator("#gameLive")).toContainText("No harm done");
});

test("snake: from level 3 a crash costs a letter, wrong letters appear from level 4, and two crashes in a row go down a level", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playSnake(page);
  expect(await page.evaluate(() => [1, 2, 3, 4, 5, 6, 7].map((n) => gsnLevel(n).decoys))).toEqual([0, 0, 0, 1, 1, 2, 2]);
  await page.evaluate(() => { gsn.level = 4; gsn.lit = 3; gsn.streak = 3; gsnPlace(); });
  expect(await page.evaluate(() => gsn.decoys.length)).toBe(1);
  expect(await page.evaluate(() => gsn.decoys[0].k !== gsn.food.k)).toBe(true);
  // eat the wrong letter
  await page.evaluate(() => { const d = gsn.decoys[0]; gsn.snake = [{ x: d.x, y: Math.min(11, d.y + 1) }, { x: d.x, y: Math.min(11, d.y + 2) }, { x: d.x, y: Math.min(11, d.y + 3) }]; if (d.y > 8) gsn.snake = [{ x: d.x, y: d.y - 1 }, { x: d.x, y: d.y - 2 }, { x: d.x, y: d.y - 3 }]; gsn.dir = { x: 0, y: d.y > 8 ? 1 : -1 }; gsn.queue = []; gsn.ready = false; gsnStep(); });
  expect(await page.evaluate(() => [gsn.lit, gsn.streak, gsn.misses, gsn.ready])).toEqual([2, 0, 1, true]);
  await expect(page.locator("#gameLive")).toContainText("Wrong letter");
  await page.evaluate(() => { gsn.snake = [{ x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }]; gsn.dir = { x: -1, y: 0 }; gsn.level = 5; gsn.queue = []; gsn.ready = false; gsnStep(); });   // a wall crash
  await expect.poll(() => page.evaluate(() => gsn.level)).toBe(4);
  await expect(page.locator("#gsnNote")).toContainText("Level down: back to level 4");
  expect(await page.evaluate(() => gsn.lit)).toBe(0);
});

test("snake: five letters level up; notes say what changed at levels 3, 4 and 5", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playSnake(page);
  const eatLast = () => page.evaluate(() => { gsn.lit = 4; gsn.snake = [{ x: 5, y: 8 }, { x: 5, y: 9 }, { x: 5, y: 10 }]; gsn.dir = { x: 0, y: -1 }; gsn.queue = []; gsn.ready = false; gsn.food = { x: 5, y: 7, k: "9" }; gsn.decoys = []; gsnStep(); });
  for (const [from, text] of [[1, "A little faster"], [2, "Crashing into yourself now costs a letter"], [3, "Wrong letters appear in grey"], [4, "The walls are solid now"]]) {
    await page.evaluate((n) => { gsn.level = n; gsn.locked = false; gsnView(""); }, from);
    await eatLast();
    await expect(page.locator("#gameOverlay")).toHaveClass(/game-win/);
    await expect(page.locator("#gameTitle")).toContainText("Level " + (from + 1), { timeout: 4000 });
    await expect(page.locator("#gsnNote")).toContainText("Level up! Level " + (from + 1));
    await expect(page.locator("#gsnNote")).toContainText(text);
    await expect(page.locator("#gsnRule")).toContainText(from + 1 >= 5 ? "walls are solid" : "wrap around");
  }
});

test("snake: the best streak is kept and shown on the Games screen", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playSnake(page);
  for (let i = 0; i < 2; i++) await page.evaluate(() => { gsn.snake = [{ x: 5, y: 8 }, { x: 5, y: 9 }, { x: 5, y: 10 }]; gsn.dir = { x: 0, y: -1 }; gsn.queue = []; gsn.ready = false; gsn.food = { x: 5, y: 7, k: GAME_LETTERS[gsn.lit] }; gsnStep(); });
  await expect(page.locator("#gameBestEl")).toHaveText("Best 2");
  await page.keyboard.press("Escape");
  await expect(page.locator('.gm-card[data-id="snake"] .gm-best')).toHaveText("Best streak 2");
});

/* ------------------------------ Icon Runner ------------------------------ */

const grnRun = (page, steps, dt = 1 / 120) => page.evaluate(([steps, dt]) => { for (let i = 0; i < steps; i++) grnUpdate(dt); }, [steps, dt]);
// Plays one obstacle perfectly: jumps when the obstacle is at the right distance for the jump to carry over it.
const grnAutoJump = (page, maxSteps = 3000) => page.evaluate((maxSteps) => {
  const out = { jumped: false };
  for (let i = 0; i < maxSteps; i++) {
    const L = grnLevel(grn.level), o = grn.obstacles.find((q) => !q.done && !q.hit);
    if (o && !grn.air) {
      const a = GRN_G / 2, b = GRN_VY, h = o.h;                                  // time above the obstacle's height: a*t^2 - b*t + h = 0
      const disc = b * b - 4 * a * h, t1 = (b - Math.sqrt(disc)) / (2 * a), t2 = (b + Math.sqrt(disc)) / (2 * a);
      const tc = (t1 + t2) / 2 - (o.w + GRN_PW) / (2 * L.speed);                 // when the obstacle should reach the icon
      if (o.x - (GRN_PX + GRN_PW) <= L.speed * tc) { grnJump(); out.jumped = true; }
    }
    grnUpdate(1 / 120);
    if (o && o.done) break;
  }
  return out;
}, maxSteps);

test("runner: waits for the first tap, which starts the run and jumps; the jump has the planned height and length", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await page.locator('.gm-card[data-id="runner"]').click();
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => [grn.ready, grn.obstacles.length, grn.dist])).toEqual([true, 0, 0]);   // nothing moves yet
  await expect(page.locator("#grnRule")).toHaveText("Tap, click or press Space to start.");
  await page.evaluate(() => { grn.manual = true; });
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => [grn.ready, grn.air])).toEqual([false, true]);
  await expect(page.locator("#grnRule")).toContainText("jump over the windows");
  const r = await page.evaluate(() => { let apex = 0, t = 0; while (grn.air && t < 3) { grnUpdate(1 / 240); t += 1 / 240; apex = Math.max(apex, grn.y); } return { apex, t }; });
  expect(r.apex).toBeGreaterThan(195); expect(r.apex).toBeLessThan(206);          // about 200 units high
  expect(r.t).toBeGreaterThan(0.92); expect(r.t).toBeLessThan(0.97);              // in the air for about 0.94 s
  await page.keyboard.press("ArrowUp");                                           // and any of Space, Enter, up, W or a click jumps
  expect(await page.evaluate(() => grn.air)).toBe(true);
});

test("runner: a clean jump over a window lights the next letter, flips the icon and moves on", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playRunner(page);
  await page.keyboard.press("Space");                                              // start
  await page.evaluate(() => { grn.vy = 0; grn.y = 0; grn.air = false; grn.obstacles = [{ kind: "window", w: 36, h: 40, x: 400, hit: false, done: false }]; });
  const r = await grnAutoJump(page);
  expect(r.jumped).toBe(true);
  expect(await page.evaluate(() => [grn.lit, grn.streak, grn.misses])).toEqual([1, 1, 0]);
  expect(await page.evaluate(() => grn.flip)).toBeGreaterThan(0);
  await expect(page.locator("#gameLogo .g-l.on")).toHaveCount(1);
  await expect(page.locator("#gameLive")).toContainText("Lit 1 of 5");
});

test("runner: in the calm levels hitting a window only flickers the icon; no letter is lost", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playRunner(page);
  await page.keyboard.press("Space");
  await page.evaluate(() => { grn.vy = 0; grn.y = 0; grn.air = false; grn.lit = 2; grn.streak = 2; grn.obstacles = [{ kind: "window", w: 36, h: 40, x: 300, hit: false, done: false }]; });
  await grnRun(page, 200);                                                         // never jump
  expect(await page.evaluate(() => [grn.lit, grn.streak, grn.level, grn.obstacles.some((o) => o.hit)])).toEqual([2, 2, 1, true]);
  await expect(page.locator("#gameLive")).toContainText("No harm done");
  await expect(page.locator("#gameOverlay")).toHaveClass(/game-miss/);
});

test("runner: from level 3 a hit costs a letter, and two hits in a row go down a level with a note", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playRunner(page);
  await page.keyboard.press("Space");
  const hitOne = () => page.evaluate(() => { grn.vy = 0; grn.y = 0; grn.air = false; grn.invuln = 0; grn.obstacles = [{ kind: "window", w: 36, h: 40, x: 200, hit: false, done: false }]; for (let i = 0; i < 150; i++) grnUpdate(1 / 120); });
  await page.evaluate(() => { grn.level = 5; grn.lit = 3; grn.streak = 3; grnView(""); });
  await hitOne();
  expect(await page.evaluate(() => [grn.lit, grn.streak, grn.misses])).toEqual([2, 0, 1]);
  await hitOne();
  expect(await page.evaluate(() => [grn.level, grn.lit])).toEqual([4, 0]);
  await expect(page.locator("#grnNote")).toContainText("Level down: back to level 4");
  await expect(page.locator("#gameTitle")).toHaveText("Level 4 · Warm");
});

test("runner: five clears level up after a short celebration, and the notes say what is new", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playRunner(page);
  await page.keyboard.press("Space");
  for (const [from, text] of [[1, "A little faster"], [2, "Hitting a window now costs a letter"], [3, "Wide banners appear"], [4, "The windows are taller"], [5, "Double windows appear"]]) {
    await page.evaluate((n) => { grn.level = n; grn.lit = 4; grn.celebrate = 0; grn.vy = 0; grn.y = 0; grn.air = false; grn.obstacles = [{ kind: "window", w: 36, h: 40, x: 400, hit: false, done: false }]; grnView(""); }, from);
    await grnAutoJump(page);
    await expect(page.locator("#gameOverlay")).toHaveClass(/game-win/);
    await grnRun(page, 220);                                                       // about 1.8 s of celebration
    expect(await page.evaluate(() => grn.level)).toBe(from + 1);
    await expect(page.locator("#grnNote")).toContainText("Level up! Level " + (from + 1));
    await expect(page.locator("#grnNote")).toContainText(text);
    await expect(page.locator("#gameOverlay")).not.toHaveClass(/game-win/);
  }
});

test("runner: levels get faster with less rest; banners come at 4 and double windows at 6", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playRunner(page);
  const r = await page.evaluate(() => {
    const sp = [1, 2, 3, 4, 5, 6, 7, 8, 12].map((n) => grnLevel(n).speed), gaps = [1, 4, 7, 8, 10].map((n) => grnLevel(n).gap);
    const kinds = {}; [1, 4, 6].forEach((n) => { grn.level = n; const seen = new Set(); for (let i = 0; i < 200; i++) { grn.obstacles = []; grnSpawn(); seen.add(grn.obstacles[0].kind); } kinds[n] = [...seen].sort(); });
    return { sp, gaps, kinds };
  });
  expect(r.sp).toEqual([150, 175, 200, 225, 250, 280, 310, 332, 420]);
  expect(r.gaps).toEqual([[2.4, 3.2], [1.8, 2.5], [1.25, 1.8], [0.95, 1.35], [0.85, 1.2]]);
  expect(r.kinds).toEqual({ 1: ["window"], 4: ["banner", "window"], 6: ["banner", "double", "window"] });
});

test("runner: every kind of obstacle at every level can be cleared with a well-timed jump (nothing is impossible)", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playRunner(page);
  await page.keyboard.press("Space");
  const fails = await page.evaluate(() => {
    const bad = [];
    for (let level = 1; level <= 14; level++) {
      const L = grnLevel(level);
      const kinds = [{ kind: "window", w: 36, h: L.tall ? 54 : 40 }];
      if (L.banners) kinds.push({ kind: "banner", w: 86, h: 26 });
      if (L.doubles) kinds.push({ kind: "double", w: 92, h: L.tall ? 52 : 46 });
      for (const k of kinds) {
        grn.level = level; grn.lit = 0; grn.celebrate = 0; grn.vy = 0; grn.y = 0; grn.air = false; grn.invuln = 0; grn.misses = 0;
        grn.obstacles = [Object.assign({ x: 420, hit: false, done: false }, k)];
        let hit = false;
        const target = grn.obstacles[0];
        for (let i = 0; i < 2000 && !target.done; i++) {
          if (!grn.air) {
            const a = GRN_G / 2, b = GRN_VY, disc = b * b - 4 * a * target.h, t1 = (b - Math.sqrt(disc)) / (2 * a), t2 = (b + Math.sqrt(disc)) / (2 * a);
            if (target.x - (GRN_PX + GRN_PW) <= L.speed * ((t1 + t2) / 2 - (target.w + GRN_PW) / (2 * L.speed))) grnJump();
          }
          grnUpdate(1 / 120);
          if (target.hit) { hit = true; break; }
        }
        if (hit || grn.lit < 1) bad.push(level + ":" + k.kind);
        grn.obstacles = [];
      }
    }
    return bad;
  });
  expect(fails).toEqual([]);
});

test("runner: the real clock runs it (the icon waits, then the obstacles arrive), and Space jumps", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openGames(page);
  await page.locator('.gm-card[data-id="runner"]').click();
  await page.keyboard.press("Space");
  await expect.poll(() => page.evaluate(() => grn.obstacles.length), { timeout: 5000 }).toBeGreaterThan(0);
  expect(await page.evaluate(() => grn.dist)).toBeGreaterThan(0);
});

test("runner: the best streak is kept and shown on the Games screen", async ({ openApp }) => {
  const page = await openApp("laptop");
  await playRunner(page);
  await page.keyboard.press("Space");
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => { grn.vy = 0; grn.y = 0; grn.air = false; grn.obstacles = [{ kind: "window", w: 36, h: 40, x: 400, hit: false, done: false }]; });
    await grnAutoJump(page);
  }
  await expect(page.locator("#gameBestEl")).toHaveText("Best 2");
  await page.keyboard.press("Escape");
  await expect(page.locator('.gm-card[data-id="runner"] .gm-best')).toHaveText("Best streak 2");
});

for (const device of ["phone320", "phone390", "tablet", "laptop"]) {
  test(`snake and runner fit the screen on ${device}, with a canvas that really has a size`, async ({ openApp }) => {
    const page = await openApp(device);
    await openGames(page);
    const v = page.viewportSize();
    const noScroll = () => page.evaluate(() => { const o = document.getElementById("gameOverlay"); return o.scrollWidth <= o.clientWidth + 1 && o.scrollHeight <= o.clientHeight + 1; });
    for (const [id, canvas, note] of [["snake", "#gsnCanvas", "#gsnNote"], ["runner", "#grnCanvas", "#grnNote"]]) {
      await page.locator(`.gm-card[data-id="${id}"]`).click();
      for (const sel of [canvas, "#gameLogo", note, "#gameHelpBtn"]) {
        const b = await page.locator(sel).boundingBox();
        expect(b.x, sel).toBeGreaterThanOrEqual(0); expect(b.x + b.width, sel).toBeLessThanOrEqual(v.width + 1);
        expect(b.y, sel).toBeGreaterThanOrEqual(0); expect(b.y + b.height, sel).toBeLessThanOrEqual(v.height + 1);
      }
      expect(await page.locator(canvas).evaluate((c) => c.width > 100 && c.height > 100)).toBe(true);
      expect(await noScroll()).toBe(true);
      await page.locator("#gameMenuBtn").click();
    }
  });
}

test("with reduced motion both new games still start and play", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await playRunner(page);
  await page.keyboard.press("Space");
  await grnRun(page, 60);
  expect(await page.evaluate(() => grn.dist)).toBeGreaterThan(0);
  await page.locator("#gameMenuBtn").click();
  await page.locator('.gm-card[data-id="snake"]').click();
  await page.evaluate(() => { gsn.manual = true; });
  await page.keyboard.press("ArrowUp");
  await page.evaluate(() => gsnStep());
  expect(await page.evaluate(() => gsn.snake[0].y)).toBeLessThan(6);
});
