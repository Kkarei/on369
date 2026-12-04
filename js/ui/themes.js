"use strict";

/* ============ THEMES ============
   A theme is a whole look, like a phone theme: colours, corner roundness, a default font and the style of the app
   icons (their shape, background and line style). Every theme has a LIGHT and a DARK version, and Settings > Look >
   Dark mode picks which one you see (Light, Dark, or Auto = follow your device).

   - The first five themes were here before, so their own mode keeps using the colours in css/01-base-and-themes.css
     (the page looks exactly as it did). Their other mode, and every newer theme, is made from the small palettes below.
   - The icon style is the `icons` field: tint (the original), glass, solid, gradient, outline, ink, neon or emoji. It is put
     on the page as data-icons and drawn by css/10-theme-styles.css.
   - Nothing here fetches anything. A theme's font is only loaded when the theme is picked (see fonts.js).
   Palette fields: bg0/bg1 backgrounds, accent, warm (second colour), danger, text, sw2 (the end colour of the preview). */
const THEMES = [
  { id:"verdant",  name:"Verdant",  native:"dark",  css:true, icons:"tint",     radius:14, font:null,        hint:"Calm green. The original look.",
    dark:{ bg0:"#0f1a14", bg1:"#16241c", accent:"#6cc499", warm:"#d4b06a", danger:"#e08a7a", text:"#e4ede7", sw2:"#1c3226" },
    light:{ bg0:"#eef6f1", bg1:"#e0eee6", accent:"#2e9468", warm:"#c98a2c", danger:"#d64a63", text:"#16231c", sw2:"#cfe6d8" } },
  { id:"noctis",   name:"Noctis",   native:"dark",  css:true, icons:"tint",     radius:14, font:null,        hint:"Cool midnight blue.",
    dark:{ bg0:"#0c0e13", bg1:"#12151c", accent:"#7c9fff", warm:"#f2a65a", danger:"#ea6b83", text:"#e9ebf1", sw2:"#1b2033" },
    light:{ bg0:"#eef1f8", bg1:"#e2e7f3", accent:"#4863d8", warm:"#d98a3d", danger:"#d64a63", text:"#1b1f2e", sw2:"#cdd7f0" } },
  { id:"daylight", name:"Daylight", native:"light", css:true, icons:"tint",     radius:14, font:null,        hint:"Clean and bright.",
    dark:{ bg0:"#14171f", bg1:"#1b1f2a", accent:"#7c9fff", warm:"#e0a35a", danger:"#ea6b83", text:"#e9ebf1", sw2:"#243049" },
    light:{ bg0:"#eef0f4", bg1:"#e4e7ee", accent:"#4f6fe0", warm:"#d98a3d", danger:"#d64a63", text:"#1b1e27", sw2:"#cfd6e8" } },
  { id:"dune",     name:"Dune",     native:"dark",  css:true, icons:"tint",     radius:14, font:null,        hint:"Warm desert dusk.",
    dark:{ bg0:"#201a14", bg1:"#2a2219", accent:"#d4a054", warm:"#e0884a", danger:"#e0705a", text:"#efe6d8", sw2:"#3a2c1c" },
    light:{ bg0:"#f6efe4", bg1:"#ece2d2", accent:"#b97a24", warm:"#c9622f", danger:"#b3382c", text:"#2a2116", sw2:"#e8d5b4" } },
  { id:"graphite", name:"Graphite", native:"dark",  css:true, icons:"tint",     radius:14, font:null,        hint:"Quiet slate grey.",
    dark:{ bg0:"#1b1e23", bg1:"#23272e", accent:"#8fa0b8", warm:"#d4a86a", danger:"#e0788a", text:"#e6e9ee", sw2:"#2c3038" },
    light:{ bg0:"#eceef1", bg1:"#dfe2e7", accent:"#4f647f", warm:"#b07a2e", danger:"#c8445a", text:"#1d2128", sw2:"#cfd5df" } },

  { id:"aurora",   name:"Aurora",   native:"dark",  icons:"glass",    radius:20, font:null,        hint:"Frosted glass, round icons, violet and teal.",
    dark:{ bg0:"#0b0f1f", bg1:"#121833", accent:"#8b7bff", warm:"#4fd1c5", danger:"#ff6b9a", text:"#ecebff", sw2:"#2b2160" },
    light:{ bg0:"#f1efff", bg1:"#e6e2ff", accent:"#5a45e0", warm:"#0f9d92", danger:"#d6336c", text:"#1d1a3a", sw2:"#d4ccff" } },
  { id:"sakura",   name:"Sakura",   native:"light", icons:"emoji",    radius:22, font:"quicksand", hint:"Soft pink, round and playful, with emoji icons.",
    dark:{ bg0:"#1f1218", bg1:"#2a1822", accent:"#ff7aa8", warm:"#ffb86b", danger:"#ff6b6b", text:"#ffe8f0", sw2:"#4a2236" },
    light:{ bg0:"#fff3f6", bg1:"#ffe6ee", accent:"#c92d68", warm:"#e8820c", danger:"#d9363e", text:"#4a2535", sw2:"#ffd0df" } },
  { id:"terminal", name:"Terminal", native:"dark",  icons:"outline",  radius:4,  font:"jetbrains", hint:"Green on black, square outline icons.",
    dark:{ bg0:"#050805", bg1:"#0b120b", accent:"#3be37f", warm:"#ffd166", danger:"#ff5c5c", text:"#c8f7d6", sw2:"#0f2a14" },
    light:{ bg0:"#f1f6ef", bg1:"#e3ecdf", accent:"#14803c", warm:"#9a6a00", danger:"#c62828", text:"#0e2a16", sw2:"#cfe3c9" } },
  { id:"paper",    name:"Paper",    native:"light", icons:"ink",      radius:8,  font:"lora",      hint:"Warm paper and ink. By night it is a chalkboard.",
    dark:{ bg0:"#1c211d", bg1:"#252c27", accent:"#e8d9a8", warm:"#e9b872", danger:"#f08a7a", text:"#efe9d6", sw2:"#31403a" },
    light:{ bg0:"#f7f1e6", bg1:"#efe6d4", accent:"#8a4b2a", warm:"#a8680f", danger:"#b3382c", text:"#2b2418", sw2:"#e6d8bb" } },
  { id:"neon",     name:"Neon",     native:"dark",  icons:"neon",     radius:16, font:"space",     hint:"Glowing pink and cyan on deep purple.",
    dark:{ bg0:"#0a0414", bg1:"#12081f", accent:"#ff2ec4", warm:"#00e5ff", danger:"#ff4d6d", text:"#f6e9ff", sw2:"#2a0a4a" },
    light:{ bg0:"#f8f0ff", bg1:"#efe2ff", accent:"#c40d92", warm:"#007fb0", danger:"#c9304f", text:"#26103a", sw2:"#e3c8ff" } },
  { id:"ocean",    name:"Ocean",    native:"dark",  icons:"solid",    radius:16, font:null,        hint:"Deep blue with solid colour icons.",
    dark:{ bg0:"#06121d", bg1:"#0b1c2c", accent:"#2fa4ff", warm:"#ffb454", danger:"#ff6b6b", text:"#e6f1fb", sw2:"#0f3a5c" },
    light:{ bg0:"#eaf4fc", bg1:"#dcecf9", accent:"#0b6fd1", warm:"#c77a00", danger:"#d03a3a", text:"#0d2438", sw2:"#c4def5" } },
  { id:"sunset",   name:"Sunset",   native:"dark",  icons:"gradient", radius:24, font:"poppins",   hint:"Warm gradient circles in orange and pink.",
    dark:{ bg0:"#1b0f14", bg1:"#26141b", accent:"#ff7a59", warm:"#ffc15e", danger:"#ff4d7d", text:"#fff0e8", sw2:"#4a1f2c" },
    light:{ bg0:"#fff1e8", bg1:"#ffe3d2", accent:"#cf4420", warm:"#c07800", danger:"#d02a5a", text:"#3b1d12", sw2:"#ffd0b5" } }
];

