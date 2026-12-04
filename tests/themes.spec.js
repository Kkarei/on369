// Themes: 12 themes, each with a light and a dark look, the Dark mode switch, icon styles, readable colours, saved choices.
const { test, expect } = require("./fixtures");

const apply = (page, theme, mode) => page.evaluate(([theme, mode]) => { state.theme = theme; state.colorMode = mode; applyAppearance(); render(); }, [theme, mode]);
const rootVar = (page, name) => page.evaluate((n) => document.documentElement.style.getPropertyValue(n), name);

test("registry: every theme is complete, has both looks and a known icon style and font", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate(() => {
    const out = [], ids = new Set(), styles = ["tint", "glass", "solid", "gradient", "outline", "ink", "neon", "emoji"], need = ["bg0", "bg1", "accent", "warm", "danger", "text", "sw2"];
    THEMES.forEach((t) => {
      if (ids.has(t.id)) out.push("duplicate " + t.id); ids.add(t.id);
      if (!styles.includes(t.icons)) out.push(t.id + ": icon style " + t.icons);
      if (!["dark", "light"].includes(t.native)) out.push(t.id + ": native mode");
      if (t.font && fontChoice(t.font).id !== t.font) out.push(t.id + ": unknown font " + t.font);
      ["dark", "light"].forEach((m) => need.forEach((k) => { if (!/^#[0-9a-f]{6}$/i.test((t[m] || {})[k] || "")) out.push(t.id + "." + m + "." + k); }));
    });
    return { out, n: THEMES.length };
  });
  expect(r.out).toEqual([]);
  expect(r.n).toBe(12);
  expect(await page.evaluate(() => THEMES.slice(0, 5).map((t) => t.id))).toEqual(["verdant", "noctis", "daylight", "dune", "graphite"]);   // the originals stay first
});

test("every palette is readable: text, secondary text, accent and text on accent", async ({ openApp }) => {
  const page = await openApp("laptop");
  const bad = await page.evaluate(() => {
    const out = [];
    THEMES.forEach((t) => ["dark", "light"].forEach((m) => {
      const p = t[m], v = paletteVars(p, m), id = t.id + "/" + m;
      const c = (a, b) => contrastOf(a, b);
      if (c(p.text, p.bg0) < 7) out.push(id + " text " + c(p.text, p.bg0).toFixed(1));
      if (c(v["--text-secondary"], p.bg0) < 3.6) out.push(id + " secondary " + c(v["--text-secondary"], p.bg0).toFixed(1));
      if (c(p.accent, p.bg0) < 3) out.push(id + " accent " + c(p.accent, p.bg0).toFixed(1));
      if (t.css && m === t.native) return;                                              // the original themes keep their own colours in their own mode
      if (c(v["--on-accent"], p.accent) < 4.5) out.push(id + " on-accent " + c(v["--on-accent"], p.accent).toFixed(1));
    }));
    return out;
  });
  expect(bad).toEqual([]);
});

test("the default look is untouched: Verdant dark uses the page's own colours, nothing is overridden", async ({ openApp }) => {
  const page = await openApp("laptop");
  expect(await page.evaluate(() => [state.theme, state.colorMode, document.documentElement.dataset.mode, document.documentElement.dataset.icons])).toEqual(["verdant", null, "dark", "tint"]);
  expect(await rootVar(page, "--bg-0")).toBe(""); expect(await rootVar(page, "--radius")).toBe(""); expect(await rootVar(page, "--on-accent")).toBe("");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg-0").trim().toLowerCase())).toBe("#0f1a14");
  await apply(page, "daylight", null);                                                          // Daylight is light by itself
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe("light");
  expect(await rootVar(page, "--bg-0")).toBe("");
});

test("Dark mode: light, dark and auto work for every theme", async ({ openApp }) => {
  const page = await openApp("laptop");
  await apply(page, "verdant", "light");
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe("light");
  expect((await rootVar(page, "--bg-0")).toLowerCase()).toBe("#eef6f1");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("light");
  await apply(page, "daylight", "dark");
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe("dark");
  expect((await rootVar(page, "--bg-0")).toLowerCase()).toBe("#14171f");
  // every theme in both modes puts its own background on the page
  for (const id of await page.evaluate(() => THEMES.map((t) => t.id))) for (const m of ["dark", "light"]) {
    await apply(page, id, m);
    const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg-0").trim().toLowerCase());
    expect(bg, id + " " + m).toBe(await page.evaluate(([id, m]) => themePalette(themeById(id), m).bg0.toLowerCase(), [id, m]));
  }
  // auto follows the device
  await page.emulateMedia({ colorScheme: "light" });
  await apply(page, "noctis", "auto");
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.mode)).toBe("dark");
});

test("Settings > Look has the Dark mode switch and the theme cards", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.locator("#settingsBtn").click();
  await expect(page.locator("#modeSeg button")).toHaveText(["\u2600 Light", "Auto", "\u263E Dark"]);
  await expect(page.locator("#modeSeg button.active")).toHaveText("\u263E Dark");               // Verdant is dark
  await page.locator("#modeSeg button", { hasText: "Light" }).click();
  expect(await page.evaluate(() => [state.colorMode, document.documentElement.dataset.mode])).toEqual(["light", "light"]);
  await expect(page.locator("#modeSeg button.active")).toHaveText("\u2600 Light");
  await page.locator("#modeSeg button", { hasText: "Auto" }).click();
  await expect(page.locator("#modeNote")).toContainText("Following your device");
  await expect(page.locator("#themeGrid .theme-card")).toHaveCount(12);
  await page.locator("#themeGrid .theme-card", { hasText: "Neon" }).click();
  expect(await page.evaluate(() => [state.theme, document.documentElement.dataset.icons, document.documentElement.dataset.theme])).toEqual(["neon", "neon", "neon"]);
  await expect(page.locator("#themeGrid .theme-card.active")).toHaveText("Neon");
  await expect(page.locator('#themeGrid .theme-swatch[data-icons="neon"] .icon-glyph')).toHaveCount(2);     // the card previews the icon style
});

