// "Discover apps": community suggestions ranked by votes, per category; voting, suggesting, adding to the webtop.
// The network is mocked: Supabase answers come from the lists below.
const { test, expect } = require("./fixtures");

const APPS = [
  { id: "a1", domain: "alpha.com", url: "https://alpha.com", name: "Alpha", description: "First app", category: "productivity", votes: 3, created_at: "2026-01-01T00:00:00Z" },
  { id: "a2", domain: "beta.io", url: "https://beta.io", name: "Beta", description: "", category: "finance", votes: 9, created_at: "2026-02-01T00:00:00Z" },
  { id: "a3", domain: "gamma.app", url: "https://gamma.app", name: "<img src=x onerror=alert(1)>", description: "Third", category: "productivity", votes: 5, created_at: "2026-03-01T00:00:00Z" },
];

async function mockSupabase(page, { myVotes = [], postError = null } = {}) {
  const calls = [];
  await page.context().route("https://zvtbcyzeiypoelqxfpke.supabase.co/**", async (route) => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.includes("/rest/v1/app_suggestions") && method === "GET") {
      const mine = url.includes("created_by=eq.");
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(mine ? [] : APPS) });
    }
    if (url.includes("/rest/v1/app_votes") && method === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(myVotes.map((app_id) => ({ app_id }))) });
    calls.push({ method, url, body: req.postData() });
    if (postError && url.includes("/rest/v1/app_suggestions")) return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ message: postError }) });
    return route.fulfill({ status: 201, contentType: "application/json", body: "" });
  });
  return calls;
}
const signIn = (page) => page.evaluate(() => { sess = { email: "t@example.com", user_id: "u1", access_token: "x", refresh_token: "y", expires_at: Math.floor(Date.now() / 1000) + 3600, synced: true }; });
const open = async (page) => { await page.evaluate(() => openDiscover("user")); await expect(page.locator(".disc-app")).toBeVisible(); };
const names = (page) => page.locator(".disc-row .disc-name").allTextContents();

test("address parsing and ranking", async ({ openApp }) => {
  const page = await openApp("laptop");
  const r = await page.evaluate(() => ({
    a: commParseUrl("Notion.so"), b: commParseUrl("https://www.Example.com/tools?x=1#top"), c: commParseUrl("javascript:alert(1)"),
    d: commParseUrl("localhost:3000"), e: commParseUrl("192.168.0.1"), f: commParseUrl("  "),
    pop: commSort([{ votes: 2, created_at: "2026-01-01" }, { votes: 7, created_at: "2025-01-01" }, { votes: 7, created_at: "2026-01-01" }], "popular").map((x) => x.created_at),
    trend: commSort([{ id: "old", votes: 100, created_at: "2025-01-01T00:00:00Z" }, { id: "new", votes: 4, created_at: "2026-11-30T00:00:00Z" }], "trending", Date.parse("2026-12-02T00:00:00Z")).map((x) => x.id),
  }));
  expect(r.a).toEqual({ url: "https://notion.so", domain: "notion.so" });
  expect(r.b).toEqual({ url: "https://www.example.com/tools", domain: "example.com" });
  expect([r.c, r.d, r.e, r.f]).toEqual([null, null, null, null]);
  expect(r.pop).toEqual(["2026-01-01", "2025-01-01", "2026-01-01"]);          // 7 (newer), 7 (older), then 2
  expect(r.trend).toEqual(["new", "old"]);
});

test("lists approved apps by votes, filters by category, shows names as text", async ({ openApp }) => {
  const page = await openApp("laptop"); await mockSupabase(page); await open(page);
  await expect(page.locator(".disc-row")).toHaveCount(3);
  expect(await names(page)).toEqual(["Beta", "<img src=x onerror=alert(1)>", "Alpha"]);        // 9, 5, 3
  expect(await page.locator(".disc-app img").count()).toBe(0);
  await page.locator(".disc-pill", { hasText: "Productivity" }).click();
  expect(await names(page)).toEqual(["<img src=x onerror=alert(1)>", "Alpha"]);
  await page.locator(".disc-pill", { hasText: "Finance" }).click();
  expect(await names(page)).toEqual(["Beta"]);
  await expect(page.locator(".disc-foot .primary")).toHaveText("Sign in with Google");          // not signed in
});

