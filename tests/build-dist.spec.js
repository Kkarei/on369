// The deploy-time build (tools/build-dist.js): fewer, smaller files, same app.
const base = require("@playwright/test");
const { expect } = base;
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const test = base.test;

const out = fs.mkdtempSync(path.join(os.tmpdir(), "on369-dist-"));
test.beforeAll(() => {
  execFileSync("node", [path.join(__dirname, "..", "tools", "build-dist.js")], { env: { ...process.env, DIST_DIR: out, STAMP: "t3st9" } });
});
test.afterAll(() => fs.rmSync(out, { recursive: true, force: true }));

test("the built page has one script and one stylesheet, stamped, and no inline scripts", () => {
  const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
  expect([...html.matchAll(/<script\b[^>]*\bsrc=/g)].length).toBe(1);
  expect(html).toContain('<script defer src="js/bundle.js?v=t3st9"></script>');
  expect([...html.matchAll(/<link rel="stylesheet"/g)].length).toBe(1);
  expect(html).toContain('href="css/bundle.css?v=t3st9"');
  expect(html).not.toMatch(/<script\b(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>/);
  expect(html).toContain("Content-Security-Policy");
});

test("the bundle holds every source file, minified, and the old pieces are not published", () => {
  const src = path.join(__dirname, "..");
  const srcHtml = fs.readFileSync(path.join(src, "index.html"), "utf8");
  const files = [...srcHtml.matchAll(/<script defer src="(js\/[^"?]+)/g)].map((m) => m[1]);
  const bundle = fs.readFileSync(path.join(out, "js", "bundle.js"), "utf8");
  const original = files.reduce((n, f) => n + fs.statSync(path.join(src, f)).size, 0);
  expect(bundle.length).toBeLessThan(original * 0.8);
  expect(bundle).toContain("startProductTour");                                // a top-level name survives (shared global scope)
  for (const f of files) expect(fs.existsSync(path.join(out, f)), f).toBe(false);
  expect(fs.existsSync(path.join(out, "tests"))).toBe(false);
  expect(fs.existsSync(path.join(out, "CNAME"))).toBe(true);
});

test("the service worker gets this release's cache name, and public pages are untouched", () => {
  const sw = fs.readFileSync(path.join(out, "sw.js"), "utf8");
  expect(sw).toContain('const CACHE_NAME = "on369-t3st9";');
  expect(fs.readFileSync(path.join(out, "about", "index.html"), "utf8")).toBe(fs.readFileSync(path.join(__dirname, "..", "about", "index.html"), "utf8"));
});
