// Clicking empty space must be calm: no flicker (nothing is redrawn), no thin "selection line" from a shaky click,
// while a real drag still draws the selection box and a click still clears the selection.
const { test, expect } = require("./fixtures");

async function shelves(page) {
  await page.evaluate(() => {
    state.icons.length = 0;
    for (let k = 0; k < 2; k++) {
      const w = createItem("widget", { kind: "group", label: "Shelf " + k, wx: 40 + k * 360, wy: 160, pw: 320, ph: 220, opacity: 0.25, blur: false, color: "#0b0f1a", parentId: null });
      state.icons.push(w);
      for (let i = 0; i < 3; i++) state.icons.push(createItem("bookmark", { label: "S" + k + i, url: "https://a" + k + i + ".example", x: i, y: 0, parentId: w.id }));
    }
    state.icons.push(createItem("bookmark", { label: "Loose", url: "https://loose.example", x: 9, y: 4, parentId: null }));
    save(); render();
  });
}
const visibleBands = (page) => page.evaluate(() => [...document.querySelectorAll(".rubberband-box")].filter((b) => getComputedStyle(b).display !== "none").length);
const watchRebuilds = (page) => page.evaluate(() => {
  window.__rebuilt = 0;
  new MutationObserver((m) => m.forEach((r) => r.removedNodes.forEach((n) => { if (n.classList && (n.classList.contains("icon") || n.classList.contains("widget"))) window.__rebuilt++; }))).observe(document.getElementById("webtop"), { childList: true, subtree: true });
});

test("clicking empty space redraws nothing, so icons and shelves do not flicker", async ({ openApp }) => {
  const page = await openApp("laptop");
  await shelves(page); await watchRebuilds(page);
  await page.mouse.click(900, 600);
  await page.mouse.click(900, 650);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.__rebuilt)).toBe(0);
});

test("a click with a shaky hand does not draw a selection line, on the desktop or inside a shelf", async ({ openApp }) => {
  const page = await openApp("laptop");
  await shelves(page);
  for (const [x, y] of [[900, 600], [200, 340]]) {            // empty desktop, and empty space inside the first shelf
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + 3, y + 1); await page.waitForTimeout(60);
    expect(await visibleBands(page)).toBe(0);
    await page.mouse.up();
  }
});

test("a real drag still draws the selection box and selects the icons it touches", async ({ openApp }) => {
  const page = await openApp("laptop");
  await shelves(page);
  const loose = await page.locator('#gridLayer > .icon').first().boundingBox();
  await page.mouse.move(loose.x - 30, loose.y - 30); await page.mouse.down();
  await page.mouse.move(loose.x + loose.width + 20, loose.y + loose.height + 20, { steps: 6 });
  expect(await visibleBands(page)).toBe(1);
  await page.mouse.up();
  expect(await visibleBands(page)).toBe(0);
  expect(await page.locator("#gridLayer > .icon.selected").count()).toBe(1);
});

test("clicking empty space still clears the selection", async ({ openApp }) => {
  const page = await openApp("laptop");
  await shelves(page);
  await page.evaluate(() => { selected = new Set([state.icons.find((i) => i.label === "Loose").id]); updateSelectionClasses(); });
  await expect(page.locator("#gridLayer > .icon.selected")).toHaveCount(1);
  await page.mouse.click(900, 600);
  await expect(page.locator(".icon.selected")).toHaveCount(0);
  expect(await page.evaluate(() => selected.size)).toBe(0);
});
