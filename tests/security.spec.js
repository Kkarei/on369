// Security: hostile data can't become markup or script, the Content-Security-Policy is real and doesn't break the app,
// messages from other pages are ignored, and embeds / the TradingView host are locked down.
const { test, expect } = require("./fixtures");

const PAYLOAD = `"><img src=x onerror="window.__xss=(window.__xss||0)+1">`;
const watchViolations = (page) => page.addInitScript(() => { window.__csp = []; document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI)); });
const violations = (page) => page.evaluate(() => window.__csp || []);

/* ---------- the Content-Security-Policy ---------- */
test("the policy forbids inline scripts, eval, plugins and a changed <base>", async ({ openApp }) => {
  const page = await openApp("laptop");
  const csp = await page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]').content);
  const dir = (n) => (csp.split(";").map((s) => s.trim()).find((s) => s.startsWith(n + " ")) || "").split(/\s+/).slice(1);
  expect(dir("script-src")).toContain("'self'");
  expect(dir("script-src")).not.toContain("'unsafe-inline'"); expect(dir("script-src")).not.toContain("'unsafe-eval'");
  expect(dir("script-src").filter((h) => h.startsWith("http"))).toEqual(["https://s3.tradingview.com"]);          // the only outside script host
  expect(dir("object-src")).toEqual(["'none'"]); expect(dir("base-uri")).toEqual(["'self'"]); expect(dir("default-src")).toEqual(["'self'"]);
  expect(await page.locator('script:not([src]):not([type="application/ld+json"])').count()).toBe(0);              // no inline scripts left (the JSON-LD block is data, not code)
});

test("the policy is enforced: an injected inline script, eval inside a script file, and an outside script are all refused", async ({ openApp }) => {
  const page = await openApp("laptop"); page.expectCspErrors = true;
  await watchViolations(page); await page.reload(); await page.waitForFunction(() => typeof state !== "undefined" && state.icons);
  // a script file from this site is allowed, but the eval inside it is not (Playwright's own evaluate() skips that rule, so test it from a real script)
  const r = await page.evaluate(async () => {
    const s = document.createElement("script"); s.textContent = "window.__pwn = 1"; document.body.appendChild(s);
    const p = document.createElement("script"); p.src = "tests/probe/eval-probe.js"; document.body.appendChild(p);
    const o = document.createElement("script"); o.src = "https://evil.example/x.js"; document.body.appendChild(o);
    await new Promise((r) => setTimeout(r, 500));
    return { pwn: window.__pwn || 0, pwn2: window.__pwn2 || 0, probeRan: window.__probeRan || 0, evalErr: window.__evalErr || "" };
  });
  expect(r.pwn).toBe(0); expect(r.probeRan).toBe(1); expect(r.pwn2).toBe(0); expect(r.evalErr).toBe("EvalError");
  const v = (await violations(page)).join(" | ");
  expect(v).toContain("script-src");
  expect(v).toContain("evil.example");
});

