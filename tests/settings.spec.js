// Settings: five clear tabs, short labels, and explanations behind (i) buttons instead of always-visible text.
const { test, expect } = require("./fixtures");

const open = async (page) => { await page.locator("#settingsBtn").click(); await expect(page.locator("#settingsPop")).toBeVisible(); };

test("Settings has five clearly named tabs, and the old Usernote tab now lives under Layout", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await expect(page.locator("#settingsTabs .stab")).toHaveText(["Look", "Display", "Wallpaper", "Layout", "More"]);
  await page.locator('#settingsTabs [data-tab="layout"]').click();
  await expect(page.locator("#noteShowToggle")).toBeVisible();
  await expect(page.locator("#userNoteInput")).toBeVisible();
  await page.locator('#settingsTabs [data-tab="look"]').click();
  await expect(page.locator("#themeGrid")).toBeVisible();
  await expect(page.locator("#sceneList")).toBeAttached();
});

test("(i) buttons open and close their explanation, one at a time, and are labelled for screen readers", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  const theme = page.locator('.info-btn[aria-controls="info-theme"]'), scenes = page.locator('.info-btn[aria-controls="info-scenes"]');
  await expect(page.locator("#info-theme")).toBeHidden();
  await expect(theme).toHaveAttribute("aria-expanded", "false");
  await expect(theme).toHaveAttribute("aria-label", /themes/);
  await theme.click();
  await expect(page.locator("#info-theme")).toBeVisible();
  await expect(theme).toHaveAttribute("aria-expanded", "true");
  await scenes.click();                                             // opening another closes the first
  await expect(page.locator("#info-scenes")).toBeVisible();
  await expect(page.locator("#info-theme")).toBeHidden();
  await scenes.click();
  await expect(page.locator("#info-scenes")).toBeHidden();
  await theme.focus(); await page.keyboard.press("Enter");          // keyboard works too
  await expect(page.locator("#info-theme")).toBeVisible();
});

test("every (i) button points at a real explanation", async ({ openApp }) => {
  const page = await openApp("laptop");
  const bad = await page.evaluate(() => [...document.querySelectorAll("#settingsPop .info-btn")].filter((b) => { const t = document.getElementById(b.getAttribute("aria-controls")); return !t || !t.classList.contains("info-text") || !t.hidden; }).map((b) => b.getAttribute("aria-controls")));
  expect(bad).toEqual([]);
  expect(await page.locator("#settingsPop .info-btn").count()).toBeGreaterThanOrEqual(6);
});

test("no tab shows long explanations until asked: the visible helper text stays short", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  for (const tab of ["look", "type", "wallpaper", "layout", "more"]) {
    await page.locator(`#settingsTabs [data-tab="${tab}"]`).click();
    const words = await page.evaluate((t) => [...document.querySelectorAll(`[data-pane="${t}"] .row-sub`)].filter((e) => e.offsetParent).reduce((n, e) => n + e.textContent.trim().split(/\s+/).filter(Boolean).length, 0), tab);
    expect(words, tab).toBeLessThanOrEqual(25);
  }
});

test("the font note about Google Fonts and Fontshare is still available behind its (i)", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await page.locator('#settingsTabs [data-tab="type"]').click();
  await page.locator('.info-btn[aria-controls="info-font"]').click();
  await expect(page.locator("#info-font")).toContainText("Google Fonts");
});

test("the tabs fit on a small phone and the panel never scrolls sideways", async ({ openApp }) => {
  const page = await openApp("phone320");
  await open(page);
  for (const tab of ["look", "type", "wallpaper", "layout", "more"]) {
    await page.locator(`#settingsTabs [data-tab="${tab}"]`).click();
    const over = await page.evaluate(() => { const p = document.getElementById("settingsPop"); return p.scrollWidth - p.clientWidth; });
    expect(over, tab).toBeLessThanOrEqual(1);
  }
});

test("Reset to defaults is the last thing on the More tab, away from the other buttons", async ({ openApp }) => {
  const page = await openApp("laptop");
  await open(page);
  await page.locator('#settingsTabs [data-tab="more"]').click();
  const last = await page.evaluate(() => { const b = [...document.querySelectorAll('[data-pane="more"] button')].filter((x) => x.offsetParent); return b[b.length - 1].id; });
  expect(last).toBe("resetDefaultsBtn");
});
