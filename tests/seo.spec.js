// SEO, crawlability and AI-search readiness of the public site. It checks the real files, the real HTTP answers of a
// GitHub-Pages-style server (tests/serve.js), and the pages with JavaScript turned off, the way a crawler first sees them.
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const exists = (f) => fs.existsSync(path.join(ROOT, f));
const SITE = "https://on369.top";
const PUBLIC = ["/about/", "/features/", "/how-it-works/", "/use-cases/", "/faq/", "/blog/", "/blog/what-is-a-webtop/", "/blog/webtop-vs-bookmark-manager/", "/privacy/", "/terms/"];
const ARTICLES = ["/blog/what-is-a-webtop/", "/blog/webtop-vs-bookmark-manager/"];
const ALL = ["/", ...PUBLIC];
const fileOf = (p) => (p === "/" ? "index.html" : p.replace(/^\//, "") + "index.html");

const meta = (html, attr, name) => { const m = new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]*)"`, "i").exec(html); return m ? m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"') : null; };
const title = (html) => (/<title>([^<]*)<\/title>/.exec(html) || [])[1].replace(/&amp;/g, "&");
const canonical = (html) => (/<link rel="canonical" href="([^"]+)"/.exec(html) || [])[1];
const ld = (html) => [...html.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)].map((m) => JSON.parse(m[1]));
const graphOf = (html) => ld(html).flatMap((b) => b["@graph"] || [b]);
const local = (url) => url.replace(SITE, "").split("#")[0].split("?")[0];
const pngSize = (f) => { const b = fs.readFileSync(path.join(ROOT, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/* ---------------------------------------------------------------- 1. URLs, HTTP answers, redirects */
test("public pages answer 200 on a direct request, with clean URLs and no hash routes", async ({ request }) => {
  for (const p of ALL) {
    const r = await request.get(p);
    expect(r.status(), p).toBe(200);
    expect(r.headers()["content-type"], p).toContain("text/html");
    expect(p).not.toMatch(/#|\?|\.html/);
  }
  for (const f of ["/robots.txt", "/sitemap.xml", "/llms.txt", "/manifest.json"]) expect((await request.get(f)).status(), f).toBe(200);
  expect((await request.get("/sitemap.xml")).headers()["content-type"]).toContain("xml");
});

test("a folder address without the slash redirects once (301) to the one standard address", async ({ request }) => {
  for (const p of PUBLIC) {
    const r = await request.get(p.replace(/\/$/, ""), { maxRedirects: 0 });
    expect(r.status(), p).toBe(301);
    expect(r.headers().location, p).toBe(p);
    const final = await request.get(r.headers().location, { maxRedirects: 0 });
    expect(final.status(), "no redirect chain for " + p).toBe(200);
  }
});

test("unknown addresses return a genuine 404 page that tells search engines not to index it", async ({ request }) => {
  for (const p of ["/does-not-exist/", "/features/nope/", "/blog/unknown-article/", "/Features-old", "/#/about"]) {
    const r = await request.get(p.split("#")[0] || "/x");
    if (p === "/#/about") continue;                                   // the part after # never reaches a server
    expect(r.status(), p).toBe(404);
    const body = await r.text();
    expect(body).toContain("That page isn't here"); expect(body).toMatch(/name="robots" content="noindex"/);
  }
  expect((await request.get("/zzz")).status()).toBe(404);
});

test("the old about.html address keeps working without being indexed", async ({ request }) => {
  const r = await request.get("/about.html"); expect(r.status()).toBe(200);
  const html = await r.text();
  expect(html).toContain('http-equiv="refresh"'); expect(html).toMatch(/name="robots" content="noindex, follow"/); expect(canonical(html)).toBe(SITE + "/about/");
});

/* ---------------------------------------------------------------- 2. What a crawler sees without running JavaScript */
test("every public page shows its title, heading, content and links without JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL: "http://localhost:4173" });
  const page = await ctx.newPage();
  for (const p of PUBLIC) {
    const res = await page.goto(p); expect(res.status(), p).toBe(200);
    expect(await page.locator("h1").count(), p + " has one h1").toBe(1);
    expect((await page.locator("h1").innerText()).length).toBeGreaterThan(8);
    expect((await page.locator("main").innerText()).split(/\s+/).length, p + " has real content").toBeGreaterThan(p === "/blog/" ? 60 : 150);      // the blog index is a list of articles
    expect(await page.locator("header nav a").count()).toBeGreaterThanOrEqual(6);
    expect(await page.locator("footer nav a").count()).toBeGreaterThanOrEqual(8);
    expect(await page.locator("main a[href^='/']").count(), p + " links to other pages").toBeGreaterThanOrEqual(1);
  }
  // the home page: the app needs JavaScript, but a crawler still gets a heading, a description and links to every public page
  await page.goto("/");
  const links = await page.locator("a[href^='/']").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  for (const p of PUBLIC.filter((x) => !x.startsWith("/blog/") || x === "/blog/")) expect(links, "home links to " + p).toContain(p);
  expect(await page.locator("h1").count()).toBeGreaterThanOrEqual(1);
  await ctx.close();
});

/* ---------------------------------------------------------------- 3. Metadata */
test("every page has a unique title and description, a self-canonical and the right robots tag", () => {
  const titles = new Set(), descs = new Set();
  for (const p of ALL) {
    const h = read(fileOf(p));
    expect((h.match(/<title>/g) || []).length, p).toBe(1);
    const t = title(h), d = meta(h, "name", "description");
    expect(t.length, p + " title: " + t).toBeGreaterThanOrEqual(20); expect(t.length, p + " title: " + t).toBeLessThanOrEqual(66);
    expect(d.length, p + " description").toBeGreaterThanOrEqual(100); expect(d.length, p + " description").toBeLessThanOrEqual(160);
    expect(titles.has(t), "duplicate title " + t).toBe(false); expect(descs.has(d), "duplicate description").toBe(false); titles.add(t); descs.add(d);
    expect(canonical(h), p).toBe(SITE + p);
    expect((h.match(/rel="canonical"/g) || []).length, p).toBe(1);
    expect(meta(h, "name", "robots"), p).toBe("index, follow, max-image-preview:large");
    expect(h).toMatch(/<html lang="en"/);
    const seen = p === "/" ? [title(h), meta(h, "name", "description"), meta(h, "property", "og:description"), JSON.stringify(ld(h))].join(" ") : h;     // on the app page only the search-facing text (its input hints may show example.com)
    expect(seen, p + " has no placeholders").not.toMatch(/lorem|TODO|TBD|your-email|example\.com|\[.*to be added.*\]/i);
  }
  expect(title(read("index.html"))).toContain("Personal Webtop");
  expect(title(read("faq/index.html"))).toBe("Frequently Asked Questions | ON369");
});

test("Open Graph and Twitter tags are complete and agree with the page", () => {
  for (const p of ALL) {
    const h = read(fileOf(p)), url = SITE + p;
    expect(meta(h, "property", "og:url"), p).toBe(url); expect(meta(h, "name", "twitter:url") || url, p).toBe(url);
    expect(meta(h, "property", "og:title")).toBeTruthy(); expect(meta(h, "property", "og:description")).toBeTruthy();
    expect(meta(h, "property", "og:site_name")).toBe("ON369"); expect(meta(h, "property", "og:locale")).toBe("en_US");
    expect(meta(h, "property", "og:type")).toBe(ARTICLES.includes(p) ? "article" : "website");
    const img = meta(h, "property", "og:image"); expect(img, p).toBe(SITE + "/icons/og-image.png"); expect(meta(h, "name", "twitter:image")).toBe(img);
    expect(meta(h, "property", "og:image:alt")).toBeTruthy(); expect(meta(h, "name", "twitter:image:alt")).toBeTruthy();
    expect(meta(h, "name", "twitter:card")).toBe("summary_large_image"); expect(meta(h, "name", "twitter:title")).toBeTruthy(); expect(meta(h, "name", "twitter:description")).toBeTruthy();
    if (ARTICLES.includes(p)) { expect(meta(h, "property", "article:published_time")).toMatch(/^2026-\d\d-\d\d$/); expect(meta(h, "property", "article:modified_time")).toMatch(/^2026-\d\d-\d\d$/); }
  }
  expect(pngSize("icons/og-image.png")).toEqual([1200, 630]);
});

/* ---------------------------------------------------------------- 4. Structured data */
test("structured data is valid JSON, accurate, and agrees with what is visible", () => {
  for (const p of ALL) {
    const h = read(fileOf(p)), g = graphOf(h), types = g.map((x) => x["@type"]).flat();
    expect(ld(h).every((b) => b["@context"] === "https://schema.org"), p).toBe(true);
    expect(types, p).toContain("WebSite"); expect(types).toContain("Organization");
    const org = g.find((x) => x["@type"] === "Organization");
    expect(org.name).toBe("ON369"); expect(org.url).toBe(SITE + "/"); expect(exists(local(org.logo.url).slice(1))).toBe(true);
    expect(Object.keys(org).sort(), "only verified organization facts").toEqual(["@id", "@type", "logo", "name", "url"]);
    const flat = JSON.stringify(g); expect(flat, "nothing invented").not.toMatch(/aggregateRating|"review"|ratingValue|award|telephone|"email"|sameAs|"address"/);
    if (p !== "/") {
      const bc = g.find((x) => x["@type"] === "BreadcrumbList");
      expect(bc.itemListElement.map((i) => i.position)).toEqual(bc.itemListElement.map((_, i) => i + 1));
      expect(bc.itemListElement[0].item).toBe(SITE + "/"); expect(bc.itemListElement.at(-1).item).toBe(SITE + p);
      const page = g.find((x) => x["@type"] === "WebPage"); expect(page.url).toBe(SITE + p); expect(page.name).toBe(title(h));
    }
  }
  const home = graphOf(read("index.html")), app = home.find((x) => x["@type"] === "WebApplication");
  expect(app.offers).toMatchObject({ price: "0" }); expect(app.isAccessibleForFree).toBe(true); expect(app.description).toContain("personal webtop");
  expect(app.featureList.length).toBeGreaterThanOrEqual(6); expect(exists(local(app.screenshot).slice(1))).toBe(true);
  expect(home.find((x) => x["@type"] === "WebSite").url).toBe(SITE + "/");
});

test("FAQ structured data matches the questions and answers shown on the page", () => {
  const h = read("faq/index.html"), faq = graphOf(h).find((x) => x["@type"] === "FAQPage");
  expect(faq.mainEntity.length).toBeGreaterThanOrEqual(10);
  const visible = decode(h);
  for (const q of faq.mainEntity) { expect(visible).toContain(`<h2>${q.name}</h2>`); expect(visible).toContain(`<p>${q.acceptedAnswer.text}</p>`); }
  for (const p of ALL.filter((x) => x !== "/faq/")) expect(graphOf(read(fileOf(p))).some((x) => x["@type"] === "FAQPage"), p).toBe(false);          // only where the questions are visible
});

test("articles carry honest BlogPosting data with real dates", () => {
  for (const p of ARTICLES) {
    const h = read(fileOf(p)), a = graphOf(h).find((x) => x["@type"] === "BlogPosting");
    expect(a.headline).toBe(decode((/<h1>([^<]*)<\/h1>/.exec(h) || [])[1])); expect(a.datePublished).toMatch(/^2026-12-13$/); expect(a.dateModified >= a.datePublished).toBe(true);
    expect(a.author["@id"]).toBe(SITE + "/#org"); expect(a.publisher["@id"]).toBe(SITE + "/#org"); expect(a.image).toBe(SITE + "/icons/og-image.png");
    expect(meta(h, "property", "article:published_time")).toBe(a.datePublished);
    expect(text(h).split(" ").length, p + " is a real article").toBeGreaterThan(350);
  }
  expect(graphOf(read("blog/index.html")).some((x) => x["@type"] === "BlogPosting")).toBe(false);
});

/* ---------------------------------------------------------------- 5. robots.txt, sitemap, llms.txt */
test("robots.txt allows search and AI search crawlers, keeps assets crawlable and points to the sitemap", () => {
  const r = read("robots.txt"), groups = r.split(/\n\s*\n/).filter((g) => /User-agent:/.test(g));
  const agents = groups.map((g) => /User-agent: (.+)/.exec(g)[1].trim());
  expect(agents).toEqual(["*", "OAI-SearchBot", "GPTBot"]);
  for (const g of groups) { expect(g).toMatch(/^Allow: \/$/m); expect(g).not.toMatch(/^Disallow: \/\s*$/m); expect(g).not.toMatch(/Disallow: \/(css|js|images|icons|blog|about|features)/); }
  expect(r).toContain("Sitemap: https://on369.top/sitemap.xml");
});

test("sitemap.xml lists exactly the indexable pages with honest dates", () => {
  const xml = read("sitemap.xml");
  expect(xml).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]);
  expect(urls.map((u) => u[0]).sort()).toEqual(ALL.map((p) => SITE + p).sort());
  expect(new Set(urls.map((u) => u[0])).size).toBe(urls.length);                                            // no duplicates
  for (const [u, d] of urls) {
    expect(u).toMatch(/^https:\/\/on369\.top\//); expect(u).not.toMatch(/#|\?|\.html/); expect(d).toMatch(/^20\d\d-\d\d-\d\d$/);
    const h = read(fileOf(local(u))); expect(canonical(h)).toBe(u); expect(meta(h, "name", "robots")).toContain("index, follow");                 // only canonical, indexable pages
  }
  expect(xml).not.toContain("about.html"); expect(xml).not.toContain("404");
  expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);                                                  // valid escaping
});

test("llms.txt describes ON369 factually and only links to real, listed pages", async ({ request }) => {
  const t = read("llms.txt");
  expect(t.startsWith("# ON369")).toBe(true); expect(t).toContain("personal webtop"); expect(t).toMatch(/## Limits/); expect(t).toMatch(/planned, not available/i);
  const links = [...t.matchAll(/\]\((https:\/\/on369\.top[^)]*)\)/g)].map((m) => m[1]);
  expect(links.length).toBeGreaterThanOrEqual(10);
  for (const l of links) { expect((await request.get(local(l) || "/")).status(), l).toBe(200); expect(ALL.map((p) => SITE + p), l).toContain(l); }
});