test("normal use triggers no policy violations: menus, settings, themes, Discover, widgets, scenes", async ({ openApp }) => {
  const page = await openApp("laptop"); await watchViolations(page); await page.reload(); await page.waitForFunction(() => typeof state !== "undefined" && state.icons);
  await page.context().route("https://s3.tradingview.com/**", (r) => r.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
  await page.locator("#settingsBtn").click();
  for (const t of ["aurora", "sakura", "terminal", "paper", "neon"]) await page.evaluate((t) => setThemeId(t), t);
  await page.locator("#modeSeg button", { hasText: "Light" }).click();
  await page.keyboard.press("Escape");
  await page.evaluate(() => { ["app-youtube", "app-spotify", "app-lichess", "app-phet", "app-photopea", "tvchart", "app-wikipedia", "note"].forEach((t, i) => addTileWidget(t, 20 + (i % 4) * 300, 300 + Math.floor(i / 4) * 280)); sceneSaveCurrent("Sec"); });
  await page.locator("#discoverBtn").click();
  await page.locator(".disc-tab", { hasText: "User Suggested" }).click();
  await page.evaluate(() => { windows.slice().forEach((w) => closeWindowNow(w.id)); });
  await page.mouse.click(1100, 650, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Add widget" }).hover();
  await page.waitForTimeout(600);
  expect(await violations(page)).toEqual([]);
});

test("every embed site we can produce is allowed by the policy's frame-src", async ({ openApp }) => {
  const page = await openApp("laptop");
  const bad = await page.evaluate(() => {
    const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
    const allowed = (csp.split(";").map((s) => s.trim()).find((s) => s.startsWith("frame-src ")) || "").split(/\s+/).slice(1);
    const ok = (u) => allowed.some((a) => a === "'self'" ? u.origin === location.origin : a.includes("*") ? u.hostname.endsWith(a.replace("https://*", "")) : a === u.origin);
    const samples = { youtube: { link: "https://youtu.be/jfKfPfyJRdk" }, spotify: { link: "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ" }, soundcloud: { link: "https://soundcloud.com/a/b" },
      twitch: { channel: "some_channel" }, lichess: { mode: "tv" }, gcal: { cal: "someone@gmail.com" }, gfiles: { link: "https://docs.google.com/document/d/e/2PACX-1vAbCdEfGhIjKlMn/pub" },
      gdrive: { link: "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp" }, gmaps: { link: "https://www.google.com/maps/embed?pb=!1m" }, desmos: { kind: "graphing" },
      geogebra: { link: "https://www.geogebra.org/m/KGn2d4Qd" }, phet: { sim: "ph-scale" }, codepen: { link: "https://codepen.io/a/pen/abCdEf" }, jsfiddle: { link: "https://jsfiddle.net/abc12345/" },
      stackblitz: { link: "https://stackblitz.com/edit/my-demo-1" }, replit: { link: "https://replit.com/@u/R" }, figma: { link: "https://www.figma.com/design/AbC123/F" },
      canva: { link: "https://www.canva.com/design/DAGatIO09_0/pLS_mXpjtCjA5Efg-l8M6g/view" }, photopea: {}, finviz: { link: "https://finviz.com/embed/map?x=1" }, discord: { server: "123456789012345678" } };
    const fn = { gdrive: "gfiles", codepen: "codedemo", jsfiddle: "codedemo", stackblitz: "codedemo", replit: "codedemo" };
    const out = [];
    Object.entries(samples).forEach(([k, p]) => { const src = AW_SRC[fn[k] || k](p); if(!src) out.push(k + ": no address"); else if(!ok(new URL(src))) out.push(k + ": " + new URL(src).origin + " is not in frame-src"); });
    return out;
  });
  expect(bad).toEqual([]);
});

/* ---------- hostile saved data ---------- */
test("items built from hostile saved data are cleaned: colour, id, url, numbers, keys", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate((P) => {
    const raw = JSON.parse(JSON.stringify({ type: "bookmark", id: P, label: P, color: 'red;background:url(javascript:1)"><img src=x>', url: "javascript:alert(1)", x: "NaN", y: 1e999, parentId: P, space: P, tags: [P, 5, {}], metadata: { ok: 1 } }));
    raw.metadata = JSON.parse('{"__proto__":{"polluted":1},"constructor":{"x":1},"fine":{"a":[1,2]}}');
    const b = createItem("bookmark", raw);
    const w = createItem("webapp", { url: "data:text/html,<script>1</script>", manifestIcon: "javascript:1", themeColor: "url(x)" });
    const wd = createItem("widget", { kind: "board", wx: 1e12, wy: -1e12, pw: -5, ph: "x", opacity: 9, accent: "expression(1)", clockStyle: P.repeat(10), cols: 9999,
      tiles: [{ id: P, type: "note\"><b>", col: -3, row: 1e9, w: 0, h: 99999, p: { a: 1 } }, null, 7, { type: 5 }], tileType: "x y\"z", tileProps: JSON.parse('{"__proto__":{"p":1},"k":"v"}') });
    const app = createItem("app", { appId: P });
    return { b, w, wd, app, polluted: ({}).polluted, hasProto: Object.prototype.hasOwnProperty.call(b.metadata, "__proto__") };
  }, PAYLOAD);
  expect(r.b.id).toMatch(/^[\w-]{1,40}$/); expect(r.b.color).toBe("#7c9fff"); expect(r.b.url).toBe("");
  expect(r.b.x).toBe(0); expect(r.b.y).toBe(0); expect(r.b.parentId).toBeNull(); expect(r.b.space).toBeUndefined(); expect(r.b.tags).toEqual([PAYLOAD]);
  expect(r.hasProto).toBe(false); expect(r.polluted).toBeUndefined(); expect(r.b.metadata.fine).toEqual({ a: [1, 2] });
  expect(r.w.url).toBe(""); expect(r.w.manifestIcon).toBeNull(); expect(r.w.themeColor).toBeNull();
  expect(r.wd.wx).toBe(20000); expect(r.wd.wy).toBe(-5000); expect(r.wd.pw).toBe(40); expect(r.wd.ph).toBe(260); expect(r.wd.opacity).toBe(1); expect(r.wd.accent).toBe(""); expect(r.wd.cols).toBe(24);
  expect(r.wd.clockStyle.length).toBeLessThanOrEqual(30);
  expect(r.wd.tiles.length).toBe(1);                                                                              // only a tile with a text type survives
  expect(r.wd.tiles[0]).toMatchObject({ type: "noteb", col: 0, w: 1, h: 50 }); expect(r.wd.tiles[0].id).toMatch(/^[\w-]{1,40}$/);
  expect(r.wd.tileType).toBe("xyz"); expect(r.wd.tileProps).toEqual({ k: "v" }); expect(r.app.appId).toMatch(/^[\w-]*$/);
});

test("hostile names show as text everywhere: icons, folders, menus, webtops, widgets, scenes", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate((P) => {
    const s1 = nextFreeSlot(null); state.icons.push(createItem("bookmark", { label: P, url: "https://a.example", x: s1.x, y: s1.y, parentId: null }));
    const s2 = nextFreeSlot(null); state.icons.push(createItem("folder", { label: P, x: s2.x, y: s2.y, parentId: null }));
    const id = addWebtop(P, "\u{1F3E0}"); renderWebtopTabs();
    const w = addWidget(60, 330, []); w.label = P;
    state.theme = "verdant"; sceneSaveCurrent(P.slice(0, 24));
    save(); render();
  }, PAYLOAD);
  await page.locator("#gridLayer > .icon").first().click({ button: "right" });
  await page.locator(".ctx-item", { hasText: "Move to webtop" }).hover();
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape"); await page.mouse.click(60, 700);
  await page.mouse.click(700, 650, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Scenes" }).hover();
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape"); await page.mouse.click(60, 700);
  await page.locator("#settingsBtn").click();
  await page.waitForTimeout(300);
  const bad = await page.evaluate(() => [...document.querySelectorAll('img[src="x"], [onerror]')].length);
  expect(bad).toBe(0);
  expect(await page.evaluate(() => window.__xss || 0)).toBe(0);
  const labels = await page.locator("#gridLayer .icon-label").allTextContents();
  expect(labels.some((t) => t.includes("<img src=x"))).toBe(true);                                            // shown as plain text
});

test("a menu label is text, not markup", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate((P) => { buildMenu([{ label: P, hint: "<b>h</b>", icon: "star", action: () => {} }], 300, 300); }, PAYLOAD);
  expect(await page.locator(".ctx-menu img").count()).toBe(0); expect(await page.locator(".ctx-menu b").count()).toBe(0);
  expect(await page.locator(".ctx-menu .ctx-item").first().innerText()).toContain("<img src=x");
});