test("voting needs sign-in; votes are sent once and can be taken back", async ({ openApp }) => {
  const page = await openApp("laptop"); const calls = await mockSupabase(page, { myVotes: ["a1"] }); await open(page);
  await page.locator(".disc-vote").first().click();
  await expect(page.locator(".cloud-msg.err")).toHaveText("Sign in to vote.");
  expect(calls.length).toBe(0);
  await signIn(page);
  await page.evaluate(() => { windows.slice().forEach((w) => closeWindowNow(w.id)); }); await open(page);
  const beta = page.locator(".disc-row", { hasText: "Beta" });
  await beta.locator(".disc-vote").click();
  await expect(beta.locator(".disc-count")).toHaveText("10");
  expect(JSON.parse(calls.at(-1).body)).toEqual({ app_id: "a2", user_id: "u1" });
  const alpha = page.locator(".disc-row", { hasText: "Alpha" });
  await expect(alpha.locator(".disc-vote")).toHaveAttribute("aria-pressed", "true");            // already voted before
  await alpha.locator(".disc-vote").click();
  await expect(alpha.locator(".disc-count")).toHaveText("2");
  expect(calls.at(-1).method).toBe("DELETE");
  expect(calls.at(-1).url).toContain("app_id=eq.a1");
});

test("suggesting an app: checks the form, skips known apps, reports a server duplicate", async ({ openApp }) => {
  const page = await openApp("laptop"); const calls = await mockSupabase(page); await signIn(page); await open(page);
  await page.locator(".disc-foot .primary").click();
  const f = page.locator(".disc-form");
  await f.locator('input[aria-label^="Website"]').fill("localhost");
  await f.locator('input[aria-label="App name"]').fill("Local");
  await f.locator("select").selectOption("utilities");
  await f.locator(".primary").click();
  await expect(page.locator(".cloud-msg.err")).toContainText("website address");
  expect(calls.length).toBe(0);
  // an app that is already listed: no request, a friendly note
  await page.locator(".disc-foot .primary").click();
  await page.locator('.disc-form input[aria-label^="Website"]').fill("https://www.alpha.com/x");
  await page.locator('.disc-form input[aria-label="App name"]').fill("Alpha again");
  await page.locator(".disc-form select").selectOption("utilities");
  await page.locator(".disc-form .primary").click();
  await expect(page.locator(".cloud-msg")).toContainText("already in the list");
  expect(calls.length).toBe(0);
  // a real new one
  await page.locator(".disc-foot .primary").click();
  await page.locator('.disc-form input[aria-label^="Website"]').fill("Delta.dev");
  await page.locator('.disc-form input[aria-label="App name"]').fill("Delta");
  await page.locator(".disc-form select").selectOption("development");
  await page.locator('.disc-form input[aria-label^="One short"]').fill("A tool");
  await page.locator(".disc-form .primary").click();
  await expect(page.locator(".cloud-msg")).toContainText("once it is approved");
  expect(JSON.parse(calls.at(-1).body)).toEqual({ domain: "delta.dev", url: "https://delta.dev", name: "Delta", description: "A tool", category: "development" });
  await expect(page.locator(".disc-app")).toContainText("Waiting for approval: Delta");
});

test("a server-side duplicate gets a clear message", async ({ openApp }) => {
  const page = await openApp("laptop"); await mockSupabase(page, { postError: 'duplicate key value violates unique constraint "app_suggestions_domain_key"' }); await signIn(page); await open(page);
  await page.locator(".disc-foot .primary").click();
  await page.locator('.disc-form input[aria-label^="Website"]').fill("pending-one.com");
  await page.locator('.disc-form input[aria-label="App name"]').fill("Pending");
  await page.locator(".disc-form select").selectOption("ai");
  await page.locator(".disc-form .primary").click();
  await expect(page.locator(".cloud-msg.err")).toContainText("waiting for approval");
});

