"use strict";

/* ============ SCENES ============
   A scene is a saved "look": theme, wallpaper, font, font size, icon size, whether icons are hidden, and which
   webtop you were on. One click puts everything back, so "Work", "Evening" or "Presenting" is a single tap.
   Scenes are listed in Settings > Look, in the right-click menu of the background, and in the command palette (Ctrl+K).
   They are saved with the other settings, so backups and cloud backup carry them too.
   A scene never changes your icons, folders or widgets, only how things look and which webtop is showing. */
const SCENES_MAX = 12;

function normalizeScenes(list){
  const seen = new Set(), out = [];
  (Array.isArray(list) ? list : []).forEach(s=>{
    if(!s || typeof s !== "object" || typeof s.id !== "string" || seen.has(s.id)) return;
    seen.add(s.id);
    const num = (v, lo, hi, d)=> typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
    out.push({
      id: s.id.slice(0, 20),
      name: String(s.name || "Scene").trim().slice(0, 24) || "Scene",
      theme: THEMES.some(t=> t.id === s.theme) ? s.theme : "verdant",
      colorMode: ["light", "dark", "auto"].includes(s.colorMode) ? s.colorMode : null,
      wallpaper: typeof s.wallpaper === "string" ? s.wallpaper.slice(0, 200) : "dots",
      wallpaperFit: typeof s.wallpaperFit === "string" && WALLPAPER_FIT_CSS[s.wallpaperFit] ? s.wallpaperFit : "fill",
      fontFamily: fontChoice(s.fontFamily).id,
      fontScale: num(s.fontScale, FONT_SCALE_MIN, FONT_SCALE_MAX, 1),
      iconScale: num(s.iconScale, ICON_SCALE_MIN, ICON_SCALE_MAX, 1),
      hideIcons: !!s.hideIcons,
      webtop: typeof s.webtop === "string" ? s.webtop.slice(0, 20) : null
    });
  });
  return out.slice(0, SCENES_MAX);
}