test("imported bookmarks: scripts and odd links are dropped, titles stay text", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate((P) => {
    const html = `<DL><DT><A HREF="javascript:alert(1)">bad</A><DT><A HREF="https://ok.example/">${P.replace(/"/g, "&quot;").replace(/</g, "&lt;")}</A><DT><A HREF="data:text/html,x">data</A></DL>`;
    const tree = parseBookmarksHTML(html), items = [];
    materializeBookmarkTree(tree, null, items);
    return items.map((i) => ({ type: i.type, label: i.label, url: i.url }));
  }, PAYLOAD);
  expect(r.every((i) => i.url === "" || /^https?:\/\//.test(i.url))).toBe(true);
  expect(r.filter((i) => i.url).map((i) => i.url)).toEqual(["https://ok.example/"]);
});

test("an icon with a javascript: address (put in directly) is never opened", async ({ openApp }) => {
  const page = await openApp("laptop");
  const opened = await page.evaluate(() => {
    const calls = []; const orig = window.open; window.open = (...a) => { calls.push(a[0]); return null; };
    const it = { id: "evil1", type: "bookmark", label: "x", url: "javascript:alert(1)", color: "#7c9fff", x: 0, y: 0, parentId: null };
    openItem(it);
    window.open = orig; return calls;
  });
  expect(opened).toEqual([]);
});

/* ---------- messages from other pages ---------- */
test("the extension messages are only accepted from this page itself, and bad tab addresses are dropped", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate(async () => {
    const send = (init) => { window.dispatchEvent(new MessageEvent("message", init)); return new Promise((r) => setTimeout(r, 120)); };
    const data = (url) => ({ source: "on369-ext", type: "save-group", group: { name: "g", tabs: [{ url, title: "t" }] } });
    const editors = () => document.querySelectorAll(".cloud-modal-back, .tg-editor, #tabGroupEditor").length;
    const before = editors();
    await send({ data: data("https://a.example"), origin: "https://evil.example", source: window });       // another origin
    const afterOrigin = editors();
    await send({ data: data("https://a.example"), origin: location.origin, source: null });                  // not from this window
    const afterSource = editors();
    await send({ data: data("javascript:alert(1)"), origin: location.origin, source: window });              // right sender, bad address
    const afterBadUrl = editors();
    await send({ data: data("https://a.example"), origin: location.origin, source: window });                // right sender, good address
    return { before, afterOrigin, afterSource, afterBadUrl, afterGood: editors() };
  });
  expect(r.afterOrigin).toBe(r.before); expect(r.afterSource).toBe(r.before); expect(r.afterBadUrl).toBe(r.before);
  expect(r.afterGood).toBeGreaterThan(r.before);
});

