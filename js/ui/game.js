"use strict";

/* ============ GAMES: the shared frame and the Games screen ============
   Small, calm games for waiting (offline) or for fun (Settings > More > Games).
   This file is the frame every game sits in: the full-screen window, the top bar (back, round, best score,
   sound, close), the "back online" banner, saved scores, sound and the Games screen with the flipping logo.
   A game is its own file (game-369.js, game-pairs.js) and plugs in with gameRegister({ id, name, blurb, start }).
   start(body, signal) fills `body` and returns { stop(), pause?(), resume?() }; listeners should use `signal`.
   Plain JavaScript, no libraries, nothing is downloaded. Scores and the sound choice are kept in localStorage
   (on369_game_v1). Sound is OFF until the person turns it on.
   Public: gameOpen(id?), gameClose(), initUiGame() (called from main.js). */

const GAME_KEY = "on369_game_v1";
const GAME_LETTERS = ["O", "N", "3", "6", "9"];
const GAME_O_D = "M127.33,30.7h-62.7c-21.27,0-38.51,16.66-38.51,37.21v73.21c0,20.55,17.24,37.21,38.51,37.21h62.7c21.27,0,38.51-16.66,38.51-37.21v-73.21C165.84,47.36,148.6,30.7,127.33,30.7ZM137.2,137.3c0,5.95-4.99,10.76-11.15,10.76h-60.15c-6.15,0-11.14-4.81-11.14-10.76v-65.58c0-5.94,4.99-10.75,11.14-10.75h60.15c6.16,0,11.15,4.81,11.15,10.75V137.3Z";
const GAME_W = { O:"M187.53,57.32h-82.01c-27.83,0-50.38,26.42-50.38,59.01v116.12c0,32.59,22.55,59.02,50.38,59.02h82.01c27.83,0,50.38-26.43,50.38-59.02v-116.12C237.91,83.74,215.36,57.32,187.53,57.32ZM200.44,226.4c0,9.42-6.52,17.07-14.57,17.07h-78.69c-8.05,0-14.57-7.65-14.57-17.07v-104.01c0-9.43,6.52-17.06,14.57-17.06h78.69c8.05,0,14.57,7.63,14.57,17.06V226.4Z", N:"M376.49,201.14v85.9h-25.6v-77.93c0-9.43-6.53-17.07-14.58-17.07h-44.54c-8.04,0-14.56,7.64-14.56,17.07v77.93h-25.61v-85.9c0-23.14,16.01-41.89,35.77-41.89h53.35C360.47,159.25,376.49,178,376.49,201.14Z", "3":"M508.79,113.46c-2.01,5.95-6.03,11.31-8.46,17.26q-3.43,7.38-6.24,15.05c-11.6,32.69-15.97,70.64-.96,102.64,1.56,3.19,3.44,6.45,5.43,9.39,2.65,3.54,4.92,6.74,1.68,10.84-2.61,3.74-5.79,7.37-9.1,10.52-21.39,20.74-55.44,22.6-82.75,12.9-3.78-1.32-7.65-2.92-11.43-4.72-2.32-1.16-5.31-2.31-5.09-5.12-.03-6.07-.02-25.5,0-31.75-.01-.86.15-2.02,1.2-1.63,3.19,1.45,8.91,5.46,12.87,7.02,7.62,3.53,15.34,6.02,23.34,7.47,12.91,2.31,26.64,1.75,37.11-6.65,11.8-9.2,14.8-26.48,11.15-40.46-2.72-10.87-10.87-20.35-21.75-23.59-4.09-1.23-8.21-2.16-12.45-2.89-3.13-.62-7.71-.89-10.24-1.49-1.45-.31-2.15-1.51-2.13-2.97.16-6.15-.41-19.62.23-26.66.62-2.23,5.59-1.45,7.9-1.8,10.83-.88,21.48-3.69,29.14-11.56,11.68-12,11.84-33.04,1.37-45.85-10.15-12.51-27.24-15.76-42.65-13.02-5.74.93-12.63,3.06-18.7,5.65-3.05,1.23-7.29,3.55-9.02,3.91-.92.24-1.49-.26-1.57-1.26-.18-6.3,0-20.63-.05-26.79-.29-3.14,2.36-4.47,5.11-5.6,32.92-14.96,83.07-9.83,100.4,25.3,1.71,3.5,3.03,7.13,4.03,10.92,1.09,4.89,2.54,9.86,1.67,14.77L508.79,113.46Z", "6":"M516.15,199.22l.03-.17c.97-4.1,2.21-9.09,3.75-12.78,1.01-2.19,3.08-3.39,5.72-4.11,7.41-1.69,15.69-3.57,22.94-3.6,10.23-.02,20.49,2.63,28.54,8.59,7.24,5.52,13.42,12.35,15.63,20.47,4.85,16.45-4.2,35.11-22.08,41.39-11.54,4.31-27.32,1.88-37.75-4.97C517.19,233.73,512.49,214.57,516.15,199.22Z", "9":"M687.97,124.57c-6.96-41.92-35.01-74.37-80.39-69.59-6.21.71-12.16,2.25-18.03,4.75-1.69.75-3.54,1.49-4.64,2.99-2.02,2.8,1.13,7.03-1.6,9.8-8.82,7.24-18.78,14.07-26.95,22.3-14.2,13.49-26.18,29.8-34.16,47.64-12.98,28.42,5.65-.12,42.19,7,21.79,5.56,39.45,19.83,47.78,41.22,1.47,4.62,5.09,3.47,8.85,2.56,4.86-1.52,8.95-4.84,12.31-8.48,2.03-2.09,3.93-5.74,6-5.86,4.6.29,7.35,6.5,6.56,10.53-3.45,12.94-9.69,24.69-17.89,36.76-4.23,6.29-9.16,12.1-13.85,17.95-2.06,2.72-3.71,5.62-5.31,8.6-3.86,7.17-8.88,13.55-14.96,19.21-1.72,1.61-3.57,3.15-5.42,4.57-2.04,1.63-4.79,3.38-3.56,6.14,2.03,4.02,5.76,7.62,8.48,11.27,1.34,1.56,2.74,3.23,4.72,3.62,1.4.23,2.86-.45,4.54-1.52,21.98-14.9,40.36-34.29,55.59-58.18,22.23-35.09,34.77-74.29,29.76-113.09L687.97,124.57ZM655.17,133.88c-.14,4.61-.37,10.23-1.1,14.51-.52,2.56-2.2,4.3-4.49,5.63-6.48,3.4-13.71,7.19-20.35,8.77-9.36,2.21-19.25,1.57-27.7-3.1-7.63-4.37-14.54-10.37-18.05-18.62-7.44-16.59-2.57-38.54,12.65-49.09,9.78-7.1,24.69-7.87,35.48-2.75,16.29,7.67,24.1,27.22,23.56,44.47v.18Z" };
const GAME_BB = {"3": [391.9, 54.4, 117.2, 243.3], "6": [515, 178.6, 79.1, 72.6], "9": [518.1, 54.5, 171, 243.1], "O": [55.1, 57.3, 182.8, 234.1], "N": [251.6, 159.3, 124.9, 127.8]};          // the box around each letter, so one letter can be drawn alone
const GAME_NOTES = [392, 440, 523, 587, 784];

