#!/usr/bin/env node
"use strict";
/* Checks that your Supabase "who may do what" rules (Row Level Security) really keep strangers out.

   It acts like an attacker who only has what every visitor of on369.top has: the PUBLIC key that is in
   js/services/cloud-backup.js. It tries things nobody should be allowed to do and reports PASS or FAIL for each.

   Run it on your own computer (it needs internet and Node 18 or newer):
       node tools/check-supabase-rls.js
   Optional, to also test what a signed-in person can do: sign in to on369, open the browser's developer tools >
   Application > Local Storage > "on369.cloud" and copy the "access_token" value, then:
       node tools/check-supabase-rls.js --token PASTE_THE_TOKEN_HERE

   SAFE BY DESIGN: every write it tries is deliberately INVALID (for example an app with an empty name, or a vote for an
   app that does not exist). If a rule is missing, the database refuses the write for being invalid, so nothing is changed,
   and the kind of refusal tells us the rule was missing. It also never prints other people's data, only how many rows
   it could see. It never deletes anything.                                                                              */

const fs = require("fs"), path = require("path");

const arg = (n)=> { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : undefined; };
const src = (()=>{ try{ return fs.readFileSync(path.join(__dirname, "..", "js", "services", "cloud-backup.js"), "utf8"); }catch(_){ return ""; } })();
const BASE = (process.env.SUPABASE_URL || (/SUPABASE_URL\s*=\s*"([^"]+)"/.exec(src) || [])[1] || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_ANON_KEY || (/SUPABASE_ANON_KEY\s*=\s*"([^"]+)"/.exec(src) || [])[1] || "";
const TOKEN = arg("--token");
const ZERO = "00000000-0000-0000-0000-000000000000", OTHER = "11111111-1111-4111-8111-111111111111";

if(!BASE || !KEY || /YOUR-/.test(BASE + KEY)){ console.error("Could not find the Supabase address and key. Set SUPABASE_URL and SUPABASE_ANON_KEY, or fill them in js/services/cloud-backup.js."); process.exit(2); }

const jwt = (t)=> { try{ return JSON.parse(Buffer.from(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")); }catch(_){ return null; } };

async function call(method, pathAndQuery, opt = {}){
  const headers = { apikey: KEY, "Content-Type": "application/json", ...(opt.token ? { Authorization: "Bearer " + opt.token } : { Authorization: "Bearer " + KEY }), ...(opt.headers || {}) };
  let res; try{ res = await fetch(BASE + pathAndQuery, { method, headers, body: opt.body ? JSON.stringify(opt.body) : undefined }); }catch(e){ return { status: 0, error: e.message }; }
  const text = await res.text(); let json = null; try{ json = text ? JSON.parse(text) : null; }catch(_){}
  return { status: res.status, json, code: json && json.code ? String(json.code) : "" };
}
const rowCount = (r)=> Array.isArray(r.json) ? r.json.length : 0;
const tableMissing = (r)=> r.status === 404 || r.code === "42P01" || r.code === "PGRST205";
// An INVALID write: refused by the security rule (42501, or 401/403) = the rule works. Refused for being invalid
// (any other database error) = the rule let it through, and only the invalid data saved us. A 2xx means it was saved.
const refusedByRule = (r)=> r.code === "42501" || r.status === 401 || r.status === 403;

const results = [];
const add = (name, ok, detail)=> results.push({ name, ok, detail: detail || "" });
const skip = (name, why)=> results.push({ name, ok: null, detail: why });

(async ()=>{
  console.log("Checking " + BASE + "\n");

  // 0. The key in the page must be the public one. A "service_role" key would give everyone full access.
  const claims = jwt(KEY);
  if(!claims) add("The key in the page looks like a normal key", false, "could not read it");
  else if(claims.role !== "anon") add("The key in the page is the public (anon) key", false, `its role is "${claims.role}". Anyone can read it from the page. Replace it NOW and rotate the key in Supabase > Project Settings > API.`);
  else add("The key in the page is the public (anon) key", true);

  // Community apps
  const approved = await call("GET", "/rest/v1/app_suggestions?select=id&status=eq.approved&limit=1");
  if(approved.status === 0){ console.error("Could not reach Supabase (" + (approved.error || "no answer") + "). Check your internet connection and the address."); process.exit(2); }
  if(tableMissing(approved)) skip("Discover apps tables", "not created yet. Run tools/community-apps.sql first.");
  else{
    add("Anyone can read approved apps (this is meant to work)", approved.status === 200, "status " + approved.status);
    for(const st of ["pending", "rejected"]){
      const r = await call("GET", `/rest/v1/app_suggestions?select=id&status=eq.${st}&limit=5`);
      add(`A stranger cannot read ${st} suggestions`, r.status === 200 ? rowCount(r) === 0 : refusedByRule(r), r.status === 200 ? `saw ${rowCount(r)} row(s)` : "status " + r.status);
    }
    let r = await call("POST", "/rest/v1/app_suggestions", { body: { domain: "rls-check.invalid", url: "https://rls-check.invalid", name: "", category: "utilities", status: "approved" }, headers: { Prefer: "return=minimal" } });
    add("A stranger cannot add an app", refusedByRule(r), refusedByRule(r) ? "" : `not stopped by a rule (status ${r.status}, code ${r.code})`);
    r = await call("PATCH", "/rest/v1/app_suggestions?status=eq.approved", { body: { name: "" }, headers: { Prefer: "return=minimal" } });
    add("A stranger cannot change an app", r.code !== "23514" && !(r.status >= 200 && r.status < 300 && r.status !== 204 && Array.isArray(r.json) && r.json.length), r.code === "23514" ? "the change was only stopped because it was invalid" : "");
    r = await call("POST", "/rest/v1/app_votes", { body: { app_id: ZERO }, headers: { Prefer: "return=minimal" } });
    add("A stranger cannot vote", refusedByRule(r), refusedByRule(r) ? "" : `not stopped by a rule (status ${r.status}, code ${r.code})`);
    r = await call("GET", "/rest/v1/app_votes?select=app_id&limit=5");
    add("A stranger cannot read votes", r.status === 200 ? rowCount(r) === 0 : refusedByRule(r), r.status === 200 ? `saw ${rowCount(r)} row(s)` : "status " + r.status);
  }

  // Cloud backup
  for(const table of ["backups", "backup_history"]){
    const r = await call("GET", `/rest/v1/${table}?select=user_id&limit=5`);
    if(tableMissing(r)){ skip(`${table} table`, "not found"); continue; }
    add(`A stranger cannot read ${table}`, r.status === 200 ? rowCount(r) === 0 : refusedByRule(r), r.status === 200 ? `saw ${rowCount(r)} row(s)` : "status " + r.status);
  }
  const wr = await call("POST", "/rest/v1/backups", { body: { user_id: ZERO, data: {} }, headers: { Prefer: "return=minimal" } });
  if(!tableMissing(wr)) add("A stranger cannot write a backup", refusedByRule(wr), refusedByRule(wr) ? "" : `not stopped by a rule (status ${wr.status}, code ${wr.code})`);

  // Signed in (optional)
  if(!TOKEN) skip("Signed-in checks", "add --token to run them (see the top of this file)");
  else{
    const me = (jwt(TOKEN) || {}).sub;
    if(!me) add("The token can be read", false, "it is not a valid access token");
    else if(!tableMissing(approved)){
      let r = await call("POST", "/rest/v1/app_suggestions", { token: TOKEN, body: { domain: "rls-check.invalid", url: "https://rls-check.invalid", name: "", category: "utilities", status: "approved" }, headers: { Prefer: "return=minimal" } });
      add("A signed-in person cannot approve their own suggestion", refusedByRule(r), refusedByRule(r) ? "" : `not stopped by a rule (status ${r.status}, code ${r.code})`);
      r = await call("POST", "/rest/v1/app_suggestions", { token: TOKEN, body: { domain: "rls-check.invalid", url: "https://rls-check.invalid", name: "", category: "utilities", votes: 99 }, headers: { Prefer: "return=minimal" } });
      add("A signed-in person cannot start with votes", refusedByRule(r), refusedByRule(r) ? "" : `not stopped by a rule (status ${r.status}, code ${r.code})`);
      r = await call("POST", "/rest/v1/app_suggestions", { token: TOKEN, body: { domain: "rls-check.invalid", url: "https://rls-check.invalid", name: "", category: "utilities", created_by: OTHER }, headers: { Prefer: "return=minimal" } });
      add("A signed-in person cannot suggest in someone else's name", refusedByRule(r), refusedByRule(r) ? "" : `not stopped by a rule (status ${r.status}, code ${r.code})`);
      r = await call("POST", "/rest/v1/app_votes", { token: TOKEN, body: { app_id: ZERO, user_id: OTHER }, headers: { Prefer: "return=minimal" } });
      add("A signed-in person cannot vote in someone else's name", refusedByRule(r), refusedByRule(r) ? "" : `not stopped by a rule (status ${r.status}, code ${r.code})`);
      r = await call("GET", "/rest/v1/app_suggestions?select=created_by,status&limit=500", { token: TOKEN });
      const leak = Array.isArray(r.json) ? r.json.filter(x=> x.status !== "approved" && x.created_by !== me).length : 0;
      add("A signed-in person sees only approved apps and their own", leak === 0, leak ? `could see ${leak} other person's unapproved row(s)` : "");
    }
    if(me){
      for(const table of ["backups", "backup_history"]){
        const r = await call("GET", `/rest/v1/${table}?select=user_id&limit=500`, { token: TOKEN });
        if(tableMissing(r)) continue;
        const others = Array.isArray(r.json) ? r.json.filter(x=> x.user_id !== me).length : 0;
        add(`A signed-in person sees only their own ${table}`, others === 0, others ? `could see ${others} row(s) of other people` : "");
      }
    }
  }

  const w = Math.max(...results.map(r=> r.name.length));
  results.forEach(r=> console.log((r.ok === null ? "SKIP" : r.ok ? "PASS" : "FAIL") + "  " + r.name.padEnd(w) + (r.detail ? "   " + r.detail : "")));
  const fails = results.filter(r=> r.ok === false).length;
  console.log("\n" + (fails ? `${fails} check(s) FAILED. Fix these in Supabase first.` : "All checks passed.") + "  (" + results.filter(r=> r.ok).length + " passed, " + results.filter(r=> r.ok === null).length + " skipped)");
  process.exit(fails ? 1 : 0);
})();
