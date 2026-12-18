"use strict";

/* ============ TOUR, TUTORIALS AND TIPS ============
   One small, dependency-free helper that replaces the old "Getting Started" app.
   - A short intro tour (5 steps) shown once to first-time visitors.
   - Two hands-on tutorials ("Add your first website", "Organize your desktop"): they only move on
     after the real app state changes (a new icon really exists in state.icons) — nothing is faked.
   - Quick tips for single features, opened on request only.
   Everything is reachable from Settings > More > "Help & tutorials" and the command palette.
   Only one tour can be active at a time. Targets are found with stable data-tour="..." attributes.
   Progress is remembered in localStorage under on369_onboarding_v1 (nothing else is touched). */

const TOUR_KEY = "on369_onboarding_v1";
const TOUR_STATUSES = ["not_started", "in_progress", "completed", "dismissed"];
const TOUR_NAMES = ["introduction", "addWebsite", "organizeDesktop"];
let tourMemory = null;        // used only if localStorage is blocked
let tourActive = null;        // the one running tour, or null


/* ---- progress storage (kept separate so cloud sync could use it later) ---- */

function tourLoad(){
  try{
    const raw = JSON.parse(localStorage.getItem(TOUR_KEY));
    if(raw && raw.version === 1 && raw.tours && typeof raw.tours === "object"){
      const tours = {};
      TOUR_NAMES.forEach(n=>{ tours[n] = TOUR_STATUSES.indexOf(raw.tours[n]) >= 0 ? raw.tours[n] : "not_started"; });
      return { version:1, tours };
    }
  }catch(e){ /* missing, blocked or damaged: start fresh */ }
  if(tourMemory) return tourMemory;
  const tours = {}; TOUR_NAMES.forEach(n=>{ tours[n] = "not_started"; });
  return { version:1, tours };
}

function tourStorageOk(){
  try{ localStorage.setItem(TOUR_KEY + "_t", "1"); localStorage.removeItem(TOUR_KEY + "_t"); return true; }
  catch(e){ return false; }
}

function tourStatus(name){ return tourLoad().tours[name] || "not_started"; }

function tourSetStatus(name, status){
  if(TOUR_NAMES.indexOf(name) < 0 || TOUR_STATUSES.indexOf(status) < 0) return;
  const data = tourLoad();
  data.tours[name] = status;
  tourMemory = data;
  try{ localStorage.setItem(TOUR_KEY, JSON.stringify(data)); }catch(e){ /* blocked: memory only */ }
}


/* ---- small helpers ---- */

function tourEl(tag, cls, text){
  const el = document.createElement(tag);
  if(cls) el.className = cls;
  if(text != null) el.textContent = text;
  return el;
}

function tourQuery(name){ return document.querySelector('[data-tour="' + name + '"]'); }