const GAMES = [];                // filled by gameRegister
let gameSaved = null;            // { sound, seen:{}, best:{}, last }
let gameRun = null;              // the open window, or null
let gameClockOffset = 0;         // tests move the clock with this; always 0 for people
let gameAudio = null;
let gameOfflineCard = null;

function gameRegister(def){ GAMES.push(def); }
function gameNow(){ return performance.now() + gameClockOffset; }

/* ---- saved bits ---- */

function gameLoad(){
  if(gameSaved) return gameSaved;
  let s = {};
  try{ s = JSON.parse(localStorage.getItem(GAME_KEY)) || {}; }catch(e){ s = {}; }
  const clean = (o)=>{ const r = {}; if(o && typeof o === "object") Object.keys(o).slice(0, 40).forEach(k=>{ if(/^[a-z0-9]{1,12}$/i.test(k) && Number.isInteger(o[k]) && o[k] >= 0 && o[k] <= 99999) r[k] = o[k]; }); return r; };
  const seen = {}; if(s.seen && typeof s.seen === "object") Object.keys(s.seen).slice(0, 20).forEach(k=>{ if(/^[a-z0-9]{1,12}$/i.test(k) && s.seen[k] === true) seen[k] = true; });
  gameSaved = { sound: s.sound === true, seen, best: clean(s.best), last: typeof s.last === "string" && /^[a-z0-9]{1,12}$/i.test(s.last) ? s.last : "" };
  return gameSaved;
}
function gameStore(){ try{ localStorage.setItem(GAME_KEY, JSON.stringify(gameLoad())); }catch(e){ /* blocked: kept in memory */ } }
function gameBest(id){ return gameLoad().best[id] || 0; }
function gameBestSet(id, v){ const s = gameLoad(); if(v > (s.best[id] || 0)){ s.best[id] = Math.min(99999, v); gameStore(); } }
// For times, lower is better (0 means no time yet).
function gameBestLowSet(id, v){ const s = gameLoad(); if(v >= 1 && (!s.best[id] || v < s.best[id])){ s.best[id] = Math.min(99999, v); gameStore(); } }
function gameSeen(id){ return gameLoad().seen[id] === true; }
function gameMarkSeen(id){ const s = gameLoad(); if(!s.seen[id]){ s.seen[id] = true; gameStore(); } }