test("Add puts the app on the webtop once", async ({ openApp }) => {
  const page = await openApp("laptop"); await mockSupabase(page); await open(page);
  const before = await page.evaluate(() => state.icons.filter((i) => i.type === "webapp").length);
  await page.locator(".disc-row", { hasText: "Beta" }).locator(".disc-add").click();
  expect(await page.evaluate(() => state.icons.filter((i) => i.type === "webapp").map((i) => i.url))).toContain("https://beta.io");
  await page.locator(".disc-row", { hasText: "Beta" }).locator(".disc-add").click();
  expect(await page.evaluate(() => state.icons.filter((i) => i.type === "webapp").length)).toBe(before + 1);
  await expect(page.locator(".cloud-msg")).toContainText("already on this webtop");
});

test("Ctrl+K can open it", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.keyboard.press("Control+k");
  await page.locator(".cmdk-input").fill("discover apps");
  await expect.poll(() => page.evaluate(() => cmdkRows[0] && cmdkRows[0].title)).toBe("Discover Apps");
  await page.keyboard.press("Enter");
  await expect(page.locator(".disc-shell")).toBeVisible();
});

/* ---------- Share to Discovery (right-click an icon) ---------- */
const addBookmark = (page, label, url) => page.evaluate(([label, url]) => { const s = nextFreeSlot(null); state.icons.push(createItem("bookmark", { label, url, x: s.x, y: s.y, parentId: null })); render(); }, [label, url]);
const rightClick = (page, label) => page.locator("#gridLayer > .icon", { hasText: label }).click({ button: "right" });
const status = (page) => page.locator("#status");

test("Share to Discovery is in the icon menu for bookmarks and web apps, not folders", async ({ openApp }) => {
  const page = await openApp("laptop");
  await addBookmark(page, "Newsite", "https://newsite.dev");
  await page.evaluate(() => { const s = nextFreeSlot(null); state.icons.push(createItem("folder", { label: "Stuff", x: s.x, y: s.y, parentId: null })); render(); });
  await rightClick(page, "Newsite");
  await expect(page.locator(".ctx-item", { hasText: "Share to Discovery" })).toBeVisible();
  await page.keyboard.press("Escape");
  await rightClick(page, "Stuff");
  await expect(page.locator(".ctx-item", { hasText: "Share to Discovery" })).toHaveCount(0);
});

test("Share to Discovery: signed out opens Discover; already listed says so; new asks with the approval warning", async ({ openApp }) => {
  const page = await openApp("laptop"); const calls = await mockSupabase(page);
  await addBookmark(page, "Alpha", "https://www.alpha.com"); await addBookmark(page, "Newsite", "https://newsite.dev");
  // signed out
  await rightClick(page, "Newsite"); await page.locator(".ctx-item", { hasText: "Share to Discovery" }).click();
  await expect(page.locator(".disc-app")).toBeVisible();
  await expect(status(page)).toContainText("Sign in with Google");
  await page.evaluate(() => { windows.slice().forEach((w) => closeWindowNow(w.id)); });
  await signIn(page);
  // already listed: no question, no request
  await rightClick(page, "Alpha"); await page.locator(".ctx-item", { hasText: "Share to Discovery" }).click();
  await expect(page.locator(".confirm-modal")).toHaveCount(0);
  await expect(status(page)).toContainText("Alpha is already in Discovery.");
  expect(calls.length).toBe(0);
  // new: warning shown, cancel sends nothing
  await rightClick(page, "Newsite"); await page.locator(".ctx-item", { hasText: "Share to Discovery" }).click();
  const modal = page.locator(".confirm-modal");
  await expect(modal).toContainText("isn't in Discovery yet");
  await expect(modal).toContainText("once the admin approves it");
  await modal.getByRole("button", { name: "Share", exact: true }).click();
  await expect(modal).toContainText("Please choose a category.");                      // category is required
  await modal.getByRole("button", { name: "Cancel" }).click();
  await expect(modal).toHaveCount(0); expect(calls.length).toBe(0);
  // new: share
  await rightClick(page, "Newsite"); await page.locator(".ctx-item", { hasText: "Share to Discovery" }).click();
  await page.locator(".confirm-modal select").selectOption("development");
  await page.locator(".confirm-modal").getByRole("button", { name: "Share", exact: true }).click();
  await expect(status(page)).toContainText("will be shared once the admin approves it");
  expect(JSON.parse(calls.at(-1).body)).toEqual({ domain: "newsite.dev", url: "https://newsite.dev", name: "Newsite", description: "", category: "development" });
});

