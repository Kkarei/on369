// tools/check-supabase-rls.js: it must pass a correctly locked database and flag a lenient one.
// A tiny pretend Supabase runs on this computer; no real service is contacted.
const { test, expect } = require("@playwright/test");
const http = require("http");
const { execFile } = require("child_process");
const path = require("path");

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const jwt = (claims) => ["e30", b64(claims), "sig"].join(".");
const ANON = jwt({ role: "anon" }), SERVICE = jwt({ role: "service_role" });
const ME = "22222222-2222-4222-8222-222222222222";

function fakeSupabase(mode) {                         // mode: "strict" (rules in place) or "lenient" (rules missing)
  return http.createServer((req, res) => {
    let body = ""; req.on("data", (c) => body += c);
    req.on("end", () => {
      const u = new URL(req.url, "http://x"), t = u.pathname.split("/").pop(), q = u.search;
      const signedIn = /Bearer e30\./.test(req.headers.authorization || "") && !/Bearer e30\.[^.]+\.sig$/.test("") && req.headers.authorization !== "Bearer " + ANON;
      const send = (status, obj) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(obj === undefined ? "" : JSON.stringify(obj)); };
      const rule = () => send(401, { code: "42501", message: "new row violates row-level security policy" });
      const invalid = () => send(400, { code: "23514", message: "violates check constraint" });
      if (req.method === "GET") {
        if (t === "app_suggestions") {
          if (/status=eq.approved/.test(q)) return send(200, [{ id: "a" }]);
          if (/status=eq\.(pending|rejected)/.test(q)) return send(200, mode === "strict" ? [] : [{ id: "p" }]);
          return send(200, mode === "strict" ? [{ created_by: ME, status: "pending" }, { created_by: "x", status: "approved" }] : [{ created_by: "other", status: "pending" }]);
        }
        if (t === "app_votes") return send(200, mode === "strict" ? [] : [{ app_id: "a" }]);
        if (t === "backups" || t === "backup_history") return send(200, mode === "strict" ? (signedIn ? [{ user_id: ME }] : []) : [{ user_id: ME }, { user_id: "someone-else" }]);
      }
      if (mode === "strict") return req.method === "PATCH" ? send(204) : rule();
      return invalid();                                // lenient: only the invalid data stops the write
    });
  });
}
const run = (url, key, extra = []) => new Promise((resolve) => {
  execFile("node", [path.join(__dirname, "..", "tools", "check-supabase-rls.js"), ...extra], { env: { ...process.env, SUPABASE_URL: url, SUPABASE_ANON_KEY: key } }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, out: stdout + stderr }));
});
const serve = (mode) => new Promise((resolve) => { const s = fakeSupabase(mode); s.listen(0, "127.0.0.1", () => resolve({ s, url: "http://127.0.0.1:" + s.address().port })); });

test("a correctly locked database passes every check", async () => {
  const { s, url } = await serve("strict");
  try {
    const r = await run(url, ANON, ["--token", jwt({ role: "authenticated", sub: ME })]);
    expect(r.out).not.toContain("FAIL");
    expect(r.out).toContain("PASS  A stranger cannot add an app");
    expect(r.out).toContain("PASS  A signed-in person cannot approve their own suggestion");
    expect(r.out).toContain("PASS  A signed-in person sees only their own backups");
    expect(r.out).toContain("All checks passed.");
    expect(r.code).toBe(0);
  } finally { s.close(); }
});

test("a database with missing rules is flagged, check by check", async () => {
  const { s, url } = await serve("lenient");
  try {
    const r = await run(url, ANON, ["--token", jwt({ role: "authenticated", sub: ME })]);
    expect(r.code).toBe(1);
    for (const name of ["A stranger cannot read pending suggestions", "A stranger cannot add an app", "A stranger cannot change an app", "A stranger cannot vote", "A stranger cannot read votes", "A stranger cannot read backups", "A stranger cannot write a backup",
      "A signed-in person cannot approve their own suggestion", "A signed-in person cannot vote in someone else's name", "A signed-in person sees only their own backups"]) expect(r.out, name).toMatch(new RegExp("FAIL  " + name));
    expect(r.out).toContain("PASS  Anyone can read approved apps");               // the public part is meant to work
  } finally { s.close(); }
});

test("a service_role key in the page is called out loudly", async () => {
  const { s, url } = await serve("strict");
  try {
    const r = await run(url, SERVICE);
    expect(r.out).toMatch(/FAIL  The key in the page is the public \(anon\) key.*service_role/);
    expect(r.code).toBe(1);
  } finally { s.close(); }
});

test("an unreachable server is reported as a connection problem, not as failed rules", async () => {
  const r = await run("http://127.0.0.1:9", ANON);
  expect(r.code).toBe(2);
  expect(r.out).toContain("Could not reach Supabase");
  expect(r.out).not.toContain("FAIL  A stranger");
});

test("the real database is only ever sent invalid writes, and never a DELETE", async () => {
  const fs = require("fs");
  const code = fs.readFileSync(path.join(__dirname, "..", "tools", "check-supabase-rls.js"), "utf8");
  expect(code).not.toMatch(/call\("DELETE"/);
  const posts = [...code.matchAll(/call\("(?:POST|PATCH)"[^\n]*/g)].map((m) => m[0]);
  expect(posts.length).toBeGreaterThanOrEqual(8);
  for (const p of posts) expect(/name: ""|app_id: ZERO|user_id: ZERO/.test(p), "every write must be invalid on purpose: " + p.slice(0, 80)).toBe(true);
});
