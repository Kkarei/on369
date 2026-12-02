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
const open = async (page) => { await page.evaluate(() => openDiscover()); await expect(page.locator(".disc-app")).toBeVisible(); };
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

test("Ctrl+K and the add menu can open it", async ({ openApp }) => {
  const page = await openApp("laptop");
  await page.keyboard.press("Control+k");
  await page.locator(".cmdk-input").fill("discover apps");
  await expect.poll(() => page.evaluate(() => cmdkRows[0] && cmdkRows[0].title)).toBe("Discover apps");
  await page.keyboard.press("Enter");
  await expect(page.locator(".disc-app")).toBeVisible();
});