/* ---- sound (off by default; made on the spot, nothing to download) ---- */

function gameBeep(freq, ms, type, gain){
  if(!gameLoad().sound) return;
  try{
    gameAudio = gameAudio || new (window.AudioContext || window.webkitAudioContext)();
    if(gameAudio.state === "suspended") gameAudio.resume();
    const o = gameAudio.createOscillator(), g = gameAudio.createGain(), t = gameAudio.currentTime;
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g); g.connect(gameAudio.destination); o.start(t); o.stop(t + ms / 1000 + 0.05);
  }catch(e){ /* no audio here: fine */ }
}

/* ---- logo pictures (built from the real ON369 shapes) ---- */

function gameSvgLetter(k){
  const b = GAME_BB[k], p = 6;
  return '<svg class="g-sym" viewBox="' + (b[0] - p) + ' ' + (b[1] - p) + ' ' + (b[2] + p * 2) + ' ' + (b[3] + p * 2) + '" aria-hidden="true" focusable="false"><path d="' + GAME_W[k] + '"/></svg>';
}
function gameSvgTile(kind){      // "on" = green, "off" = dark with a dim O, "dark" = dark with a white O
  const fill = kind === "on" ? 'url(#gGrad)' : '#231f20', o = kind === "off" ? '#5a5a5e' : '#fff';
  return '<svg class="g-sym g-tile" viewBox="0 0 191.96 209.03" aria-hidden="true" focusable="false"><rect width="191.96" height="209.03" rx="48.21" fill="' + fill + '"/><path d="' + GAME_O_D + '" fill="' + o + '"/></svg>';
}
function gameSvgWord(lit){
  return '<svg class="game-word" viewBox="0 0 725.52 346.3" aria-hidden="true" focusable="false">' +
    GAME_LETTERS.map((k, i)=> '<path class="g-l' + (i < lit ? ' on' : '') + '" data-l="' + k + '" d="' + GAME_W[k] + '"/>').join("") + '</svg>';
}
function gameSetWord(root, lit){
  root.querySelectorAll(".g-l").forEach(p=> p.classList.toggle("on", GAME_LETTERS.indexOf(p.dataset.l) < lit));
}

/* ---- the window (built once) ---- */