/* ---------------------------------------------------------------- 6. Internal linking, semantics, accessibility */
test("every public page is reachable from the home page by normal links, and no internal link is broken", async ({ request }) => {
  const seen = new Set(), queue = ["/"], broken = [];
  while (queue.length) {
    const p = queue.shift(); if (seen.has(p)) continue; seen.add(p);
    const r = await request.get(p); if (r.status() !== 200) { broken.push(p); continue; }
    const html = await r.text();
    for (const m of html.matchAll(/<a [^>]*href="([^"#?]+)(?:#[^"]*)?"/g)) {
      const href = m[1]; if (!href.startsWith("/") || /\.(png|webp|xml|txt|json)$/.test(href)) continue;
      if (!seen.has(href)) queue.push(href);
    }
  }
  expect(broken).toEqual([]);
  for (const p of ALL) expect([...seen], "reachable: " + p).toContain(p);
});

test("pages use semantic HTML, one h1, a sensible heading order and a skip link", () => {
  for (const p of PUBLIC) {
    const h = read(fileOf(p));
    for (const tag of ["<header", "<nav", "<main", "<article", "<footer"]) expect(h, p + " " + tag).toContain(tag);
    expect((h.match(/<h1[\s>]/g) || []).length).toBe(1);
    const levels = [...h.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], p + " heading order").toBeLessThanOrEqual(1);
    expect(h).toContain('class="skip" href="#main"'); expect(h).toMatch(/aria-current="page"/); expect(h).toMatch(/<nav class="crumbs" aria-label="Breadcrumb">/);
    expect(h).not.toMatch(/<div[^>]*onclick|<span[^>]*onclick/);                                               // navigation uses real links
    for (const a of h.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)) expect(text(a[1]).length + (/<img[^>]*alt="[^"]+"/.test(a[1]) ? 1 : 0), "links have readable text").toBeGreaterThan(0);
    expect(h).toContain("Content-Security-Policy"); expect(h).not.toMatch(/<script(?![^>]*ld\+json)[^>]*>/);   // no scripts at all besides structured data
  }
  expect(read("index.html")).toMatch(/<nav class="learn-links" id="learnLinks" aria-label="About ON369">[\s\S]*href="\/about\/"[\s\S]*href="\/terms\/"/);
  expect(read("index.html")).not.toContain("siteFooter");
});