test("icon styles change the shape and background of the icons", async ({ openApp }) => {
  const page = await openApp("laptop");
  const look = () => page.locator("#gridLayer > .icon .icon-glyph").first().evaluate((e) => { const s = getComputedStyle(e); return { radius: s.borderRadius, bg: s.backgroundColor, bgImage: s.backgroundImage, border: s.borderTopWidth, shadow: s.boxShadow, svgFilter: e.querySelector("svg") ? getComputedStyle(e.querySelector("svg")).filter : "", emoji: !!e.querySelector(".emoji-glyph") }; });
  await apply(page, "verdant", null);
  const base = await look();
  await apply(page, "aurora", null); let l = await look();
  expect(l.radius).toMatch(/50%|^\d+(\.\d+)?px/); expect(l.bgImage).toContain("gradient");
  await apply(page, "terminal", null); l = await look();
  expect(l.radius).toBe("4px"); expect(l.bg).toBe("rgba(0, 0, 0, 0)"); expect(parseFloat(l.border)).toBeGreaterThanOrEqual(1);
  await apply(page, "ocean", null); l = await look();
  expect(l.svgFilter).toContain("invert"); expect(l.bg).not.toBe(base.bg);
  await apply(page, "sunset", null); l = await look();
  expect(l.bgImage).toContain("gradient"); expect(l.svgFilter).toContain("invert");
  await apply(page, "paper", null); l = await look();
  expect(l.shadow).toContain("3px 3px 0px"); expect(l.svgFilter).toContain("grayscale");
  await apply(page, "neon", null); l = await look();
  expect(l.shadow).toContain("inset");
  await apply(page, "sakura", null); l = await look();
  expect(l.emoji).toBe(true);
  await apply(page, "verdant", null); l = await look();
  expect(l.emoji).toBe(false); expect(l.bgImage).toBe("none");                                 // back to the original look
});

test("Sakura draws on369's own icons, folders and tab groups as emoji; website icons are left alone", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => { const s = nextFreeSlot(null); state.icons.push(createItem("folder", { label: "Stuff", x: s.x, y: s.y, parentId: null })); });
  await apply(page, "sakura", null);
  const emojis = await page.locator("#gridLayer > .icon .emoji-glyph").allTextContents();
  expect(emojis.length).toBeGreaterThanOrEqual(4);
  expect(emojis).toContain("\u{1F4C1}"); expect(emojis).toContain("\u{1F9EE}");
  await apply(page, "verdant", null);
  expect(await page.locator("#gridLayer .emoji-glyph").count()).toBe(0);
});

test("a theme's own font is used until you pick one, and your pick always wins", async ({ openApp }) => {
  const page = await openApp("laptop");
  await apply(page, "terminal", null);
  expect(await page.evaluate(() => document.documentElement.dataset.font)).toBe("jetbrains");
  await page.evaluate(() => { state.fontFamily = "lora"; applyAppearance(); });
  expect(await page.evaluate(() => document.documentElement.dataset.font)).toBe("lora");
  await page.evaluate(() => { state.fontFamily = "default"; applyAppearance(); });
  await apply(page, "verdant", null);
  expect(await page.evaluate(() => document.documentElement.dataset.font)).toBe("default");
});

test("corner roundness follows the theme and the choices are saved", async ({ openApp }) => {
  const page = await openApp("laptop");
  await apply(page, "sunset", "light"); await page.evaluate(() => save());
  expect(await rootVar(page, "--radius")).toBe("24px");
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForFunction(() => typeof state !== "undefined" && state.icons && state.icons.length);
  expect(await page.evaluate(() => [state.theme, state.colorMode, document.documentElement.dataset.mode, document.documentElement.dataset.icons])).toEqual(["sunset", "light", "light", "gradient"]);
  await apply(page, "verdant", null);
  expect(await rootVar(page, "--radius")).toBe("");
});

test("Ctrl+K switches theme and dark mode; scenes remember light or dark", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.keyboard.press("Control+k");
  await page.locator(".cmdk-input").fill("switch to light mode");
  await expect.poll(() => page.evaluate(() => cmdkRows[0] && cmdkRows[0].title)).toBe("Switch to light mode");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe("light");
  await page.evaluate(() => { state.theme = "ocean"; state.colorMode = "light"; applyAppearance(); sceneSaveCurrent("Bright ocean"); state.theme = "verdant"; state.colorMode = "dark"; applyAppearance(); });
  await page.evaluate(() => sceneApply(state.scenes[0].id));
  expect(await page.evaluate(() => [state.theme, state.colorMode, document.documentElement.dataset.mode])).toEqual(["ocean", "light", "light"]);
  expect(await page.evaluate(() => state.scenes[0].colorMode)).toBe("light");
});

test("Settings > More has a short Credits list, and CREDITS.md-style facts are shown", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.locator("#settingsBtn").click();
  await page.locator('.stab[data-tab="more"], [data-tab="more"]').first().click();
  const box = page.locator("#creditsBox");
  await expect(box).toBeVisible();
  await box.locator("summary").click();
  await expect(box).toContainText("Emoji");
  await expect(box).toContainText("CC BY 4.0");
  expect(await box.locator("li").count()).toBeLessThanOrEqual(8);                                   // short
});