test("Share to Discovery guesses the category for built-in catalog apps", async ({ openApp }) => {
  const page = await openApp("laptop"); await mockSupabase(page); await signIn(page);
  await addBookmark(page, "Docs", "https://docs.google.com");
  await rightClick(page, "Docs"); await page.locator(".ctx-item", { hasText: "Share to Discovery" }).click();
  await expect(page.locator(".confirm-modal select")).toHaveValue("productivity");
});

/* ---------- Discover Apps window: top bar button, two tabs, menus ---------- */
const menuLabels = (page) => page.locator(".ctx-item").allTextContents().then((a) => a.map((t) => t.replace(/\s+/g, " ").trim()));

test("the top bar has a Discover Apps button just before the cloud icon; it opens a window with two tabs", async ({ openApp }) => {
  const page = await openApp("laptop"); await mockSupabase(page);
  expect(await page.evaluate(() => document.getElementById("discoverBtn").nextElementSibling.id)).toBe("cloudBtn");
  await page.locator("#discoverBtn").click();
  await expect(page.locator(".disc-tab")).toHaveText(["System Suggested", "User Suggested"]);
  await expect(page.locator(".disc-tab.on")).toHaveText("System Suggested");        // opens on the apps suggested by on369
  await expect(page.locator(".wap-inline .wap-pill").first()).toBeVisible();
  await page.locator(".disc-tab", { hasText: "User Suggested" }).click();
  await expect(page.locator(".disc-row")).toHaveCount(3);
  await page.locator(".disc-tab", { hasText: "System Suggested" }).click();
  await expect(page.locator(".disc-row")).toHaveCount(0);
  await expect(page.locator(".wap-inline")).toBeVisible();
});

test("System Suggested adds an app and the window stays open; asking for the user tab again switches to it", async ({ openApp }) => {
  const page = await openApp("laptop"); await mockSupabase(page);
  await page.locator("#discoverBtn").click();
  const card = page.locator(".wap-inline .wap-card").first();
  const name = await card.locator("b").textContent();
  await card.click();
  await expect(page.locator(".disc-shell")).toBeVisible();
  await expect(page.locator(".wap-inline .wap-status")).toContainText(`${name} added to your webtop.`);
  expect(await page.evaluate((n) => state.icons.filter((i) => i.type === "webapp" && i.label === n && i.space === state.activeWebtop).length, name)).toBe(1);
  await expect(page.locator(".wap-inline .wap-added").first()).toBeVisible();
  await page.evaluate(() => openDiscover("user"));                                  // already open: switch tab, no second window
  await expect(page.locator(".disc-tab.on")).toHaveText("User Suggested");
  expect(await page.locator(".disc-shell").count()).toBe(1);
});

test("the + menu and the right-click menu offer Add New App and one Discover Apps entry", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.locator("#fab").click();
  let labels = await menuLabels(page);
  for (const want of ["Add New App", "Discover Apps"]) expect(labels.some((l) => l.startsWith(want))).toBe(true);
  for (const gone of ["Bookmark", "New App", "Add Web App", "Web app", "Discover apps"]) expect(labels.some((l) => l.startsWith(gone))).toBe(false);
  expect(labels.filter((l) => l.startsWith("Discover")).length).toBe(1);
  await page.locator(".ctx-item", { hasText: "Add New App" }).click();
  await expect(page.locator("#itemModalTitle")).toHaveText("New bookmark");
  await page.keyboard.press("Escape");
  await page.mouse.click(700, 600, { button: "right" });
  labels = await menuLabels(page);
  for (const want of ["Add New App", "Discover Apps"]) expect(labels.some((l) => l.startsWith(want))).toBe(true);
  for (const gone of ["New bookmark", "New App", "Add Web App", "Web app", "Discover apps"]) expect(labels.some((l) => l.startsWith(gone))).toBe(false);
  expect(labels.filter((l) => l.startsWith("Discover")).length).toBe(1);
  await page.locator(".ctx-item", { hasText: "Add New App" }).click();
  await expect(page.locator("#itemModalTitle")).toHaveText("New bookmark");
  await page.keyboard.press("Escape");
  await page.mouse.click(700, 600, { button: "right" });
  await page.locator(".ctx-item", { hasText: "Discover Apps" }).click();
  await expect(page.locator(".disc-tab")).toHaveCount(2);
});
