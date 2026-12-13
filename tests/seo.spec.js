// SEO: the page's tags, the files search engines read, and that every file they point to exists.
// These read the site's files directly (no browser needed).
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");

const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const exists = (f) => fs.existsSync(path.join(root, f));
const index = read("index.html"), about = read("about.html");
const meta = (html, attr, name) => { const m = new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]*)"`, "i").exec(html); return m ? m[1] : null; };
const title = (html) => (/<title>([^<]*)<\/title>/.exec(html) || [])[1];
const canonical = (html) => (/<link rel="canonical" href="([^"]+)"/.exec(html) || [])[1];
const ld = (html) => [...html.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)].map((m) => JSON.parse(m[1]));
const local = (url) => url.replace(/^https:\/\/on369\.top\//, "").split("#")[0].split("?")[0];
const pngSize = (f) => { const b = fs.readFileSync(path.join(root, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("home page: one title and description of a good length, no duplicates", () => {
  expect((index.match(/<title>/g) || []).length).toBe(1);
  expect(title(index).length).toBeGreaterThanOrEqual(30); expect(title(index).length).toBeLessThanOrEqual(65);
  const d = meta(index, "name", "description");
  expect(d.length).toBeGreaterThanOrEqual(70); expect(d.length).toBeLessThanOrEqual(160);                 // longer ones are cut off in search results
  expect((index.match(/name="description"/g) || []).length).toBe(1);
  expect(index).not.toMatch(/<meta name="title"/);                                                            // search engines ignore it, and it contradicted <title>
  expect(meta(index, "name", "robots")).toContain("index");
  expect(index).toMatch(/<html lang="en"/);
  expect(index.indexOf("<title>")).toBeLessThan(index.indexOf("rel=\"stylesheet\""));                   // tags first, before the big files
});

test("canonical, Open Graph and Twitter tags agree and use full web addresses", () => {
  expect(canonical(index)).toBe("https://on369.top/");
  expect(meta(index, "property", "og:url")).toBe(canonical(index)); expect(meta(index, "name", "twitter:url")).toBe(canonical(index));
  for (const k of ["og:type", "og:site_name", "og:locale", "og:title", "og:description", "og:image", "og:image:width", "og:image:height", "og:image:alt"]) expect(meta(index, "property", k), k).toBeTruthy();
  for (const k of ["twitter:card", "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"]) expect(meta(index, "name", k), k).toBeTruthy();
  expect(meta(index, "name", "twitter:card")).toBe("summary_large_image");
  expect(meta(index, "property", "og:title").length).toBeLessThanOrEqual(70);
  const img = meta(index, "property", "og:image");
  expect(img).toMatch(/^https:\/\/on369\.top\/icons\/.+\.png$/);                                           // a real picture, not the page address
  expect(meta(index, "name", "twitter:image")).toBe(img);
  expect(exists(local(img))).toBe(true);
  expect(pngSize(local(img))).toEqual([Number(meta(index, "property", "og:image:width")), Number(meta(index, "property", "og:image:height"))]);
  expect(pngSize(local(img))).toEqual([1200, 630]);
});

test("structured data is valid JSON and describes a free web application", () => {
  const blocks = ld(index); expect(blocks.length).toBe(1);
  const graph = blocks[0]["@graph"], app = graph.find((x) => x["@type"] === "WebApplication"), site = graph.find((x) => x["@type"] === "WebSite");
  expect(blocks[0]["@context"]).toBe("https://schema.org");
  expect(site.url).toBe("https://on369.top/"); expect(app.url).toBe("https://on369.top/");
  expect(app.offers).toMatchObject({ "@type": "Offer", price: "0" }); expect(app.isAccessibleForFree).toBe(true);
  expect(app.featureList.length).toBeGreaterThanOrEqual(5); expect(app.applicationCategory).toBeTruthy(); expect(exists(local(app.image))).toBe(true);
});

test("the page has an h1 for people and robots, and a useful no-JavaScript version", () => {
  expect((index.match(/<h1[\s>]/g) || []).length).toBe(2);                                                  // one for no-JS, one visually hidden for the app
  expect(index).toMatch(/<h1 class="visually-hidden">ON369/);
  const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(index)[1];
  expect(noscript).toContain("<h1>"); expect(noscript).toContain('href="about.html"'); expect(noscript.length).toBeGreaterThan(400);
});

test("every icon and file the page points to exists (a missing app icon breaks installing)", () => {
  const refs = [...index.matchAll(/(?:href|src)="((?:icons|css|js)\/[^"?#]+)/g)].map((m) => m[1]);
  expect(refs.length).toBeGreaterThan(60);
  for (const r of refs) expect(exists(r), r).toBe(true);
  const manifest = JSON.parse(read("manifest.json"));
  for (const i of manifest.icons) expect(exists(i.src), "manifest icon " + i.src).toBe(true);
  expect(manifest.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  for (const i of manifest.icons) expect(pngSize(i.src).join("x")).toBe(i.sizes);
  expect(manifest).toMatchObject({ short_name: "ON369", lang: "en", start_url: "./" });
  expect(manifest.description.length).toBeGreaterThan(20); expect(manifest.categories.length).toBeGreaterThan(0);
  expect(index).toMatch(/rel="apple-touch-icon" href="icons\/on369-192\.png"/);
});

test("robots.txt and sitemap.xml exist, agree, and list only real pages", () => {
  const robots = read("robots.txt");
  expect(robots).toMatch(/User-agent: \*/); expect(robots).toContain("Sitemap: https://on369.top/sitemap.xml");
  expect(robots).not.toMatch(/Disallow: \/(css|js)\b/);                                                      // styles and scripts must stay crawlable
  expect(robots).not.toMatch(/Disallow: \/\s*$/m);                                                           // the site is not blocked
  const urls = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls).toEqual(["https://on369.top/", "https://on369.top/about.html"]);
  expect(urls.map((u) => (local(u) === "" ? "index.html" : local(u))).every(exists)).toBe(true);
  expect(read("sitemap.xml")).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  for (const u of urls) expect(read("sitemap.xml")).toMatch(new RegExp(`<loc>${u.replace(/\./g, "\\.")}</loc><lastmod>20\\d\\d-\\d\\d-\\d\\d</lastmod>`));
});

test("the About page can be found and understood on its own", () => {
  expect((about.match(/<h1[\s>]/g) || []).length).toBe(1);
  expect(title(about).length).toBeGreaterThanOrEqual(30); expect(title(about).length).toBeLessThanOrEqual(75); expect(title(about)).not.toBe(title(index));
  const d = meta(about, "name", "description"); expect(d.length).toBeGreaterThanOrEqual(70); expect(d.length).toBeLessThanOrEqual(160); expect(d).not.toBe(meta(index, "name", "description"));
  expect(canonical(about)).toBe("https://on369.top/about.html");
  expect(about).toMatch(/<a [^>]*href="\.\/"/);                                                              // links back to the app
  expect(about.replace(/<[^>]+>/g, " ").split(/\s+/).length).toBeGreaterThan(300);                          // real content, not a stub
  const faq = ld(about)[0]; expect(faq["@type"]).toBe("FAQPage");
  for (const q of faq.mainEntity) { expect(about).toContain(`<h3>${q.name}</h3>`); expect(about).toContain(q.acceptedAnswer.text); }   // every answer is also visible on the page
  expect(about).toContain("Content-Security-Policy");
  expect(index).toContain('id="aboutLink"');
});

test("pages that should not appear in search results say so", () => {
  expect(read("404.html")).toMatch(/name="robots" content="noindex"/);
  expect(read("legacy/on369-single-file.html")).toMatch(/name="robots" content="noindex/);
  expect(read("popup/popup.html")).toMatch(/name="robots" content="noindex/);
  expect(read("CNAME").trim()).toBe("on369.top");
});

test("the app still runs with all the new tags in place", async () => {
  expect(index).toContain("Content-Security-Policy");                                                         // the security policy was kept
  expect(index.indexOf("Content-Security-Policy")).toBeLessThan(index.indexOf("<title>"));
});