const THEME_VAR_NAMES = ["--bg-0", "--bg-1", "--bg-glow", "--glow-1", "--glow-2", "--surface", "--surface-hover", "--surface-selected", "--border", "--border-strong",
  "--text-primary", "--text-secondary", "--text-tertiary", "--accent", "--accent-strong", "--warm", "--danger", "--dot", "--shadow", "--shadow-soft", "--scrollbar",
  "--swatch-a", "--swatch-b", "--radius", "--ink-b", "--on-accent"];
const DEFAULT_THEME_ID = "verdant";

/* ---------- colour helpers ---------- */
const hexRGB = (h)=> { const n = parseInt(String(h).replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbHex = (r, g, b)=> "#" + [r, g, b].map(v=> Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mixHex = (a, b, t)=> { const x = hexRGB(a), y = hexRGB(b); return rgbHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
// How bright a colour looks (0 black ... 1 white), used to pick readable text for buttons filled with the accent colour.
const lumaOf = (hex)=> { const c = hexRGB(hex).map(v=> { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrastOf = (a, b)=> { const x = lumaOf(a), y = lumaOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const inkOn = (bg)=> contrastOf("#ffffff", bg) >= contrastOf("#10130f", bg) ? "#ffffff" : "#10130f";
const rgbaOf = (hex, a)=> { const c = hexRGB(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

function themeById(id){ return THEMES.find(t=> t.id === id) || THEMES.find(t=> t.id === DEFAULT_THEME_ID); }
function systemPrefersDark(){ try{ return !(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches); }catch(_){ return true; } }
const COLOR_MODES = ["light", "auto", "dark"];
// light or dark, right now: your choice if you made one, otherwise the theme's own.
function effectiveMode(){
  const m = state.colorMode;
  if(m === "light" || m === "dark") return m;
  if(m === "auto") return systemPrefersDark() ? "dark" : "light";
  return themeById(state.theme).native;
}
const themePalette = (theme, mode)=> theme[mode === "light" ? "light" : "dark"];

// All the page's colour variables for one palette. Text and border colours are made from the palette's own text colour.
function paletteVars(p, mode){
  const dark = mode !== "light", t = p.text;
  const v = {
    "--bg-0": p.bg0, "--bg-1": p.bg1,
    "--bg-glow": rgbaOf(p.accent, dark ? 0.09 : 0.08), "--glow-1": rgbaOf(p.accent, dark ? 0.15 : 0.14), "--glow-2": rgbaOf(p.warm, dark ? 0.09 : 0.08),
    "--text-primary": t, "--text-secondary": mixHex(t, p.bg0, 0.4), "--text-tertiary": mixHex(t, p.bg0, 0.65),
    "--accent": p.accent, "--accent-strong": dark ? mixHex(p.accent, "#ffffff", 0.28) : mixHex(p.accent, "#000000", 0.2),
    "--warm": p.warm, "--danger": p.danger, "--swatch-a": p.bg0, "--swatch-b": p.accent, "--scrollbar": rgbaOf(t, 0.15), "--on-accent": inkOn(p.accent)
  };
  if(dark){
    Object.assign(v, { "--surface": rgbaOf(t, 0.055), "--surface-hover": rgbaOf(t, 0.10), "--surface-selected": rgbaOf(p.accent, 0.18), "--border": rgbaOf(t, 0.09), "--border-strong": rgbaOf(t, 0.17),
      "--dot": rgbaOf(t, 0.055), "--shadow": "0 8px 24px rgba(0,0,0,0.35)", "--shadow-soft": "0 2px 8px rgba(0,0,0,0.25)" });
  }else{
    Object.assign(v, { "--surface": "rgba(255,255,255,0.65)", "--surface-hover": "rgba(255,255,255,0.9)", "--surface-selected": rgbaOf(p.accent, 0.16), "--border": rgbaOf(t, 0.08), "--border-strong": rgbaOf(t, 0.16),
      "--dot": rgbaOf(t, 0.07), "--shadow": `0 8px 24px ${rgbaOf(t, 0.12)}`, "--shadow-soft": `0 2px 8px ${rgbaOf(t, 0.08)}` });
  }
  return v;
}

// Puts the chosen theme and light/dark mode on the page. Called by applyAppearance().
function applyThemeLook(){
  const t = themeById(state.theme), mode = effectiveMode(), root = document.documentElement;
  root.setAttribute("data-mode", mode);
  root.setAttribute("data-icons", t.icons || "tint");
  THEME_VAR_NAMES.forEach(n=> root.style.removeProperty(n));
  if(!(t.css && mode === t.native)){                            // the original themes keep their own CSS in their own mode
    const v = paletteVars(themePalette(t, mode), mode);
    Object.keys(v).forEach(n=> root.style.setProperty(n, v[n]));
  }
  if(t.radius && t.radius !== 14) root.style.setProperty("--radius", t.radius + "px");
  root.style.setProperty("--ink-b", mode === "dark" ? "2.1" : "0.38");
  renderThemeCards();                                           // the previews follow the mode
  updateModeControl();
}
// The theme's own font, used while you haven't picked a font yourself.
function themeFontId(){ return themeById(state.theme).font || null; }

function setThemeId(id){ state.theme = themeById(id).id; applyAppearance(); render(); save(); }
function setColorMode(m){ state.colorMode = (m === "light" || m === "dark" || m === "auto") ? m : null; applyAppearance(); render(); save(); }
function toggleDarkMode(){ setColorMode(effectiveMode() === "dark" ? "light" : "dark"); }

/* ---------- Settings > Look ---------- */
function updateModeControl(){
  const mode = effectiveMode(), chosen = state.colorMode === "auto" ? "auto" : mode;
  document.querySelectorAll("#modeSeg button").forEach(b=>{ const on = b.dataset.mode === chosen; b.classList.toggle("active", on); b.setAttribute("aria-checked", String(on)); });
  const note = document.getElementById("modeNote");
  if(note) note.textContent = state.colorMode === "auto" ? `Following your device: ${mode} right now.` : "Every theme has a light and a dark look.";
}

function renderThemeCards(){
  const grid = document.getElementById("themeGrid"); if(!grid) return;
  const mode = effectiveMode();
  grid.textContent = "";
  THEMES.forEach(t=>{
    const p = themePalette(t, mode), emoji = t.icons === "emoji";
    const card = document.createElement("div"); card.className = "theme-card" + (t.id === state.theme ? " active" : ""); card.dataset.theme = t.id;
    card.setAttribute("role", "button"); card.tabIndex = 0; card.title = t.hint || t.name;
    const sw = document.createElement("div"); sw.className = "theme-swatch"; sw.dataset.icons = t.icons; sw.style.background = `linear-gradient(135deg, ${p.bg0}, ${p.sw2})`;
    const tile = (inner, c)=> { const d = document.createElement("span"); d.className = "icon-glyph"; d.style.cssText = `--icon-size:21px;--ic:${c};background:${c}22;border-color:${c}55`; d.innerHTML = inner; return d; };
    sw.append(tile(emoji ? '<span class="emoji-glyph">\u{1F4C1}</span>' : folderSVG(p.accent), p.accent), tile(emoji ? '<span class="emoji-glyph">\u{1F517}</span>' : linkSVG(p.warm), p.warm));
    const name = document.createElement("span"); name.className = "theme-name"; name.textContent = t.name;
    card.append(sw, name);
    const pick = ()=> setThemeId(t.id);
    card.addEventListener("click", pick);
    card.addEventListener("keydown", (e)=>{ if(e.key === "Enter" || e.key === " "){ e.preventDefault(); pick(); } });
    grid.appendChild(card);
  });
}

/* Runs once at startup (see main.js). */
function initUiThemes(){
  document.querySelectorAll("#modeSeg button").forEach(b=> b.addEventListener("click", ()=> setColorMode(b.dataset.mode)));
  try{
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = ()=>{ if(state.colorMode === "auto"){ applyAppearance(); render(); } };
    if(mq.addEventListener) mq.addEventListener("change", onChange);
  }catch(_){}
  updateModeControl();
}
