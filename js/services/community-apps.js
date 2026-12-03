"use strict";

/* ============ DISCOVER APPS (community picks) ============
   People suggest web apps, vote for them, and the most popular rise to the top, overall and per category.
   Data lives in Supabase (the same project as Cloud Backup). Set it up once with tools/community-apps.sql.
   - Anyone can browse (only approved apps are shown). Voting and suggesting need the Google sign-in from Cloud Backup.
   - New suggestions wait for approval, which you do in the Supabase Table Editor (status: pending -> approved).
   - The server enforces the rules (one vote per person, 5 suggestions a day, one entry per website). This file only
     makes them pleasant to use. Re-uses sb(), sess, cloudToken() and cloudSignInGoogle() from cloud-backup.js. */

const commCategories = ()=> Object.keys(CATEGORY_LABELS).filter(k=> k !== "featured" && k !== "on369");

// "notion.so/pricing" -> { url: "https://notion.so/pricing", domain: "notion.so" }, or null if it isn't a usable web address.
function commParseUrl(raw){
  let t = String(raw || "").trim(); if(!t) return null;
  if(!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = "https://" + t;
  let u; try{ u = new URL(t); }catch(_){ return null; }
  if(u.protocol !== "https:" && u.protocol !== "http:") return null;
  const domain = u.hostname.toLowerCase().replace(/^www\./, "");
  if(!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(domain)) return null;   // needs a real name like example.com (no localhost or IP numbers)
  return { url: u.origin + (u.pathname === "/" ? "" : u.pathname), domain };
}

// "Most popular" = most votes (newer first when tied). "Trending" = votes, but older apps fade slowly so new good ones can rise.
function commScore(app, mode, now){
  if(mode !== "trending") return app.votes;
  const days = Math.max(0, ((now || Date.now()) - new Date(app.created_at).getTime()) / 86400000);
  return app.votes / Math.pow(days + 2, 1.5);
}
function commSort(list, mode, now){
  const t = now || Date.now();
  return list.slice().sort((a, b)=> (commScore(b, mode, t) - commScore(a, mode, t)) || (new Date(b.created_at) - new Date(a.created_at)));
}

const commFields = "id,domain,url,name,description,category,votes,created_at";
async function commFetchApps(){
  return (await sb(`/rest/v1/app_suggestions?select=${commFields}&status=eq.approved&order=votes.desc,created_at.desc&limit=300`)) || [];
}
async function commFetchMine(){
  const t = await cloudToken();
  const [votes, subs] = await Promise.all([
    sb(`/rest/v1/app_votes?select=app_id&user_id=eq.${sess.user_id}`, { token: t }),
    sb(`/rest/v1/app_suggestions?select=id,domain,name,status&created_by=eq.${sess.user_id}&status=neq.approved&order=created_at.desc&limit=20`, { token: t })
  ]);
  return { votes: new Set((votes || []).map(v=> v.app_id)), pending: subs || [] };
}
async function commSetVote(appId, on){
  const t = await cloudToken();
  if(on) await sb("/rest/v1/app_votes", { method:"POST", token: t, headers:{ Prefer:"return=minimal" }, body:{ app_id: appId, user_id: sess.user_id } });
  else await sb(`/rest/v1/app_votes?app_id=eq.${appId}&user_id=eq.${sess.user_id}`, { method:"DELETE", token: t });
}
async function commSuggest(f){
  const parsed = commParseUrl(f.url);
  if(!parsed) throw new Error("That doesn't look like a website address. Try something like notion.so");
  const name = String(f.name || "").trim().slice(0, 40);
  if(!name) throw new Error("Please give the app a name.");
  if(!commCategories().includes(f.category)) throw new Error("Please choose a category.");
  try{
    await sb("/rest/v1/app_suggestions", { method:"POST", token: await cloudToken(), headers:{ Prefer:"return=minimal" },
      body:{ domain: parsed.domain, url: parsed.url, name, description: String(f.description || "").trim().slice(0, 140), category: f.category } });
  }catch(e){
    if(/duplicate key|unique/i.test(e.message)) throw new Error("Someone already suggested this app. If it isn't in the list yet, it is waiting for approval.");
    throw e;
  }
  return parsed;
}

// Same steps as the Web app picker: put the app on the current webtop.
function commAddToWebtop(app){
  if(state.icons.some(i=> i.type === "webapp" && i.url === app.url && i.parentId === null && i.space === state.activeWebtop)){
    statusEl.textContent = `${app.name} is already on this webtop.`; return false;
  }
  const slot = nextFreeSlot(null);
  const item = createItem("webapp", { label: app.name, url: app.url, color: COLORS[state.icons.length % COLORS.length], x: slot.x, y: slot.y, parentId: null });
  if(!item) return false;
  item.space = state.activeWebtop;
  state.icons.push(item); tryEnrichWebApp(item); save(); render();
  statusEl.textContent = `${app.name} added to your webtop.`;
  return true;
}

// If the website is one of the built-in catalog apps, reuse its category and description as a starting point.
function commGuess(domain){
  for(const id of Object.keys(APP_CATALOG)){
    const a = APP_CATALOG[id], p = commParseUrl(a.url);
    if(p && p.domain === domain) return { category: (a.categories || []).find(c=> commCategories().includes(c)) || "", description: String(a.desc || "").slice(0, 140) };
  }
  return { category:"", description:"" };
}

// The small window asked before sharing: what is being shared, the approval warning, and a category. Resolves the category, or null if cancelled.
function commAskShare({ name, domain, category }){
  return new Promise((resolve)=>{
    const back = document.createElement("div"); back.className = "cloud-modal-back";
    const box = document.createElement("div"); box.className = "cloud-modal confirm-modal"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    const title = document.createElement("div"); title.className = "confirm-title"; title.textContent = "Share to Discovery";
    const msg = document.createElement("p"); msg.textContent = `\u201C${name}\u201D (${domain}) isn't in Discovery yet. It will be shared with everyone once the admin approves it.`;
    const label = document.createElement("p"); label.className = "cloud-note"; label.textContent = "Pick the category it belongs to:";
    const sel = document.createElement("select"); sel.setAttribute("aria-label", "Category"); sel.className = "disc-share-select";
    sel.append(new Option("Choose a category\u2026", ""));
    commCategories().forEach(k=> sel.append(new Option(CATEGORY_LABELS[k], k)));
    sel.value = category || "";
    const err = document.createElement("p"); err.className = "cloud-msg err"; err.hidden = true;
    const ok = document.createElement("button"); ok.className = "primary"; ok.type = "button"; ok.textContent = "Share";
    const no = document.createElement("button"); no.type = "button"; no.textContent = "Cancel";
    const done = (v)=>{ document.removeEventListener("keydown", onKey, true); back.remove(); resolve(v); };
    const onKey = (e)=>{ if(e.key === "Escape"){ e.stopPropagation(); done(null); } };
    ok.addEventListener("click", ()=>{ if(!sel.value){ err.textContent = "Please choose a category."; err.hidden = false; return; } done(sel.value); });
    no.addEventListener("click", ()=> done(null));
    back.addEventListener("pointerdown", (e)=>{ if(e.target === back) done(null); });
    document.addEventListener("keydown", onKey, true);
    box.append(title, msg, label, sel, err, ok, no); back.appendChild(box); document.body.appendChild(back); sel.focus();
  });
}

// Right-click an icon > "Share to Discovery". Skips apps that are already listed; otherwise warns that the admin must approve it first.
async function shareToDiscovery(item){
  const parsed = (item.type === "bookmark" || item.type === "webapp") && !tabGroupOf(item) ? commParseUrl(item.url) : null;
  if(!parsed){ statusEl.textContent = "Only bookmarks and web apps with a website address can be shared."; return; }
  if(!cloudConfigured()){ statusEl.textContent = "Discovery isn't set up yet."; return; }
  if(!sess){ statusEl.textContent = "Sign in with Google to share an app."; openDiscover("user"); return; }
  let apps = null; try{ apps = await commFetchApps(); }catch(_){}
  const known = apps && apps.find(a=> a.domain === parsed.domain);
  if(known){ statusEl.textContent = `${known.name} is already in Discovery.`; return; }
  const name = String(item.label || "").trim().slice(0, 40) || parsed.domain;
  const guess = commGuess(parsed.domain);
  const category = await commAskShare({ name, domain: parsed.domain, category: guess.category });
  if(!category) return;
  try{
    await commSuggest({ url: parsed.url, name, category, description: guess.description });
    statusEl.textContent = `Thanks! \u201C${name}\u201D will be shared once the admin approves it.`;
  }catch(e){ statusEl.textContent = e.message || "Couldn't share this app."; }
}

// The compass icon used in the window title bar and the taskbar (same style as the top bar button).
function discoverSVG(color){
  return `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M15.5 8.5l-2 5-5 2 2-5z"></path></svg>`;
}

// The Discover Apps window: two tabs. "System Suggested" is the web app picker (apps chosen by on369);
// "User Suggested" is the community list with votes (renderCommunityPanel above).
let discTab = "system", discSwitch = null;
function renderDiscoverApp(body){
  const shell = document.createElement("div"); shell.className = "disc-shell";
  const tabs = document.createElement("div"); tabs.className = "disc-tabs"; tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Discover Apps");
  const panel = document.createElement("div"); panel.className = "disc-panel"; panel.setAttribute("role", "tabpanel");
  const btns = {};
  [["system", "System Suggested"], ["user", "User Suggested"]].forEach(([id, label])=>{
    const b = document.createElement("button"); b.type = "button"; b.className = "disc-tab"; b.setAttribute("role", "tab"); b.textContent = label;
    b.addEventListener("click", ()=> show(id)); btns[id] = b; tabs.appendChild(b);
  });
  function show(id){
    discTab = id;
    Object.keys(btns).forEach(k=>{ btns[k].classList.toggle("on", k === id); btns[k].setAttribute("aria-selected", String(k === id)); });
    panel.innerHTML = "";
    if(id === "system") openWebAppPicker({ host: panel }); else renderCommunityPanel(panel);
  }
  shell.append(tabs, panel); body.innerHTML = ""; body.appendChild(shell);
  discSwitch = (id)=>{ if(shell.isConnected) show(id); };
  show(discTab);
}

// tab: "system" or "user" to jump to that tab; otherwise the window opens on the tab used last.
function openDiscover(tab){
  if(tab === "system" || tab === "user") discTab = tab;
  if(discSwitch && AppManager.isRunning("discover")) discSwitch(discTab);
  AppManager.launch("discover", { title:"Discover Apps", color: COLORS[2] });
}

function renderCommunityPanel(host){
  const root = document.createElement("div"); root.className = "disc-app";
  host.appendChild(root);
  const el = (tag, cls, text)=>{ const n = document.createElement(tag); if(cls) n.className = cls; if(text != null) n.textContent = text; return n; };
  let apps = null, loadErr = "", cat = "all", mode = "popular", mine = { votes: new Set(), pending: [] };
  let msg = "", err = false, showForm = false, busy = false, form = { url:"", name:"", category:"", description:"" };

  async function load(){
    try{ apps = await commFetchApps(); loadErr = ""; }catch(e){ apps = []; loadErr = e.message || "Couldn't load the list."; }
    if(sess){ try{ mine = await commFetchMine(); }catch(_){} }
    draw();
  }

  async function vote(app){
    if(busy) return;
    if(!sess){ msg = "Sign in to vote."; err = true; return draw(); }
    busy = true;
    const on = !mine.votes.has(app.id);
    try{
      await commSetVote(app.id, on);
      on ? mine.votes.add(app.id) : mine.votes.delete(app.id);
      app.votes = Math.max(0, app.votes + (on ? 1 : -1)); msg = ""; err = false;
    }catch(e){ msg = e.message || "Couldn't save your vote."; err = true; }
    busy = false; draw();
  }

  async function submit(){
    if(busy) return;
    const parsed = commParseUrl(form.url);
    const known = parsed && (apps || []).find(a=> a.domain === parsed.domain);
    if(known){ msg = `${known.name} is already in the list. You can vote for it.`; err = false; showForm = false; return draw(); }
    busy = true; msg = "Sending\u2026"; err = false; draw();
    const sentName = form.name.trim().slice(0, 40);
    try{
      const p = await commSuggest(form);
      mine.pending.unshift({ id: "new" + Date.now(), domain: p.domain, name: sentName, status:"pending" });
      form = { url:"", name:"", category:"", description:"" }; showForm = false;
      msg = "Thanks! Your suggestion will appear once it is approved.";
    }catch(e){ msg = e.message || "Couldn't send your suggestion."; err = true; }
    busy = false; draw();
  }

  function card(app){
    const row = el("div", "disc-row");
    const voted = mine.votes.has(app.id);
    const v = el("button", "disc-vote" + (voted ? " on" : ""));
    v.type = "button"; v.setAttribute("aria-pressed", String(voted)); v.title = voted ? "Remove your vote" : "Vote for this app";
    v.append(el("span", "disc-arrow", "\u25B2"), el("span", "disc-count", String(app.votes)));
    v.addEventListener("click", ()=> vote(app));
    const info = el("div", "disc-info");
    const top = el("div", "disc-top"); top.append(el("span", "disc-name", app.name), el("span", "disc-cat", CATEGORY_LABELS[app.category] || app.category));
    info.append(top);
    if(app.description) info.append(el("div", "disc-desc", app.description));
    const link = el("a", "disc-site", app.domain); link.href = app.url; link.target = "_blank"; link.rel = "noopener noreferrer";
    info.append(link);
    const add = el("button", "disc-add", "Add"); add.type = "button"; add.title = "Add " + app.name + " to your webtop";
    add.addEventListener("click", ()=>{ if(commAddToWebtop(app)){ msg = `${app.name} added to your webtop.`; err = false; } else { msg = `${app.name} is already on this webtop.`; err = false; } draw(); });
    row.append(v, info, add);
    return row;
  }

  function formEl(){
    const f = el("div", "disc-form");
    const input = (key, ph, max)=>{ const i = el("input"); i.type = "text"; i.placeholder = ph; i.maxLength = max; i.value = form[key]; i.setAttribute("aria-label", ph); i.addEventListener("input", ()=>{ form[key] = i.value; }); return i; };
    const sel = el("select"); sel.setAttribute("aria-label", "Category");
    sel.append(new Option("Choose a category\u2026", ""));
    commCategories().forEach(k=> sel.append(new Option(CATEGORY_LABELS[k], k)));
    sel.value = form.category; sel.addEventListener("change", ()=>{ form.category = sel.value; });
    const send = el("button", "primary", "Send suggestion"); send.type = "button"; send.addEventListener("click", submit);
    f.append(input("url", "Website, e.g. notion.so", 300), input("name", "App name", 40), sel, input("description", "One short line about it (optional)", 140), send);
    return f;
  }

  function draw(){
    root.innerHTML = "";
    const head = el("div", "disc-head");
    head.append(el("h3", "", "Suggested by on369 users"));
    const sortBtn = el("button", "disc-sort", mode === "popular" ? "Most popular" : "Trending");
    sortBtn.type = "button"; sortBtn.title = mode === "popular" ? "Showing most votes first. Click for trending (new apps rise faster)." : "Showing trending. Click for most votes first.";
    sortBtn.addEventListener("click", ()=>{ mode = mode === "popular" ? "trending" : "popular"; draw(); });
    head.append(sortBtn); root.append(head);

    if(!cloudConfigured()){ root.append(el("p", "", "Discover apps isn't set up yet. It needs the Supabase project from Cloud Backup.")); return; }

    const pills = el("div", "disc-pills");
    [["all", "All"], ...commCategories().map(k=> [k, CATEGORY_LABELS[k]])].forEach(([k, label])=>{
      const b = el("button", "disc-pill" + (cat === k ? " on" : ""), label); b.type = "button";
      b.addEventListener("click", ()=>{ cat = k; draw(); }); pills.append(b);
    });
    root.append(pills);

    const list = el("div", "disc-list");
    if(apps === null) list.append(el("p", "cloud-note", "Loading\u2026"));
    else if(loadErr) list.append(el("p", "cloud-msg err", loadErr + " (If this is a new setup, run tools/community-apps.sql in Supabase first.)"));
    else{
      const shown = commSort(apps.filter(a=> cat === "all" || a.category === cat), mode);
      if(!shown.length) list.append(el("p", "cloud-note", cat === "all" ? "No apps here yet. Be the first to suggest one!" : "Nothing in this category yet. Suggest one!"));
      shown.forEach(a=> list.append(card(a)));
    }
    root.append(list);

    if(mine.pending.length) root.append(el("p", "cloud-note", "Waiting for approval: " + mine.pending.filter(p=> p.status === "pending").map(p=> p.name || p.domain).join(", ")));
    if(msg) root.append(el("p", err ? "cloud-msg err" : "cloud-msg", msg));

    const foot = el("div", "disc-foot");
    if(!sess){
      foot.append(el("p", "cloud-note", "Sign in with Google to vote and suggest apps. This is the same sign-in as Cloud Backup, so it also starts backing up your webtop."));
      const b = el("button", "primary", "Sign in with Google"); b.type = "button"; b.addEventListener("click", ()=> cloudSignInGoogle()); foot.append(b);
    }else if(showForm){ foot.append(formEl()); }
    else{
      const b = el("button", "primary", "Suggest an app"); b.type = "button"; b.addEventListener("click", ()=>{ showForm = true; msg = ""; draw(); }); foot.append(b);
    }
    root.append(foot);
  }

  draw(); load();
}

/* Runs once at startup (see main.js). */
function initServicesCommunityApps(){
  AppManager.register({
    id: "discover", name: "Discover Apps", description: "Web apps suggested by on369 and by other people, with votes. Suggest your own.",
    version: "1.0.0", developer: "on369", category: "utilities", icon: discoverSVG, render: renderDiscoverApp,
    permissions: ["network"], fileAssociations: [], shortcuts: [],
    defaultWidth: 560, defaultHeight: 620, minWidth: 340, minHeight: 380, maxWidth: 900, maxHeight: 900,
    resizable: true, singleton: true, backgroundCapable: false
  });
  const btn = document.getElementById("discoverBtn");
  if(btn){
    btn.addEventListener("click", ()=> openDiscover());
    btn.addEventListener("keydown", (e)=>{ if(e.key === "Enter" || e.key === " "){ e.preventDefault(); openDiscover(); } });
  }
}