function gameBuild(){
  const el = document.createElement("div");
  el.id = "gameOverlay"; el.className = "game game-r1"; el.hidden = true; el.tabIndex = -1;
  el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Games");
  el.innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><linearGradient id="gGrad" x1="0" y1="104.5" x2="192" y2="104.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#12142e"/><stop offset="1" stop-color="#0a7156"/></linearGradient></defs></svg>' +
    '<div class="game-bar">' +
      '<button type="button" class="game-btn" id="gameMenuBtn" aria-label="Back to Games" hidden>\u2039<span class="lbl"> Games</span></button>' +
      '<span class="game-round" id="gameTitle">Games</span><span class="game-best" id="gameBestEl"></span>' +
      '<button type="button" class="game-btn game-icon" id="gameHelpBtn" data-tip="How to play" aria-label="How to play" aria-haspopup="dialog" hidden><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.4a2.8 2.8 0 1 1 4 2.5c-.9.5-1.3 1.1-1.3 2"/><circle cx="12" cy="17.2" r=".7" fill="currentColor"/></svg></button>' +
      '<button type="button" class="game-btn" id="gameSound" aria-label="Sound" aria-pressed="false"></button>' +
      '<button type="button" class="game-btn game-close" id="gameClose" aria-label="Close the games">\u00D7</button>' +
    '</div>' +
    '<div class="game-online" id="gameOnline" hidden><span>You are back online.</span> <button type="button" class="game-btn" id="gameBack">Back to your webtop</button></div>' +
    '<div class="game-logo" id="gameLogo" hidden>' + gameSvgWord(5) + '</div>' +
    '<div class="game-body" id="gameBody"></div>' +
    '<div class="game-help" id="gameHelp" hidden></div>' +
    '<div class="game-live" id="gameLive" aria-live="polite"></div>';
  document.body.appendChild(el);

  el.addEventListener("keydown", (e)=>{
    if(e.key === "Escape"){
      e.preventDefault(); e.stopPropagation();
      if(gameRun && gameRun.helpOpen) gameHideHelp();
      else if(gameRun && gameRun.cur && gameRun.cur.id !== "menu") gameMenu();
      else gameClose();
    }
  });
  document.getElementById("gameClose").addEventListener("click", gameClose);
  document.getElementById("gameBack").addEventListener("click", gameClose);
  document.getElementById("gameMenuBtn").addEventListener("click", gameMenu);
  document.getElementById("gameHelpBtn").addEventListener("click", gameShowHelp);
  document.getElementById("gameSound").addEventListener("click", ()=>{
    const s = gameLoad(); s.sound = !s.sound; gameStore(); gameShowSound();
    if(s.sound) gameBeep(523, 160, "sine", 0.1);
  });
  return el;
}

function gameShowSound(){
  const b = document.getElementById("gameSound"), on = gameLoad().sound;
  b.textContent = "";
  const lbl = document.createElement("span"); lbl.className = "lbl"; lbl.textContent = "Sound ";
  b.append(lbl, on ? "on" : "off");
  b.setAttribute("aria-pressed", on ? "true" : "false");
}

function gameTitle(text){ document.getElementById("gameTitle").textContent = text; }
function gameBestText(text){ document.getElementById("gameBestEl").textContent = text; }
function gameSay(text){ document.getElementById("gameLive").textContent = text; }
function gameLater(fn, ms){
  const run = gameRun; if(!run) return 0;
  const t = setTimeout(()=>{ if(gameRun === run) fn(); }, ms); run.timers.push(t); return t;
}
function gameLevelClass(n){                 // 1 calm ... 4 intense: changes the glow and the background
  const el = gameRun.el;
  ["game-r1", "game-r2", "game-r3", "game-r4"].forEach(c=> el.classList.remove(c));
  el.classList.add("game-r" + Math.max(1, Math.min(4, n)));
}

function gameSetLogo(lit){ gameSetWord(document.getElementById("gameLogo"), lit); }   // the logo at the top; in 369 it is the progress

/* ---- How to play: a panel over the game; the game waits while it is open ---- */