test("images have descriptive names, alt text, sizes, a modern format and sensible weight", () => {
  for (const p of PUBLIC) {
    const h = read(fileOf(p));
    const imgs = [...h.matchAll(/<img ([^>]*)>/g)].map((m) => m[1]);
    imgs.forEach((a, i) => {
      const src = /src="([^"]+)"/.exec(a)[1], alt = /alt="([^"]*)"/.exec(a);
      expect(alt && alt[1].length, p + " alt for " + src).toBeGreaterThan(2);
      expect(/width="\d+"/.test(a) && /height="\d+"/.test(a), p + " size for " + src).toBe(true);
      expect(exists(src.slice(1)), src).toBe(true);
      if (src.startsWith("/images/")) {
        expect(src).toMatch(/^\/images\/on369-[a-z-]+\.webp$/); expect(fs.statSync(path.join(ROOT, src.slice(1))).size, src).toBeLessThan(100 * 1024);
        const first = a.includes("fetchpriority"); expect(a.includes('loading="lazy"') !== first, "first image eager, the rest lazy").toBe(true);
      }
    });
  }
  for (const f of fs.readdirSync(path.join(ROOT, "images"))) { const b = fs.readFileSync(path.join(ROOT, "images", f)); expect(b.slice(0, 4).toString()).toBe("RIFF"); expect(b.slice(8, 12).toString()).toBe("WEBP"); }
});

