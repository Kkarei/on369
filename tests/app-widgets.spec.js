// App widgets: embeds and data widgets for catalog web apps, the Add widget > App widgets menu,
// the extra TradingView modes, and at least one fitting widget in every webtop template. Network is mocked.
const { test, expect } = require("./fixtures");

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
async function mockApis(page) {
  const hits = [];
  await page.context().route((u) => ["en.wikipedia.org", "api.github.com", "dev.to", "data-api.binance.vision", "api.chess.com", "api.frankfurter.dev"].includes(u.hostname), (route) => {
    const u = new URL(route.request().url()); hits.push(u.hostname + u.pathname);
    if (u.hostname === "en.wikipedia.org" && u.pathname.includes("/feed/featured/")) return json(route, { tfa: { title: "Test_page", normalizedtitle: "Test page", extract: "<img src=x onerror=alert(1)> hello", thumbnail: { source: "https://upload.wikimedia.org/x.jpg" }, content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Test" } } } });
    if (u.hostname === "en.wikipedia.org" && u.pathname.includes("/onthisday/")) return json(route, { events: [{ text: "Something old happened", year: 1066, pages: [{ content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Old" } } }] }, { text: "Something newer happened", year: 1999, pages: [] }] });
    if (u.hostname === "en.wikipedia.org") return json(route, { title: "Random one", extract: "Random text", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Random_one" } } });
    if (u.hostname === "api.github.com" && u.pathname.endsWith("/react")) return json(route, { full_name: "facebook/react", html_url: "https://github.com/facebook/react", description: "<b>UI</b> library", stargazers_count: 230000, forks_count: 47000, open_issues_count: 900, pushed_at: new Date().toISOString() });
    if (u.hostname === "api.github.com") return json(route, { message: "Not Found" }, 404);
    if (u.hostname === "dev.to") return json(route, [{ title: "A <i>great</i> post", url: "https://dev.to/x/post", user: { name: "Ann" }, positive_reactions_count: 42, reading_time_minutes: 3 }]);
    if (u.hostname === "data-api.binance.vision") return json(route, [{ symbol: "BTCUSDT", lastPrice: "97000.10", priceChangePercent: "1.25" }, { symbol: "ETHUSDT", lastPrice: "3200.5", priceChangePercent: "-0.80" }]);
    if (u.hostname === "api.chess.com") return json(route, { title: "Daily <u>puzzle</u>", url: "https://www.chess.com/forum/view/daily-puzzles/x", image: "https://images.chesscomfiles.com/x.png" });
    if (u.pathname.endsWith("/currencies")) return json(route, { EUR: "Euro", USD: "United States Dollar", GBP: "British Pound" });
    if (u.pathname.endsWith("/latest")) return json(route, { amount: 100, base: "USD", date: "2026-12-01", rates: { EUR: 92.5 } });
    return json(route, {}, 404);
  });
  return hits;
}
const addFromMenu = async (page, group, name) => {
  await page.mouse.click(700, 600, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Add widget" }).click();
  await page.locator(".ctx-item", { hasText: "App widgets" }).click();
  await page.locator(".ctx-item", { hasText: new RegExp("^\\s*" + group + "\\s*$") }).click();
  await page.locator(".ctx-item", { hasText: name }).first().click();
};
const widgets = (page) => page.evaluate(() => state.icons.filter((i) => i.kind === "tile").map((i) => i.tileType));

test("registry: every app widget is complete and belongs to a real catalog app", async ({ openApp }) => {
  const page = await openApp("laptop");
  const bad = await page.evaluate(() => {
    const out = [], ids = new Set();
    APP_WIDGETS.forEach((d) => {
      if (ids.has(d.id)) out.push("duplicate " + d.id); ids.add(d.id);
      if (!APP_CATALOG[d.app]) out.push(d.id + ": unknown app " + d.app);
      if (!APP_WIDGET_GROUPS.includes(d.group)) out.push(d.id + ": unknown group");
      if (typeof TILE_RENDER[d.type] !== "function" || !TILE_TYPES[d.type] || !TILE_FIELDS[d.type] || !TILE_PREVIEW_COLORS[d.type] || !TILE_WIDGET_SIZE[d.type]) out.push(d.id + ": not registered");
      if (d.kind === "embed" && typeof AW_SRC[d.id] !== "function") out.push(d.id + ": no embed address");
      if (d.kind === "data" && typeof AW_DRAW[d.id] !== "function") out.push(d.id + ": no drawing code");
      if (d.kind === "embed" && d.setup === undefined && !AW_SRC[d.id](tileDefaults(d.type))) out.push(d.id + ": default settings give no embed");
    });
    return out;
  });
  expect(bad).toEqual([]);
  expect(await page.evaluate(() => APP_WIDGETS.length)).toBeGreaterThanOrEqual(20);
});

test("embed addresses: links are turned into the app's embed address, and anything else is refused", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate(() => ({
    yt1: AW_SRC.youtube({ link: "https://www.youtube.com/watch?v=jfKfPfyJRdk&t=5" }), yt2: AW_SRC.youtube({ link: "https://youtu.be/jfKfPfyJRdk" }),
    ytList: AW_SRC.youtube({ link: "https://www.youtube.com/playlist?list=PLabcdefghij1234" }), ytLive: AW_SRC.youtube({ link: "https://www.youtube.com/channel/UCSJ4gkVC6NrvII8umztf0Ow" }),
    ytBad: AW_SRC.youtube({ link: "https://evil.example/watch?v=jfKfPfyJRdk" }), ytJs: AW_SRC.youtube({ link: "javascript:alert(1)" }), ytIframe: AW_SRC.youtube({ link: '<iframe src="https://www.youtube.com/embed/jfKfPfyJRdk"></iframe>' }),
    sp: AW_SRC.spotify({ link: "https://open.spotify.com/intl-fr/playlist/37i9dQZF1DWZeKCadgRdKQ?si=abc" }), spBad: AW_SRC.spotify({ link: "https://open.spotify.com/user/someone" }),
    sc: AW_SRC.soundcloud({ link: "https://soundcloud.com/artist/track?utm=1" }), scBad: AW_SRC.soundcloud({ link: "https://notsoundcloud.com/artist/track" }),
    tw: AW_SRC.twitch({ channel: "https://www.twitch.tv/some_channel" }), twBad: AW_SRC.twitch({ channel: "a b" }),
    li: AW_SRC.lichess({ mode: "puzzle" }), de: AW_SRC.desmos({ kind: "scientific", link: "" }), deGraph: AW_SRC.desmos({ link: "https://www.desmos.com/calculator/abcde12345" }), deBad: AW_SRC.desmos({ link: "https://example.com/calculator/abcde12345" }),
    gg: AW_SRC.geogebra({ link: "https://www.geogebra.org/m/KGn2d4Qd" }), ggBad: AW_SRC.geogebra({ link: "https://www.geogebra.org/about" }),
    ph: AW_SRC.phet({ sim: "ph-scale" }), phBad: AW_SRC.phet({ sim: "../../evil" }),
    cp: AW_SRC.codedemo({ link: "https://codepen.io/team/pen/abCdEf" }), sb: AW_SRC.codedemo({ link: "https://stackblitz.com/edit/my-demo-1" }), rp: AW_SRC.codedemo({ link: "https://replit.com/@user/My-Repl" }), cdBad: AW_SRC.codedemo({ link: "https://example.com/pen/abc" }),
    fg: AW_SRC.figma({ link: "https://www.figma.com/design/AbC123/My-file?node-id=1" }), fgBad: AW_SRC.figma({ link: "https://figma.com.evil.example/file/x" }),
    cv: AW_SRC.canva({ link: "https://www.canva.com/design/DAGatIO09_0/pLS_mXpjtCjA5Efg-l8M6g/view?utm_content=x" }),
    dc: AW_SRC.discord({ server: "123456789012345678" }), dcBad: AW_SRC.discord({ server: "12ab" }),
    gcal: AW_SRC.gcal({ cal: "someone@gmail.com" }), gcalBad: AW_SRC.gcal({ cal: "https://example.com/calendar/embed?src=x" }),
    gdoc: AW_SRC.gfiles({ link: "https://docs.google.com/document/d/e/2PACX-1vAbCdEfGhIjKlMn/pub" }), gsheet: AW_SRC.gfiles({ link: "https://docs.google.com/spreadsheets/d/e/2PACX-1vAbCdEfGhIjKlMn/pubhtml" }),
    gown: AW_SRC.gfiles({ link: "https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit" }), gdrive: AW_SRC.gfiles({ link: "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing" }), gfBad: AW_SRC.gfiles({ link: "https://example.com/document/d/e/2PACX-1vAbCdEfGhIjKlMn/pub" }),
    gm: AW_SRC.gmaps({ link: '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12" width="600"></iframe>' }), gmBad: AW_SRC.gmaps({ link: "https://www.google.com/maps/place/Nairobi" }),
  }));
  expect(r.yt1).toBe("https://www.youtube-nocookie.com/embed/jfKfPfyJRdk"); expect(r.yt2).toBe(r.yt1);
  expect(r.ytList).toBe("https://www.youtube-nocookie.com/embed/videoseries?list=PLabcdefghij1234");
  expect(r.ytLive).toBe("https://www.youtube-nocookie.com/embed/live_stream?channel=UCSJ4gkVC6NrvII8umztf0Ow");
  expect(r.ytIframe).toBe(r.yt1); expect([r.ytBad, r.ytJs]).toEqual([null, null]);
  expect(r.sp).toBe("https://open.spotify.com/embed/playlist/37i9dQZF1DWZeKCadgRdKQ"); expect(r.spBad).toBeNull();
  expect(r.sc).toBe("https://w.soundcloud.com/player/?url=" + encodeURIComponent("https://soundcloud.com/artist/track") + "&color=%23ff5500&auto_play=false&hide_related=true&show_comments=false"); expect(r.scBad).toBeNull();
  expect(r.tw).toContain("https://player.twitch.tv/?channel=some_channel&parent="); expect(r.twBad).toBeNull();
  expect(r.li).toMatch(/^https:\/\/lichess\.org\/training\/frame\?theme=brown&bg=(dark|light)$/);
  expect(r.de).toBe("https://www.desmos.com/scientific"); expect(r.deGraph).toBe("https://www.desmos.com/calculator/abcde12345?embed"); expect(r.deBad).toBeNull();
  expect(r.gg).toContain("https://www.geogebra.org/material/iframe/id/KGn2d4Qd/"); expect(r.ggBad).toBeNull();
  expect(r.ph).toBe("https://phet.colorado.edu/sims/html/ph-scale/latest/ph-scale_en.html"); expect(r.phBad).toBe("https://phet.colorado.edu/sims/html/projectile-motion/latest/projectile-motion_en.html");
  expect(r.cp).toBe("https://codepen.io/team/embed/abCdEf?default-tab=result"); expect(r.sb).toBe("https://stackblitz.com/edit/my-demo-1?embed=1&view=preview");
  expect(r.rp).toBe("https://replit.com/@user/My-Repl?embed=true"); expect(r.cdBad).toBeNull();
  expect(r.fg).toBe("https://www.figma.com/embed?embed_host=on369&url=" + encodeURIComponent("https://www.figma.com/design/AbC123/My-file?node-id=1")); expect(r.fgBad).toBeNull();
  expect(r.cv).toBe("https://www.canva.com/design/DAGatIO09_0/pLS_mXpjtCjA5Efg-l8M6g/view?embed");
  expect(r.dc).toMatch(/^https:\/\/discord\.com\/widget\?id=123456789012345678&theme=(dark|light)$/); expect(r.dcBad).toBeNull();
  expect(r.gcal).toContain("https://calendar.google.com/calendar/embed?"); expect(r.gcal).toContain("src=someone%40gmail.com"); expect(r.gcalBad).toBeNull();
  expect(r.gdoc).toBe("https://docs.google.com/document/d/e/2PACX-1vAbCdEfGhIjKlMn/pub?embedded=true");
  expect(r.gsheet).toBe("https://docs.google.com/spreadsheets/d/e/2PACX-1vAbCdEfGhIjKlMn/pubhtml?widget=true&headers=false");
  expect(r.gown).toBe("https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/preview");
  expect(r.gdrive).toBe("https://drive.google.com/embeddedfolderview?id=1AbCdEfGhIjKlMnOp#grid"); expect(r.gfBad).toBeNull();
  expect(r.gm).toBe("https://www.google.com/maps/embed?pb=!1m18!1m12"); expect(r.gmBad).toBeNull();
});

test("Add widget > App widgets lists the widgets by topic and adds a sandboxed embed that survives redraws", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.mouse.click(700, 600, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Add widget" }).click();
  await page.locator(".ctx-item", { hasText: "App widgets" }).click();
  const groups = (await page.locator(".ctx-menu .ctx-item").allTextContents()).map((t) => t.trim());
  for (const g of ["Media", "Games", "Learn", "Code", "Design", "Google", "Finance", "Chat"]) expect(groups).toContain(g);
  await page.keyboard.press("Escape");
  await addFromMenu(page, "Media", "YouTube");
  expect(await widgets(page)).toContain("app-youtube");
  const frame = page.locator('#tvLayer iframe[title="YouTube"]');
  await expect(frame).toHaveCount(1);
  expect(await frame.getAttribute("src")).toBe("https://www.youtube-nocookie.com/embed/jfKfPfyJRdk");
  expect(await frame.getAttribute("sandbox")).toContain("allow-scripts");
  expect(await frame.getAttribute("sandbox")).not.toContain("allow-top-navigation");
  await frame.evaluate((f) => { f.dataset.mark = "same"; });
  await page.evaluate(() => { render(); render(); });                                   // a redraw must not reload (and restart) the video
  await expect(page.locator('#tvLayer iframe[title="YouTube"]')).toHaveAttribute("data-mark", "same");
  const label = await page.locator("#gridLayer .tile-widget .widget-title").first().textContent();
  expect(label).toContain("YouTube");
});

test("widgets that need a link open their settings, and say what is wrong with a bad link", async ({ openApp }) => {
  const page = await openApp("laptop");
  await addFromMenu(page, "Media", "Twitch");
  await expect(page.locator(".widget-pop")).toBeVisible();
  await expect(page.locator(".widget-pop")).toContainText("Channel name");
  await expect(page.locator(".tile-widget .t-hint")).toContainText("Twitch");
  await page.locator('.widget-pop input[type="text"]').fill("a b");
  await page.locator('.widget-pop input[type="text"]').dispatchEvent("change");
  await expect(page.locator(".tile-widget .t-hint")).toContainText("doesn't look like");
  await page.locator('.widget-pop input[type="text"]').fill("some_channel");
  await page.locator('.widget-pop input[type="text"]').dispatchEvent("change");
  await expect(page.locator('#tvLayer iframe[title="Twitch"]')).toHaveCount(1);
});

test("data widgets read the app's public service and show text as text", async ({ openApp }) => {
  const page = await openApp("laptop"); const hits = await mockApis(page);
  await page.evaluate(() => {
    ["app-wikipedia", "app-github", "app-devto", "app-binance", "app-chesscom", "app-converter"].forEach((t, i) => addTileWidget(t, 20 + (i % 3) * 330, 80 + Math.floor(i / 3) * 380));
  });
  const w = (t) => page.locator(".tile-widget .t-aw-" + t.replace("app-", ""));
  await expect(w("wikipedia")).toContainText("Test page");
  await expect(w("wikipedia").locator(".aw-text")).toContainText("<img src=x onerror=alert(1)> hello");
  await expect(w("github")).toContainText("facebook/react"); await expect(w("github")).toContainText("230k");
  await expect(w("github")).toContainText("microsoft/vscode");                                  // a repo that isn't found is listed, not hidden
  await expect(w("devto")).toContainText("A <i>great</i> post");
  await expect(w("binance")).toContainText("BTC/USDT"); await expect(w("binance")).toContainText("+1.25%"); await expect(w("binance")).toContainText("-0.80%");
  await expect(w("chesscom")).toContainText("Daily <u>puzzle</u>");
  await expect(w("converter")).toContainText("100 USD = 92.5 EUR");
  expect(await page.locator(".tile-widget .aw-body img[src*='wikimedia']").count()).toBe(1);
  expect(await page.locator(".tile-widget .aw-body i, .tile-widget .aw-body u, .tile-widget .aw-body img:not(.aw-thumb):not(.aw-board)").count()).toBe(0);   // tags inside the data are shown as text, never run
  const before = hits.length;
  await page.evaluate(() => { render(); render(); });
  await expect(w("github")).toContainText("facebook/react");
  expect(hits.length).toBe(before);                                                      // redraws use the saved answer, not the network
});

test("a service that is down gives a short message, not a broken widget", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.context().route("https://dev.to/**", (r) => r.fulfill({ status: 429, body: "" }));
  await page.evaluate(() => addTileWidget("app-devto", 40, 100));
  await expect(page.locator(".tile-widget .t-aw-devto .t-hint")).toContainText("busy");
});

test("TradingView tiles gain calendar, heatmaps, forex rates, analysis and top stories", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate(() => Object.fromEntries(["calendar", "heatmap", "cryptoheat", "forexrates", "analysis", "stories", "tape", "weird"].map((m) => [m, tvConfig({ mode: m, theme: "dark", symbol: "OANDA:XAUUSD", custom: "" }).script])));
  expect(r).toEqual({ calendar: "events", heatmap: "stock-heatmap", cryptoheat: "crypto-coins-heatmap", forexrates: "forex-cross-rates", analysis: "technical-analysis", stories: "timeline", tape: "ticker-tape", weird: "market-quotes" });
  await addFromMenu(page, "Finance", "TradingView: economic calendar");
  expect(await page.evaluate(() => state.icons.filter((i) => i.tileType === "tvchart").map((i) => i.tileProps.mode))).toEqual(["calendar"]);
});

test("the board's add-tile menu keeps app widgets in their own submenu", async ({ openApp }) => {
  const page = await openApp("laptop");
  const labels = await page.evaluate(() => { const b = makeBoard({ id: "b1", name: "T", cols: 6, tiles: [] }); state.icons.push(b); window.__bid = b.id; save(); render(); openAddTileMenu(b, 300, 300); return [...document.querySelectorAll(".ctx-menu .ctx-item")].map((e) => e.textContent.trim()); });
  expect(labels.some((l) => l.includes("App widgets"))).toBe(true);
  expect(labels.some((l) => l.includes("YouTube") || l.includes("Wikipedia"))).toBe(false);
  await page.locator(".ctx-item", { hasText: "App widgets" }).click();
  await page.locator(".ctx-item", { hasText: /^\s*Learn\s*$/ }).click();
  await page.locator(".ctx-item", { hasText: "Wikipedia" }).click();
  expect(await page.evaluate(() => state.icons.find((i) => i.id === window.__bid).tiles.map((t) => t.type))).toEqual(["app-wikipedia"]);
});

test("Ctrl+K can add an app widget", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.keyboard.press("Control+k");
  await page.locator(".cmdk-input").fill("add a spotify widget");
  await expect.poll(() => page.evaluate(() => cmdkRows[0] && cmdkRows[0].title)).toBe("Add a Spotify widget");
  await page.keyboard.press("Enter");
  expect(await widgets(page)).toContain("app-spotify");
});

test("every webtop template has at least one widget made for its apps, laid out without overlaps", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate(() => BOARD_PRESETS.filter((p) => p.id !== "blank").map((p) => {
    const special = p.tiles.filter(([t, , , , , props]) => t.startsWith("app-") || t === "markets" || (t === "tvchart" && ["calendar", "heatmap", "cryptoheat", "forexrates", "analysis", "stories"].includes((props || {}).mode)));
    const tiles = p.tiles.map(([type, col, row, w, h]) => ({ type, col, row, w, h }));
    const overlaps = [], outside = [], unknown = [];
    tiles.forEach((a, i) => {
      if (a.col + a.w > p.cols) outside.push(a.type + "@" + a.col + "," + a.row);
      if (typeof TILE_RENDER[a.type] !== "function") unknown.push(a.type);
      tiles.slice(i + 1).forEach((b) => { if (a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.h && b.row < a.row + a.h) overlaps.push(a.type + "/" + b.type); });
    });
    return { id: p.id, specials: special.map((s) => s[0]), overlaps, outside, unknown };
  }));
  expect(r.length).toBeGreaterThanOrEqual(14);
  for (const p of r) {
    expect(p.specials.length, p.id + " needs at least one app widget").toBeGreaterThanOrEqual(1);
    expect(p.overlaps, p.id + " overlaps").toEqual([]); expect(p.outside, p.id + " outside the board").toEqual([]); expect(p.unknown, p.id + " unknown tile").toEqual([]);
  }
});

test("creating a webtop from every template draws all its widgets without errors", async ({ openApp }) => {
  const page = await openApp("laptop"); await mockApis(page);
  const ids = await page.evaluate(() => BOARD_PRESETS.map((p) => p.id));
  for (const id of ids) {
    await page.evaluate((id) => { const p = BOARD_PRESETS.find((x) => x.id === id); createWebtopFromTemplate(p, ""); }, id);
    await page.waitForTimeout(150);
    const n = await page.evaluate(() => document.querySelectorAll("#webtop .board-widget .tile").length);
    if (id !== "blank") expect(n, id).toBeGreaterThan(0);
  }
});