// A panel over the game with a title, short lines and one button (How to play, or a warning to read first).
function gamePanel(title, lines, label, onClose){
  const run = gameRun;
  if(!run) return;
  const panel = document.getElementById("gameHelp");
  panel.textContent = "";
  const card = document.createElement("div"); card.className = "game-help-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", title);
  const t = document.createElement("h2"); t.textContent = title;
  const list = document.createElement("ul");
  lines.forEach(line=>{ const li = document.createElement("li"); li.textContent = line; list.appendChild(li); });
  const ok = document.createElement("button"); ok.type = "button"; ok.className = "game-btn game-help-ok"; ok.id = "gameHelpOk"; ok.textContent = label;
  ok.addEventListener("click", gameHideHelp);
  card.append(t, list, ok); panel.appendChild(card);
  panel.hidden = false; run.helpOpen = true; run.panelClose = onClose || null;
  ok.focus({ preventScroll:true });
}

function gameShowHelp(){
  const run = gameRun;
  if(!run || !run.cur || run.cur.id === "menu" || run.helpOpen) return;
  const def = GAMES.find(g=> g.id === run.cur.id);
  if(!def) return;
  const h = run.cur.handle;
  if(h && h.pause) h.pause();
  const info = def.howTo();
  gamePanel(info.title, info.lines, "Got it", ()=>{
    if(h && h.resume) h.resume();
    const b = document.getElementById("gameHelpBtn");
    if(b && !b.hidden) b.focus({ preventScroll:true }); else run.el.focus({ preventScroll:true });
  });
}

// A warning the player must read: the game waits until the button is pressed.
function gameNotice(title, lines, label, onClose){ gamePanel(title, lines, label || "Play", onClose); }

function gameHideHelp(){
  const run = gameRun;
  if(!run || !run.helpOpen) return;
  run.helpOpen = false;
  document.getElementById("gameHelp").hidden = true;
  const cb = run.panelClose; run.panelClose = null;
  if(cb) cb();
}

/* ---- opening, closing, the Games screen ---- */

function gameOpen(id){
  if(gameRun){ if(id) gameStart(id); return; }
  if(typeof tourActive !== "undefined" && tourActive) tourEnd(null);
  const fromSettings = document.getElementById("settingsPop").classList.contains("open");
  document.getElementById("settingsPop").classList.remove("open");
  gameHideOfflineCard();
  const el = document.getElementById("gameOverlay") || gameBuild();
  gameRun = { el, cur:null, timers:[], returnFocus: fromSettings ? document.getElementById("settingsBtn") : document.activeElement };
  document.getElementById("gameOnline").hidden = true;
  el.hidden = false;
  gameShowSound();
  if(id && GAMES.some(g=> g.id === id)) gameStart(id); else gameMenu();
}

function gameClose(){
  const run = gameRun;
  if(!run) return;
  gameStopCurrent();
  run.timers.forEach(clearTimeout);
  run.el.hidden = true;
  document.getElementById("gameBody").textContent = "";
  gameRun = null;
  if(run.returnFocus && run.returnFocus.isConnected){ try{ run.returnFocus.focus(); }catch(e){} }
}

function gameStopCurrent(){
  const run = gameRun;
  if(!run) return;
  if(run.cur){ try{ run.cur.handle && run.cur.handle.stop && run.cur.handle.stop(); }catch(e){} if(run.cur.ac) run.cur.ac.abort(); }
  run.cur = null;
  run.timers.forEach(clearTimeout); run.timers = [];
  run.el.classList.remove("game-win", "game-miss");
  run.helpOpen = false; run.panelClose = null;
  document.getElementById("gameHelp").hidden = true;
}