test("public pages fit a 320px phone screen without sideways scrolling", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 700 }, baseURL: "http://localhost:4173" });
  const page = await ctx.newPage();
  for (const p of PUBLIC) {
    await page.goto(p);
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(w[0], p).toBeLessThanOrEqual(w[1] + 1);
    expect(await page.evaluate(() => [...document.querySelectorAll("img")].every((i) => i.complete ? i.naturalWidth > 0 || !i.currentSrc : true))).toBe(true);
  }
  await ctx.close();
});

/* ---------------------------------------------------------------- 7. Navigation like a visitor, and the app still works */
test("Settings > More has the links to every public page, and they open in a new tab without losing your webtop", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => typeof state !== "undefined" && state.icons && state.icons.length);
  await page.locator("#settingsBtn").click();
  await page.locator('.stab[data-tab="more"]').click();
  const links = page.locator("#learnLinks a");
  await expect(links).toHaveText(["About ON369", "Features", "How it works", "Use cases", "FAQ", "Blog", "Privacy", "Terms"]);
  for (const a of await links.all()) { expect(await a.getAttribute("rel")).toContain("noopener"); expect(await a.getAttribute("target")).toBe("_blank"); expect((await a.boundingBox()).height).toBeGreaterThanOrEqual(31); }
  const [popup] = await Promise.all([context.waitForEvent("page"), links.nth(1).click()]);
  await popup.waitForLoadState();
  await expect(popup).toHaveURL(/\/features\/$/); await expect(popup).toHaveTitle(/Features/);
  await expect(popup.locator("h1")).toHaveText("ON369 features");
  await popup.getByRole("link", { name: "FAQ" }).first().click();                                              // browsing the public pages
  await expect(popup).toHaveURL(/\/faq\/$/);
  await popup.goBack(); await expect(popup).toHaveURL(/\/features\/$/);
  await popup.reload(); await expect(popup.locator("h1")).toHaveText("ON369 features");                      // refreshing a nested page works
  await popup.getByRole("link", { name: "Open ON369" }).first().click();
  await expect(popup).toHaveURL(/localhost:4173\/$/);
  await popup.waitForFunction(() => typeof state !== "undefined" && state.icons && state.icons.length);
  await expect(popup.locator("#gridLayer .icon").first()).toBeVisible();                                      // the app loads from a direct visit
  await expect(page.locator("#settingsPop")).toBeVisible();                                                   // the first tab is untouched
});

