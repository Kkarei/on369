// The status line at the bottom left counts what you can see on the webtop: icons (also inside shelves) and widgets (also board tiles).
const { test, expect } = require("./fixtures");

const status = (page) => page.locator("#status");
const clear = (page) => page.evaluate(() => { state.icons.length = 0; save(); render(); });

test("an empty webtop says 0 items; loose icons are counted as before", async ({ openApp }) => {
  const page = await openApp("laptop");
  await expect(status(page)).toHaveText("6 items on webtop");                         // the default apps
  await clear(page);
  await expect(status(page)).toHaveText("0 items on webtop");
  await page.evaluate(() => { const s = nextFreeSlot(null); state.icons.push(createItem("bookmark", { label: "A", url: "https://a.example", x: s.x, y: s.y, parentId: null })); render(); });
  await expect(status(page)).toHaveText("1 item on webtop");
});

test("widgets alone are counted, and icons inside shelves count as items", async ({ openApp }) => {
  const page = await openApp("laptop");
  await clear(page);
  await page.evaluate(() => { addClockWidget(40, 120); addTileWidget("note", 360, 120); });
  await expect(status(page)).toHaveText("2 widgets on webtop");
  await page.evaluate(() => { const g = addWidget(700, 120, []); for (let i = 0; i < 3; i++) state.icons.push(createItem("bookmark", { label: "S" + i, url: "https://s" + i + ".example", x: i, y: 0, parentId: g.id })); render(); });
  await expect(status(page)).toHaveText("3 items \u00B7 3 widgets on webtop");
  await page.evaluate(() => { const s = nextFreeSlot(null); state.icons.push(createItem("folder", { label: "F", x: s.x, y: s.y, parentId: null })); const f = state.icons.find((i) => i.label === "F"); state.icons.push(createItem("bookmark", { label: "inside", url: "https://i.example", x: 0, y: 0, parentId: f.id })); render(); });
  await expect(status(page)).toHaveText("4 items \u00B7 3 widgets on webtop");        // the folder counts once, not its contents
});

test("a template webtop counts its apps and its tiles, even with nothing loose on the webtop", async ({ openApp }) => {
  const page = await openApp("laptop");
  await clear(page);
  const expected = await page.evaluate(() => {
    const p = BOARD_PRESETS.find((x) => x.id === "developer");
    createWebtopFromTemplate(p, "");
    return { tiles: p.tiles.length, apps: p.apps.length };
  });
  const text = await status(page).textContent();
  const m = /^(\d+) items? \u00B7 (\d+) widgets? on webtop$/.exec(text.trim());
  expect(m, text).not.toBeNull();
  expect(Number(m[1])).toBe(expected.apps);                                           // the apps shelf
  expect(Number(m[2])).toBe(expected.tiles);                                          // every tile in the board
  expect(await page.evaluate(() => childrenOf(null).length)).toBe(0);                 // yet nothing is loose: this was the "0 items" case
});

test("each webtop counts only its own things, and one widget is singular", async ({ openApp }) => {
  const page = await openApp("laptop");
  await clear(page);
  await page.evaluate(() => { addClockWidget(40, 120); });
  await expect(status(page)).toHaveText("1 widget on webtop");
  await page.evaluate(() => { const id = addWebtop("Second", "\u2B50"); renderWebtopTabs(); switchWebtop(id); });
  await expect(status(page)).toHaveText("0 items on webtop");
  await page.evaluate(() => { addTileWidget("note", 40, 120); addTileWidget("todo", 400, 120); });
  await expect(status(page)).toHaveText("2 widgets on webtop");
  await page.evaluate(() => switchWebtop("main"));
  await expect(status(page)).toHaveText("1 widget on webtop");
});

test("multi-select still shows how many are selected", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => { toggleMultiSelect(); selectAllInContext(null); });
  await expect(status(page)).toHaveText("6 selected");
});