function gameMenu(){
  if(!gameRun) return;
  gameStopCurrent();
  gameLevelClass(1);
  const body = document.getElementById("gameBody");
  body.textContent = "";
  document.getElementById("gameMenuBtn").hidden = true;
  document.getElementById("gameHelpBtn").hidden = true;
  document.getElementById("gameLogo").hidden = true;
  gameTitle("Games"); gameBestText(""); gameSay("Games. Choose one.");
  const last = gameLoad().last;
  const cards = GAMES.map(g=> '<button type="button" class="gm-card' + (g.id === last ? ' last' : '') + '" data-id="' + g.id + '"><span class="gm-name">' + g.name + '</span><span class="gm-blurb">' + g.blurb + '</span><span class="gm-best">' + g.bestLabel(gameBest(g.id)) + '</span></button>').join("");
  body.innerHTML =
    '<div class="gm"><button type="button" class="gm-coin" id="gameCoin" aria-label="Flip the logo"><span class="gm-coin-in"><span class="gm-face">' + gameSvgTile("off") + '</span><span class="gm-face gm-back">' + gameSvgTile("on") + '</span></span></button>' +
    '<h2 class="gm-title">Games</h2><div class="gm-list">' + cards + '</div></div>';
  const coin = document.getElementById("gameCoin"), ac = new AbortController();
  gameRun.cur = { id:"menu", ac, handle:null };
  coin.addEventListener("click", ()=>{ coin.classList.toggle("up"); gameBeep(coin.classList.contains("up") ? 523 : 392, 180, "sine", 0.1); }, { signal:ac.signal });
  body.querySelectorAll(".gm-card").forEach(b=> b.addEventListener("click", ()=> gameStart(b.dataset.id), { signal:ac.signal }));
  const first = body.querySelector(".gm-card.last") || body.querySelector(".gm-card");
  if(first) first.focus({ preventScroll:true });
}

function gameStart(id){
  const def = GAMES.find(g=> g.id === id);
  if(!gameRun || !def) return;
  gameStopCurrent();
  gameLevelClass(1);
  const body = document.getElementById("gameBody");
  body.textContent = "";
  document.getElementById("gameMenuBtn").hidden = false;
  document.getElementById("gameHelpBtn").hidden = false;
  document.getElementById("gameLogo").hidden = false;
  gameSetLogo(0);
  const s = gameLoad(); s.last = id; gameStore();
  const ac = new AbortController();
  gameRun.cur = { id, ac, handle:null };
  gameRun.cur.handle = def.start(body, ac.signal);
  gameRun.el.focus({ preventScroll:true });       // so Space and Enter reach the game (a game may move the focus on)
}

/* ---- pause while the tab is hidden, so nothing "runs away" ---- */

document.addEventListener("visibilitychange", ()=>{
  const h = gameRun && gameRun.cur && gameRun.cur.handle;
  if(!h) return;
  if(document.hidden){ if(h.pause) h.pause(); } else if(h.resume) h.resume();
});

/* ---- offline: a small, optional card (never takes over the screen) ---- */

function gameShowOfflineCard(){
  if(gameRun) return;
  if(!gameOfflineCard){
    const c = document.createElement("div");
    c.id = "gameOfflineCard"; c.className = "game-offline"; c.setAttribute("role", "status");
    c.innerHTML = '<span>You are offline. Play a game while you wait?</span><span class="game-offline-btns"><button type="button" class="game-btn" id="gameOfflinePlay">Play</button><button type="button" class="game-btn" id="gameOfflineNo">Not now</button></span>';
    document.body.appendChild(c);
    c.querySelector("#gameOfflinePlay").addEventListener("click", ()=> gameOpen());
    c.querySelector("#gameOfflineNo").addEventListener("click", gameHideOfflineCard);
    gameOfflineCard = c;
  }
  gameOfflineCard.hidden = false;
}
function gameHideOfflineCard(){ if(gameOfflineCard) gameOfflineCard.hidden = true; }

function gameOnline(){
  gameHideOfflineCard();
  if(gameRun){
    document.getElementById("gameOnline").hidden = false;
    gameSay("You are back online.");
  }
}

/* Runs once at startup (see main.js). */
function initUiGame(){
  const btn = document.getElementById("playGameBtn");
  if(btn) btn.addEventListener("click", ()=> gameOpen());
  window.addEventListener("offline", gameShowOfflineCard);
  window.addEventListener("online", gameOnline);
  if(navigator.onLine === false) setTimeout(gameShowOfflineCard, 1500);
}