/* ---------- embeds and the TradingView host ---------- */
test("embed frames are sandboxed without top navigation, and only exact hosts are used", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.evaluate(() => { addTileWidget("app-youtube", 40, 320); addTileWidget("app-lichess", 460, 320); });
  const frames = await page.locator("#tvLayer iframe").evaluateAll((fs) => fs.map((f) => ({ sb: f.getAttribute("sandbox"), src: f.src })));
  expect(frames.length).toBe(2);
  for (const f of frames) { expect(f.sb).toContain("allow-scripts"); expect(f.sb).not.toContain("allow-top-navigation"); expect(/^https:\/\/(www\.youtube-nocookie\.com|lichess\.org)\//.test(f.src)).toBe(true); }
});

test("TradingView host: in-page by default; an address on another origin gives a sandboxed, isolated frame; the same origin is ignored", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate(() => {
    const out = {};
    out.default = tvMakeHost("events", { a: 1 }).querySelector("script") ? "script" : "frame";
    TV_FRAME_URL = "tools/widget-host/tv-frame.html"; out.same = tvMakeHost("events", { a: 1 }).querySelector("script") ? "script" : "frame";
    TV_FRAME_URL = "http://127.0.0.1:4173/tools/widget-host/tv-frame.html";
    const h = tvMakeHost("events", { a: "é&#" }), f = h.querySelector("iframe");
    out.isolated = f ? { sandbox: f.getAttribute("sandbox"), cfg: JSON.parse(decodeURIComponent(f.src.split("#")[1])), noScript: !h.querySelector("script") } : null;
    TV_FRAME_URL = ""; return out;
  });
  expect(r.default).toBe("script"); expect(r.same).toBe("script");
  expect(r.isolated.sandbox).toContain("allow-scripts"); expect(r.isolated.sandbox).not.toContain("allow-top-navigation");
  expect(r.isolated.cfg).toEqual({ script: "events", cfg: { a: "é&#" } }); expect(r.isolated.noScript).toBe(true);
});

test("the TradingView host page only starts a plain widget name and forwards its settings", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.context().route("https://s3.tradingview.com/**", (r) => r.fulfill({ status: 200, contentType: "application/javascript", body: "window.__tvSeen = { url: document.currentScript.src, cfg: JSON.parse(document.currentScript.textContent) };" }));
  await page.goto("/tools/widget-host/tv-frame.html?n=0#" + encodeURIComponent(JSON.stringify({ script: "events", cfg: { colorTheme: "dark", width: "100%" } })));
  await expect.poll(() => page.evaluate(() => window.__tvSeen && window.__tvSeen.cfg.colorTheme)).toBe("dark");
  expect(await page.evaluate(() => window.__tvSeen.url)).toBe("https://s3.tradingview.com/external-embedding/embed-widget-events.js");
  let n = 0;
  for (const bad of ["../evil", "events.js?x=1", "a b", "EVENTS", "x".repeat(60), ""]) {
    await page.goto("/tools/widget-host/tv-frame.html?n=" + (++n) + "#" + encodeURIComponent(JSON.stringify({ script: bad, cfg: {} })));
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => document.querySelectorAll("script[src*=tradingview]").length), "bad name: " + bad).toBe(0);
  }
});
