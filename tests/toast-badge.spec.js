// No permanent status line; short messages fade by themselves. The folder count grows and shrinks with the icon size.
const { test, expect } = require("./fixtures");

test("there is no status line, and nothing counts the webtop on every redraw", async ({ openApp }) => {
  const page = await openApp("laptop");
  expect(await page.locator("#status").count()).toBe(0);
  expect(await page.evaluate(() => [typeof webtopCounts, typeof webtopStatusText])).toEqual(["undefined", "undefined"]);
  expect(await page.locator("body").innerText()).not.toMatch(/items? on webtop/);
});

test("short messages show as a pill and fade away by themselves", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => { sceneSaveCurrent("Fresh"); });
  const toast = page.locator("#toast");
  await expect(toast).toHaveText("Scene \u201CFresh\u201D saved");
  await expect(toast).toHaveClass(/show/);
  expect(await toast.getAttribute("role")).toBe("status");                           // screen readers announce it
  await expect(toast).not.toHaveClass(/show/, { timeout: 6000 });                       // gone after a few seconds
  await page.evaluate(() => { statusEl.textContent = "First"; statusEl.textContent = "Second"; });
  await expect(toast).toHaveText("Second");
  await page.evaluate(() => { statusEl.textContent = ""; });
  await expect(toast).not.toHaveClass(/show/);
});

test("multi-select still tells you how many are selected", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => { toggleMultiSelect(); selectAllInContext(null); });
  await expect(page.locator("#toast")).toHaveText("6 selected");
});

test("the folder count is easy to read and follows the icon size", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => {
    const s = nextFreeSlot(null); const f = createItem("folder", { label: "Stuff", x: s.x, y: s.y, parentId: null }); state.icons.push(f);
    for (let i = 0; i < 12; i++) state.icons.push(createItem("bookmark", { label: "B" + i, url: "https://b" + i + ".example", x: i % 4, y: Math.floor(i / 4), parentId: f.id }));
    render();
  });
  const measure = async (scale) => {
    await page.evaluate((s) => { state.iconScale = s; applyIconScale(); render(); }, scale);
    return page.locator("#gridLayer > .icon", { hasText: "Stuff" }).evaluate((icon) => {
      const b = icon.querySelector(".count-badge"), g = icon.querySelector(".icon-glyph"), bs = getComputedStyle(b), br = b.getBoundingClientRect(), gr = g.getBoundingClientRect();
      return { text: b.textContent, font: parseFloat(bs.fontSize), h: br.height, w: br.width, icon: gr.width, overflowRight: br.right - gr.right, within: br.left >= gr.left - 2 && br.top >= gr.top - gr.width * 0.4 };
    });
  };
  const small = await measure(0.5), normal = await measure(1), big = await measure(1.5);
  expect(normal.text).toBe("12");
  expect(normal.font).toBeGreaterThanOrEqual(13);                                       // was 7.5px: now readable at the normal size
  expect(small.font).toBeGreaterThanOrEqual(11);                                        // never below a readable size
  expect(small.font).toBeLessThan(normal.font); expect(normal.font).toBeLessThan(big.font);   // grows and shrinks with the icon
  expect(big.font / normal.font).toBeGreaterThan(1.2);
  expect(big.h).toBeGreaterThan(normal.h); expect(normal.h).toBeGreaterThan(small.h - 0.01);
  expect(Math.abs(normal.h - normal.font * 1.5)).toBeLessThan(1.5);                    // the pill is sized from the font
  for (const m of [small, normal, big]) { expect(m.w).toBeGreaterThanOrEqual(m.h - 1); expect(m.overflowRight).toBeLessThan(m.icon * 0.5); }
  await page.evaluate(() => { const f = state.icons.find((i) => i.label === "Stuff"); for (let i = 0; i < 100; i++) state.icons.push(createItem("bookmark", { label: "X" + i, url: "https://x" + i + ".example", x: 0, y: 0, parentId: f.id })); render(); });
  expect(await page.locator("#gridLayer > .icon", { hasText: "Stuff" }).locator(".count-badge").textContent()).toBe("99+");
});