// Visible means: it exists, has a size, is not display:none / visibility:hidden / opacity:0 (itself or any
// parent), is not disabled, and is at least partly on screen. Not just offsetParent.
function tourVisible(el){
  if(!el || !el.isConnected || el.disabled) return false;
  const r = el.getBoundingClientRect();
  if(r.width < 2 || r.height < 2) return false;
  if(r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) return false;
  for(let n = el; n && n.nodeType === 1; n = n.parentElement){
    const cs = getComputedStyle(n);
    if(cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
  }
  return true;
}

// Something is already on screen that a tour should not talk over. `strict` (the automatic start) also
// waits for open app windows, menus and the Settings panel.
function tourBusy(strict){
  if(document.querySelector(".overlay.open, .cmdk-overlay:not([hidden]), #lockScreen")) return true;
  if(folderOverlay.classList.contains("open")) return true;
  return !!strict && (!!document.querySelector(".ctx-menu") || document.getElementById("settingsPop").classList.contains("open") || windows.length > 0);
}

function tourItemModalOpen(type){
  return itemOverlay.classList.contains("open") && !!modalCtx && modalCtx.mode === "create" && modalCtx.type === type;
}

function tourNewItem(ctx, type){
  return state.icons.find(i=> !ctx.before.has(i.id) && i.type === type) || null;
}


/* ---- what each tour says ---- */

const TOUR_INTRO = [
  { title:"Welcome to your webtop", text:"Your personal online desktop. Keep your websites, apps and tools together in one organized space." },
  { target:"add", place:"left", title:"Add what you use", text:"Press + to add websites, folders, apps and widgets. Right-clicking empty space opens the same menu." },
  { target:"search", title:"Find anything fast", text:"Search your own icons or the whole web from one place." },
  { target:"webtop-switcher", title:"Create more webtops", text:"Use separate webtops for work, study and fun. Press + next to the tabs to add one, or start from a ready-made template." },
  { target:"settings", title:"Make it yours", text:"Themes, wallpapers, fonts and sizes live here. You will also find Help & tutorials under Settings > More.",
    extra:{ label:"Try adding a website", run:()=> startTutorial("addWebsite") } }
];

const TOUR_ADD_WEBSITE = [
  { target:"add", place:"left", title:"1. Open the add menu", text:"Press the + button, then choose Add New App.",
    wait:(c)=> tourItemModalOpen("bookmark") },
  { target:"item-url", title:"2. Type a web address", text:"For example: wikipedia.org. Then press Next.",
    needs:()=> tourItemModalOpen("bookmark"),
    gate:()=> /\S\.\S/.test(itemUrl.value.trim()), gateHint:"Type a web address to continue." },
  { target:"item-save", title:"3. Save it", text:"Press Save to put the website on your webtop.",
    needs:()=> tourItemModalOpen("bookmark"),
    hint:()=> itemUrl.value.trim() ? "" : "The address is empty. Type one first.",
    wait:(c)=> !!tourNewItem(c, "bookmark") },
  { targetFn:(c)=> { const it = tourNewItem(c, "bookmark"); return it ? document.querySelector('.icon[data-id="' + it.id + '"]') : null; },
    title:"Done! Your website is here", text:"Click it to open the site, drag it anywhere, or right-click it for more options.", last:"Finish" }
];

const TOUR_ORGANIZE = [
  { target:"add", place:"left", title:"1. Open the add menu", text:"Press the + button, then choose Folder.",
    wait:(c)=> tourItemModalOpen("folder") },
  { target:"item-label", title:"2. Name your folder", text:"For example: Work. Then press Next.",
    needs:()=> tourItemModalOpen("folder"),
    gate:()=> !!itemLabel.value.trim(), gateHint:"Type a name to continue." },
  { target:"item-save", title:"3. Save it", text:"Press Save to create the folder.",
    needs:()=> tourItemModalOpen("folder"),
    hint:()=> itemLabel.value.trim() ? "" : "The name is empty. Type one first.",
    wait:(c)=> !!tourNewItem(c, "folder") },
  { targetFn:(c)=> { const it = tourNewItem(c, "folder"); return it ? document.querySelector('.icon[data-id="' + it.id + '"]') : null; },
    title:"Your folder is ready", text:"Drag icons onto it to keep related things together. Open it to see what is inside.", last:"Finish" }
];

const TOUR_TIPS = {
  webtops:   { label:"Webtops", target:"webtop-switcher", title:"Several webtops", text:"Each tab is its own webtop. Press + next to the tabs for a new one, or right-click a tab to rename it or set a PIN." },
  widgets:   { label:"Widgets", target:"add", place:"left", title:"Widgets", text:"Press + and choose Widget for clocks, calendars, shelves, boards and more." },
  themes:    { label:"Themes and wallpapers", target:"settings", title:"Themes and wallpapers", text:"Open Settings to switch theme, dark mode, wallpaper, font and icon size." },
  discover:  { label:"Discover Apps", target:"discover", title:"Discover Apps", text:"Browse ready-made apps and sites, and vote for what others suggested." },
  palette:   { label:"Command palette", title:"Command palette", text:"Press Ctrl+K to jump to any icon, app, webtop or action by typing a few letters. On a phone, use the + menu." }
};


/* ---- the engine ---- */

function tourCleanup(){
  const t = tourActive;
  if(!t) return;
  clearInterval(t.timer);
  t.ac.abort();                                   // removes every listener added for this tour
  if(t.root && t.root.parentNode) t.root.parentNode.removeChild(t.root);
  tourActive = null;
}

// status: what to remember for this tour ("completed", "dismissed", or null to leave it alone).
function tourEnd(status){
  const t = tourActive;
  if(!t) return;
  const back = t.returnFocus;
  tourCleanup();
  if(t.name && status) tourSetStatus(t.name, status);
  if(back && back.isConnected && !itemOverlay.classList.contains("open")){ try{ back.focus(); }catch(e){} }
}

function tourStart(name, steps, opts){
  opts = opts || {};
  if(tourActive) tourEnd(tourActive.name && tourStatus(tourActive.name) === "in_progress" ? "dismissed" : null);
  if(typeof closeCtxMenu === "function") closeCtxMenu();
  document.getElementById("settingsPop").classList.remove("open");
  const ctx = { before: new Set(state.icons.map(i=> i.id)) };
  // Intro steps whose target is not on screen (for example on a small phone) are left out.
  const list = steps.filter(s=> !s.target || s.wait || s.gate || s.needs || tourVisible(tourQuery(s.target)));
  if(!list.length) return false;

  const ac = new AbortController();
  const root = tourEl("div", "tour-root");
  const catcher = tourEl("div", "tour-catch");
  const dim = tourEl("div", "tour-dim");
  const pop = tourEl("div", "tour-pop");
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-modal", "false");
  pop.tabIndex = -1;
  root.append(catcher, dim, pop);
  document.body.appendChild(root);

  tourActive = { name, steps:list, i:-1, ctx, root, catcher, dim, pop, ac, timer:null, el:null,
                 returnFocus: document.activeElement, single: !!opts.single };
  const t = tourActive;
  const sig = { signal: ac.signal };

  // Clicking the dimmed area closes the intro/tips (never a tutorial, where the app must stay usable).
  catcher.addEventListener("click", ()=>{ if(!tourIsHandsOn(t)) tourEnd(name ? "dismissed" : null); }, sig);
  const reflow = ()=> tourPlace();
  window.addEventListener("resize", reflow, sig);
  window.addEventListener("scroll", reflow, Object.assign({ capture:true }, sig));
  document.addEventListener("keydown", (e)=> tourKey(e, t), Object.assign({ capture:true }, sig));
  t.timer = setInterval(()=> tourTick(t), 150);

  if(name && tourStatus(name) !== "completed") tourSetStatus(name, "in_progress");
  tourGo(0);
  return true;
}

function tourIsHandsOn(t){ return t.steps.some(s=> s.wait || s.gate); }

function tourStepEl(t){
  const s = t.steps[t.i];
  if(!s) return null;
  const el = s.targetFn ? s.targetFn(t.ctx) : s.target ? tourQuery(s.target) : null;
  return tourVisible(el) ? el : null;
}

function tourGo(i){
  const t = tourActive;
  if(!t) return;
  if(i >= t.steps.length){ tourEnd("completed"); return; }
  if(i < 0) i = 0;
  t.i = i;
  const s = t.steps[i], handsOn = !!(s.wait || s.gate);
  const last = i === t.steps.length - 1;
  const pop = t.pop;
  pop.textContent = "";

  const head = tourEl("div", "tour-head");
  const title = tourEl("h2", "tour-title", s.title);
  title.id = "tourTitle";
  const x = tourEl("button", "tour-x", "\u00D7");
  x.type = "button"; x.setAttribute("aria-label", "Close this guide");
  x.addEventListener("click", ()=> tourEnd(t.name ? "dismissed" : null));
  head.append(title, x);

  const text = tourEl("p", "tour-text", s.text);
  const hint = tourEl("p", "tour-hint"); hint.setAttribute("aria-live", "polite");
  const foot = tourEl("div", "tour-foot");
  const count = t.steps.length > 1 ? tourEl("span", "tour-count", (i + 1) + " / " + t.steps.length) : null;
  const dots = tourEl("span", "tour-dots"); dots.setAttribute("aria-hidden", "true");
  if(count) t.steps.forEach((_, n)=> dots.appendChild(tourEl("i", n === i ? "on" : "")));
  const btns = tourEl("span", "tour-btns");
  const back = tourEl("button", "tour-btn", "Back"); back.type = "button";
  back.addEventListener("click", ()=> tourGo(i - 1));
  if(i === 0 || t.single || (handsOn && s.wait)) back.hidden = true;
  const next = tourEl("button", "tour-btn primary", last ? (s.last || "Done") : "Next"); next.type = "button";
  next.addEventListener("click", ()=> tourGo(i + 1));
  if(s.wait){ next.hidden = true; }            // moves on by itself when the real action happens
  btns.append(back);
  if(s.extra){
    const ex = tourEl("button", "tour-btn", s.extra.label); ex.type = "button";
    ex.addEventListener("click", ()=>{ const run = s.extra.run; tourEnd("completed"); run(); });
    btns.append(ex);
  }
  btns.append(next);
  foot.append(count || tourEl("span"), dots, btns);
  pop.append(head, text, hint, foot);
  pop.setAttribute("aria-labelledby", "tourTitle");

  t.refs = { hint, next };
  t.root.classList.toggle("hands-on", handsOn);
  t.el = tourStepEl(t);
  if(t.el){
    const r = t.el.getBoundingClientRect();
    if(r.top < 0 || r.bottom > window.innerHeight){
      const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      t.el.scrollIntoView({ block:"center", behavior: calm ? "auto" : "smooth" });
    }
  }
  tourPlace();
  if(!handsOn) pop.focus({ preventScroll:true });   // hands-on steps keep the focus where the person is typing
  tourTick(t);
}

function tourTick(t){
  if(tourActive !== t) return;
  const s = t.steps[t.i];
  if(!s) return;
  if(s.wait && s.wait(t.ctx)){ tourGo(t.i + 1); return; }   // the real action happened (checked first: Save also closes the form)
  if(s.needs && !s.needs(t.ctx)){                    // the form was closed: start the tutorial step over
    tourGo(0);
    t.refs.hint.textContent = "No problem. Let's start this step again.";
    return;
  }
  if(!t.el || !t.el.isConnected || !tourVisible(t.el)){ t.el = tourStepEl(t); }   // survives re-renders
  if(s.gate){
    const ok = !!s.gate(t.ctx);
    t.refs.next.disabled = !ok;
    t.refs.hint.textContent = ok ? "" : (s.gateHint || "");
  }else if(s.hint){
    t.refs.hint.textContent = s.hint(t.ctx) || "";
  }
  tourPlace();
}

function tourKey(e, t){
  if(tourActive !== t) return;
  if(e.key === "Escape"){ tourEnd(t.name ? "dismissed" : null); return; }
  const tag = (document.activeElement && document.activeElement.tagName) || "";
  if(/INPUT|TEXTAREA|SELECT/.test(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
  const s = t.steps[t.i];
  if(e.key === "ArrowRight" && s && !s.wait && !t.refs.next.disabled && !t.refs.next.hidden){ e.preventDefault(); tourGo(t.i + 1); }
  if(e.key === "ArrowLeft" && t.i > 0 && !t.single && !(s && s.wait)){ e.preventDefault(); tourGo(t.i - 1); }
}

// Draw the spotlight and put the box next to it, always fully on screen.
function tourPlace(){
  const t = tourActive;
  if(!t) return;
  const vw = window.innerWidth, vh = window.innerHeight, pop = t.pop, dim = t.dim;
  pop.style.maxWidth = Math.min(340, vw - 20) + "px";
  const pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 12, m = 10;
  let rect = null;
  if(t.el && tourVisible(t.el)){
    const b = t.el.getBoundingClientRect(), pad = 6;
    rect = { x:b.left - pad, y:b.top - pad, w:b.width + pad * 2, h:b.height + pad * 2 };
  }
  if(rect){
    dim.style.cssText = "left:" + rect.x + "px;top:" + rect.y + "px;width:" + rect.w + "px;height:" + rect.h + "px;";
  }else{
    dim.style.cssText = "left:" + vw / 2 + "px;top:" + vh / 2 + "px;width:0;height:0;";
  }
  let x, y;
  if(!rect || rect.w > vw * 0.9 && rect.h > vh * 0.6){
    x = (vw - pw) / 2; y = (vh - ph) / 2;
  }else{
    const s = t.steps[t.i], narrow = vw < 640;
    const spots = {
      bottom:{ ok: rect.y + rect.h + gap + ph <= vh - m, x: rect.x + rect.w / 2 - pw / 2, y: rect.y + rect.h + gap },
      top:   { ok: rect.y - gap - ph >= m,               x: rect.x + rect.w / 2 - pw / 2, y: rect.y - gap - ph },
      right: { ok: rect.x + rect.w + gap + pw <= vw - m, x: rect.x + rect.w + gap,        y: rect.y + rect.h / 2 - ph / 2 },
      left:  { ok: rect.x - gap - pw >= m,               x: rect.x - gap - pw,            y: rect.y + rect.h / 2 - ph / 2 }
    };
    let order = narrow ? ["bottom", "top"] : ["bottom", "top", "right", "left"];
    if(s && s.place && !narrow) order = [s.place].concat(order.filter(o=> o !== s.place));
    const pick = order.find(o=> spots[o].ok);
    if(pick){ x = spots[pick].x; y = spots[pick].y; }
    else{                                          // no side fits: use the roomier of top/bottom
      const below = vh - (rect.y + rect.h), above = rect.y;
      x = rect.x + rect.w / 2 - pw / 2;
      y = below >= above ? rect.y + rect.h + gap : rect.y - gap - ph;
    }
  }
  pop.style.left = Math.max(m, Math.min(x, vw - pw - m)) + "px";
  pop.style.top = Math.max(m, Math.min(y, vh - ph - m)) + "px";
}


/* ---- public API (all global, like the rest of the app) ---- */

function tourCanStart(){
  if(!tourBusy(false)) return true;
  statusEl.textContent = "Close what is open first, then try again.";
  return false;
}

function startProductTour(){
  if(tourActive) tourEnd(null);
  return tourCanStart() ? tourStart("introduction", TOUR_INTRO) : false;
}

function startTutorial(name){
  const steps = name === "addWebsite" ? TOUR_ADD_WEBSITE : name === "organizeDesktop" ? TOUR_ORGANIZE : null;
  if(!steps){ console.warn("on369: unknown tutorial", name); return false; }
  if(tourActive) tourEnd(null);
  if(!tourCanStart()) return false;
  return tourStart(name, steps);
}

function showFeatureHint(key){
  const h = TOUR_TIPS[key];
  if(!h){ console.warn("on369: unknown tip", key); return false; }
  if(tourActive) tourEnd(null);
  if(!tourCanStart()) return false;
  const step = { title:h.title, text:h.text, last:"Got it" };
  if(h.target && tourVisible(tourQuery(h.target))) step.target = h.target;   // otherwise shown in the middle
  if(h.place) step.place = h.place;
  return tourStart(null, [step], { single:true });
}

function resetOnboarding(){
  if(tourActive) tourEnd(null);
  tourMemory = null;
  try{ localStorage.removeItem(TOUR_KEY); }catch(e){}
  statusEl.textContent = "Tour progress reset.";
}

function startOnboarding(){ return startProductTour(); }

window.startAppTour = startProductTour;     // for any existing button that wants the tour

// Only for a first-time visitor, once, after the app has settled; never over something else.
function tourAutoStart(skip){
  if(skip || state.gettingStartedDismissed || !tourStorageOk()) return;
  if(tourStatus("introduction") !== "not_started") return;
  setTimeout(()=>{
    if(tourActive || tourBusy(true) || tourStatus("introduction") !== "not_started") return;
    tourStart("introduction", TOUR_INTRO);
  }, 900);
}


/* ---- Help & tutorials menu (the native menu, so it looks like the rest of the app) ---- */

function tourHelpItems(){
  const mark = (n)=> tourStatus(n) === "completed" ? "Done" : "";
  return [
    { label:"Replay the tour", icon:"globe", hint: mark("introduction"), action: ()=> startProductTour() },
    { label:"Add your first website", icon:"bookmark", hint: mark("addWebsite"), action: ()=> startTutorial("addWebsite") },
    { label:"Organize your desktop", icon:"folder", hint: mark("organizeDesktop"), action: ()=> startTutorial("organizeDesktop") },
    "sep",
    { label:"Quick tips", icon:"grid", submenu: Object.keys(TOUR_TIPS).map(k=> ({ label: TOUR_TIPS[k].label, icon:"star", action: ()=> showFeatureHint(k) })) },
    "sep",
    { label:"Reset tour progress", icon:"check", action: ()=> resetOnboarding() }
  ];
}

/* Runs once at startup (see main.js). */
function initUiTour(){
  const btn = document.getElementById("replayGuideBtn");
  if(!btn) return;
  btn.addEventListener("click", (e)=>{
    e.stopPropagation();
    const r = btn.getBoundingClientRect();
    document.getElementById("settingsPop").classList.remove("open");
    buildMenu(tourHelpItems(), r.left, r.bottom + 4);
  });
}