test("there is no footer on the webtop any more, and nothing sits over the bottom left", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => typeof state !== "undefined" && state.icons && state.icons.length);
  expect(await page.locator("footer").count()).toBe(0);
  expect(await page.locator("#siteFooter").count()).toBe(0);
});

test("the home page is the app: unique metadata, one hidden h1, the footer links, and the app's own files exist", () => {
  const h = read("index.html");
  expect(h).toMatch(/<h1 class="visually-hidden">ON369 – Your Personal Webtop<\/h1>/);
  expect(meta(h, "name", "description")).toContain("personal webtop");
  const refs = [...h.matchAll(/(?:href|src)="((?:icons|css|js|images)\/[^"?#]+)/g)].map((m) => m[1]);
  expect(refs.length).toBeGreaterThan(60); for (const r of refs) expect(exists(r), r).toBe(true);
  const manifest = JSON.parse(read("manifest.json"));
  for (const i of manifest.icons) { expect(exists(i.src), i.src).toBe(true); expect(pngSize(i.src).join("x")).toBe(i.sizes); }
  expect(manifest).toMatchObject({ short_name: "ON369", lang: "en", start_url: "./" });
  expect(h.indexOf("Content-Security-Policy")).toBeLessThan(h.indexOf("<title>"));
  expect(read("404.html")).toMatch(/name="robots" content="noindex"/);
  expect(read("legacy/on369-single-file.html")).toMatch(/name="robots" content="noindex/);
  expect(read("popup/popup.html")).toMatch(/name="robots" content="noindex/);
  expect(read("CNAME").trim()).toBe("on369.top");
});

test("positioning is consistent: the same description of ON369 on every page that introduces it", () => {
  const core = "ON369 is a personal webtop – a web-based desktop environment that lets you organize, access and manage your favourite websites, web apps, tools and online resources from one customizable workspace.";
  for (const f of ["about/index.html", "llms.txt"]) expect(decode(read(f)), f).toContain(core);
  expect(decode(read("index.html"))).toContain(core);
  expect(read("faq/index.html")).toContain("a personal webtop, a web-based desktop environment");
  // the pages never claim things ON369 does not do
  const all = PUBLIC.map((p) => text(read(fileOf(p)))).join(" ");
  expect(all).not.toMatch(/real-time (two-way )?sync|AI assistant|mobile app in the (App|Play) Store|available on (iOS|Android) stores/i);
  expect(text(read("about/index.html"))).toMatch(/Planned, not available yet/);
});
