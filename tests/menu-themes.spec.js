// Menus and submenus follow the theme: icon style on each row, emoji in Sakura, roundness from the theme.
const { test, expect } = require("./fixtures");

const apply = (page, theme, mode) => page.evaluate(([theme, mode]) => { state.theme = theme; state.colorMode = mode; applyAppearance(); render(); }, [theme, mode]);
const openMenus = async (page) => {
  await page.mouse.click(700, 650, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Add widget" }).hover();
  await expect(page.locator(".ctx-menu")).toHaveCount(2);
};
const iconOf = (page, menuIndex, label) => page.locator(".ctx-menu").nth(menuIndex).locator(".ctx-item", { hasText: label }).first().locator(".ctx-icon").evaluate((e) => {
  const s = getComputedStyle(e), sv = e.querySelector("svg");
  return { w: parseFloat(s.width), radius: s.borderRadius, bg: s.backgroundColor, bgImage: s.backgroundImage, border: parseFloat(s.borderTopWidth), shadow: s.boxShadow, color: s.color, emoji: (e.querySelector(".emoji-glyph") || {}).textContent || "", svgW: sv ? parseFloat(getComputedStyle(sv).width) : 0 };
});

test("default look: menu icons and corners are exactly as before", async ({ openApp }) => {
  const page = await openApp("laptop");
  await openMenus(page);
  const top = await iconOf(page, 0, "Refresh");
  expect(top.w).toBe(15); expect(top.border).toBe(0); expect(top.bgImage).toBe("none"); expect(top.emoji).toBe("");
  const r = await page.locator(".ctx-menu").first().evaluate((e) => [getComputedStyle(e).borderRadius, getComputedStyle(e.querySelector(".ctx-item")).borderRadius]);
  expect(r).toEqual(["12px", "7px"]);
});

test("every icon style reaches the menu and the submenu", async ({ openApp }) => {
  const page = await openApp("laptop");
  const cases = {
    aurora: (i) => { expect(i.w).toBe(22); expect(i.radius).toMatch(/50%|\dpx/); expect(i.bgImage).toContain("gradient"); },
    ocean: (i) => { expect(i.w).toBe(22); expect(i.bg).not.toBe("rgba(0, 0, 0, 0)"); expect(i.bgImage).toBe("none"); },
    sunset: (i) => { expect(i.w).toBe(22); expect(i.bgImage).toContain("gradient"); },
    terminal: (i) => { expect(i.w).toBe(22); expect(i.radius).toBe("4px"); expect(i.bg).toBe("rgba(0, 0, 0, 0)"); expect(i.border).toBeGreaterThanOrEqual(1); },
    paper: (i) => { expect(i.w).toBe(22); expect(i.shadow).toContain("2px 2px 0px"); expect(i.border).toBeGreaterThanOrEqual(1); },
    neon: (i) => { expect(i.w).toBe(22); expect(i.shadow).toContain("inset"); },
    sakura: (i) => { expect(i.w).toBe(22); expect(i.emoji.length).toBeGreaterThan(0); expect(i.svgW).toBe(0); },
  };
  for (const [theme, check] of Object.entries(cases)) {
    await apply(page, theme, null);
    await openMenus(page);
    check(await iconOf(page, 0, "Refresh"));                       // the main menu
    check(await iconOf(page, 1, "Generic On369 widgets"));          // its submenu
    await page.mouse.click(60, 700);
    await expect(page.locator(".ctx-menu")).toHaveCount(0);
  }
});

test("Sakura menus use emoji, and the arrow for submenus stays an arrow", async ({ openApp }) => {
  const page = await openApp("laptop");
  await apply(page, "sakura", null);
  await openMenus(page);
  expect((await iconOf(page, 0, "Refresh")).emoji).toBe("\u{1F504}");
  expect(await page.locator(".ctx-menu").first().locator(".ctx-item", { hasText: "Add widget" }).locator(".ctx-chevron svg").count()).toBe(1);
  expect(await page.locator(".ctx-menu").nth(1).locator(".ctx-icon .emoji-glyph").count()).toBeGreaterThan(0);
  await apply(page, "verdant", null);
  await page.mouse.click(60, 700);
  await openMenus(page);
  expect(await page.locator(".ctx-menu .emoji-glyph").count()).toBe(0);
});

test("menus take the theme's roundness, and delete rows keep their warning colour", async ({ openApp }) => {
  const page = await openApp("laptop");
  await apply(page, "terminal", null);
  await page.mouse.click(700, 650, { button: "right" });
  const rad = parseFloat(await page.locator(".ctx-menu").first().evaluate((e) => getComputedStyle(e).borderRadius));
  expect(rad).toBeGreaterThan(3); expect(rad).toBeLessThan(4);
  await page.keyboard.press("Escape"); await page.mouse.click(60, 700);
  await apply(page, "sakura", null);
  await page.mouse.click(700, 650, { button: "right" });
  expect(parseFloat(await page.locator(".ctx-menu").first().evaluate((e) => getComputedStyle(e).borderRadius))).toBeGreaterThan(18);
  await page.keyboard.press("Escape"); await page.mouse.click(60, 700);
  // delete keeps its colour in a styled theme
  await apply(page, "ocean", null);
  await page.locator("#gridLayer > .icon").first().click({ button: "right" });
  const del = page.locator(".ctx-item.danger").first();
  await expect(del).toBeVisible();
  const c = await del.locator(".ctx-icon").evaluate((e) => getComputedStyle(e).backgroundColor);
  const danger = await page.evaluate(() => { const d = document.createElement("i"); d.style.color = getComputedStyle(document.documentElement).getPropertyValue("--danger"); document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
  expect(c).toBe(danger);
});