function sceneEsc(s){ return String(s).replace(/[&<>"']/g, c=> ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]); }
const sceneThemeOf = (sc)=> THEMES.find(t=> t.id === sc.theme) || THEMES[0];

// The scene's look compared with what is showing right now (used to mark the current scene).
function sceneMatches(sc){
  return sc.theme === state.theme && (sc.colorMode || null) === (state.colorMode || null) && sc.wallpaper === state.wallpaper && sc.fontFamily === state.fontFamily
    && Math.abs(sc.fontScale - (state.fontScale || 1)) < 0.001 && Math.abs(sc.iconScale - (state.iconScale || 1)) < 0.001
    && sc.hideIcons === !!state.hideIcons && (!sc.webtop || sc.webtop === state.activeWebtop || !state.webtops.some(w=> w.id === sc.webtop));
}

// Saves the current look. A scene with the same name (ignoring capitals) is updated instead of duplicated.
function sceneSaveCurrent(name){
  const nm = String(name || "").trim().slice(0, 24);
  if(!nm){ statusEl.textContent = "Give the scene a name first"; return false; }
  const look = { theme: state.theme, colorMode: state.colorMode || null, wallpaper: state.wallpaper, wallpaperFit: state.wallpaperFit, fontFamily: state.fontFamily,
    fontScale: state.fontScale || 1, iconScale: state.iconScale || 1, hideIcons: !!state.hideIcons, webtop: state.activeWebtop };
  const old = state.scenes.find(s=> s.name.toLowerCase() === nm.toLowerCase());
  if(old){ Object.assign(old, look, { name: nm }); }
  else{
    if(state.scenes.length >= SCENES_MAX){ statusEl.textContent = `You can keep up to ${SCENES_MAX} scenes. Delete one first.`; return false; }
    state.scenes.push({ id: "s" + Math.random().toString(36).slice(2, 8), name: nm, ...look });
  }
  state.scenes = normalizeScenes(state.scenes);
  save(); renderScenesList();
  statusEl.textContent = old ? `Scene \u201C${nm}\u201D updated` : `Scene \u201C${nm}\u201D saved`;
  return true;
}

function sceneApply(id){
  const sc = state.scenes.find(s=> s.id === id); if(!sc) return;
  // Switch webtop first (it brings its own wallpaper along), then put the saved look on top.
  // A private webtop is never opened from here: that would skip its PIN, so only the look is applied.
  if(sc.webtop && sc.webtop !== state.activeWebtop && state.webtops.some(w=> w.id === sc.webtop) && !webtopNeedsUnlock(sc.webtop)) switchWebtop(sc.webtop);
  state.theme = sc.theme; state.colorMode = sc.colorMode || null; state.wallpaper = sc.wallpaper; state.wallpaperFit = sc.wallpaperFit;
  state.fontFamily = sc.fontFamily; state.fontScale = sc.fontScale; state.iconScale = sc.iconScale; state.hideIcons = sc.hideIcons;
  applyAppearance(); applyHideIcons(); applyIconScale(); updateIconSizeReadout();
  render(); renderScenesList();
  statusEl.textContent = `Scene: ${sc.name}`;
  save();
}

function sceneDelete(id){
  const sc = state.scenes.find(s=> s.id === id); if(!sc) return;
  state.scenes = state.scenes.filter(s=> s.id !== id);
  save(); renderScenesList();
  statusEl.textContent = `Scene \u201C${sc.name}\u201D deleted`;
}

function sceneAskAndSave(){
  const nm = prompt("Name this scene:", "");
  if(nm !== null) sceneSaveCurrent(nm);
}

// Entries for the background right-click menu (a submenu) and the command palette.
function sceneMenuEntries(){
  const items = state.scenes.map(sc=>({ label: sceneEsc(sc.name), icon:"wallpaper", hint: sceneMatches(sc) ? "\u2713" : "", action: ()=> sceneApply(sc.id) }));
  if(items.length) items.push("sep");
  items.push({ label:"Save current look as a scene\u2026", icon:"export", action: sceneAskAndSave });
  return items;
}

function renderScenesList(){
  const box = document.getElementById("sceneList"); if(!box) return;
  box.textContent = "";
  if(!state.scenes.length){
    const d = document.createElement("div"); d.className = "row-sub"; d.textContent = "No scenes yet. Set things up the way you like, then save the look below.";
    box.appendChild(d); return;
  }
  state.scenes.forEach(sc=>{
    const th = sceneThemeOf(sc), on = sceneMatches(sc), pal = themePalette(th, sc.colorMode === "light" || sc.colorMode === "dark" ? sc.colorMode : th.native);
    const wrap = document.createElement("div"); wrap.className = "scene-chip" + (on ? " active" : ""); wrap.dataset.id = sc.id;
    const go = document.createElement("button"); go.type = "button"; go.className = "scene-go"; go.setAttribute("aria-pressed", String(on));
    const sw = document.createElement("span"); sw.className = "scene-sw"; sw.style.background = `linear-gradient(135deg, ${pal.bg0}, ${pal.sw2})`; sw.style.borderColor = pal.accent;
    const nm = document.createElement("span"); nm.className = "scene-name"; nm.textContent = sc.name;
    go.append(sw, nm); go.addEventListener("click", ()=> sceneApply(sc.id));
    const x = document.createElement("button"); x.type = "button"; x.className = "scene-x"; x.textContent = "\u00d7";
    x.title = `Delete scene ${sc.name}`; x.setAttribute("aria-label", `Delete scene ${sc.name}`);
    x.addEventListener("click", ()=> sceneDelete(sc.id));
    wrap.append(go, x); box.appendChild(wrap);
  });
}

/* Runs once at startup (see main.js). */
function initUiScenes(){
  const input = document.getElementById("sceneName"), btn = document.getElementById("sceneSaveBtn");
  if(!input || !btn) return;
  const doSave = ()=>{ if(sceneSaveCurrent(input.value)) input.value = ""; };
  btn.addEventListener("click", doSave);
  input.addEventListener("keydown", (e)=>{ if(e.key === "Enter"){ e.preventDefault(); doSave(); } });
  // Keep the "current scene" mark honest when a theme, font or size is changed in Settings.
  const pop = document.getElementById("settingsPop");
  const later = (e)=>{ if(e.target.closest && e.target.closest(".scene-save, #sceneList")) return; setTimeout(renderScenesList, 0); };
  pop.addEventListener("click", later); pop.addEventListener("input", later); pop.addEventListener("change", later);
  document.getElementById("settingsBtn").addEventListener("click", ()=> setTimeout(renderScenesList, 0));
  renderScenesList();
}
