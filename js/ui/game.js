"use strict";

/* ============ GAME: "Switch" ============
   A small, calm game for waiting (offline) or for fun (Settings > More > Play a game).
   A ring shrinks around the ON369 icon: tap (click, Space or Enter) when it meets the icon and the light
   comes on. Hits light the logo in order: O, N, 3, 6, 9. A full ON369 starts a faster round.
   Rounds go from calm (you cannot lose) to intense; after two misses in a row it eases back.
   Plain JavaScript, no libraries, nothing is downloaded. The best streak and the sound choice are kept in
   localStorage (on369_game_v1). Sound is OFF until the person turns it on.
   Public: gameOpen(), gameClose(), initUiGame() (called from main.js). */

const GAME_KEY = "on369_game_v1";
const GAME_LETTERS = ["O", "N", "3", "6", "9"];
const GAME_TARGET = 104, GAME_MAXR = 192;              // ring radii in the 400x400 stage
const GAME_ROUNDS = [
  { name:"Calm",     dur:2800, good:260, perfect:110, rings:1, lose:0, early:true  },
  { name:"Warm",     dur:2100, good:210, perfect: 90, rings:1, lose:0, early:true  },
  { name:"Charged",  dur:1700, good:170, perfect: 75, rings:2, lose:1, early:false },
  { name:"Overload", dur:1300, good:140, perfect: 60, rings:2, lose:1, early:false }
];
const GAME_O_D = "M127.33,30.7h-62.7c-21.27,0-38.51,16.66-38.51,37.21v73.21c0,20.55,17.24,37.21,38.51,37.21h62.7c21.27,0,38.51-16.66,38.51-37.21v-73.21C165.84,47.36,148.6,30.7,127.33,30.7ZM137.2,137.3c0,5.95-4.99,10.76-11.15,10.76h-60.15c-6.15,0-11.14-4.81-11.14-10.76v-65.58c0-5.94,4.99-10.75,11.14-10.75h60.15c6.16,0,11.15,4.81,11.15,10.75V137.3Z";
const GAME_W = { O:"M187.53,57.32h-82.01c-27.83,0-50.38,26.42-50.38,59.01v116.12c0,32.59,22.55,59.02,50.38,59.02h82.01c27.83,0,50.38-26.43,50.38-59.02v-116.12C237.91,83.74,215.36,57.32,187.53,57.32ZM200.44,226.4c0,9.42-6.52,17.07-14.57,17.07h-78.69c-8.05,0-14.57-7.65-14.57-17.07v-104.01c0-9.43,6.52-17.06,14.57-17.06h78.69c8.05,0,14.57,7.63,14.57,17.06V226.4Z", N:"M376.49,201.14v85.9h-25.6v-77.93c0-9.43-6.53-17.07-14.58-17.07h-44.54c-8.04,0-14.56,7.64-14.56,17.07v77.93h-25.61v-85.9c0-23.14,16.01-41.89,35.77-41.89h53.35C360.47,159.25,376.49,178,376.49,201.14Z", "3":"M508.79,113.46c-2.01,5.95-6.03,11.31-8.46,17.26q-3.43,7.38-6.24,15.05c-11.6,32.69-15.97,70.64-.96,102.64,1.56,3.19,3.44,6.45,5.43,9.39,2.65,3.54,4.92,6.74,1.68,10.84-2.61,3.74-5.79,7.37-9.1,10.52-21.39,20.74-55.44,22.6-82.75,12.9-3.78-1.32-7.65-2.92-11.43-4.72-2.32-1.16-5.31-2.31-5.09-5.12-.03-6.07-.02-25.5,0-31.75-.01-.86.15-2.02,1.2-1.63,3.19,1.45,8.91,5.46,12.87,7.02,7.62,3.53,15.34,6.02,23.34,7.47,12.91,2.31,26.64,1.75,37.11-6.65,11.8-9.2,14.8-26.48,11.15-40.46-2.72-10.87-10.87-20.35-21.75-23.59-4.09-1.23-8.21-2.16-12.45-2.89-3.13-.62-7.71-.89-10.24-1.49-1.45-.31-2.15-1.51-2.13-2.97.16-6.15-.41-19.62.23-26.66.62-2.23,5.59-1.45,7.9-1.8,10.83-.88,21.48-3.69,29.14-11.56,11.68-12,11.84-33.04,1.37-45.85-10.15-12.51-27.24-15.76-42.65-13.02-5.74.93-12.63,3.06-18.7,5.65-3.05,1.23-7.29,3.55-9.02,3.91-.92.24-1.49-.26-1.57-1.26-.18-6.3,0-20.63-.05-26.79-.29-3.14,2.36-4.47,5.11-5.6,32.92-14.96,83.07-9.83,100.4,25.3,1.71,3.5,3.03,7.13,4.03,10.92,1.09,4.89,2.54,9.86,1.67,14.77L508.79,113.46Z", "6":"M516.15,199.22l.03-.17c.97-4.1,2.21-9.09,3.75-12.78,1.01-2.19,3.08-3.39,5.72-4.11,7.41-1.69,15.69-3.57,22.94-3.6,10.23-.02,20.49,2.63,28.54,8.59,7.24,5.52,13.42,12.35,15.63,20.47,4.85,16.45-4.2,35.11-22.08,41.39-11.54,4.31-27.32,1.88-37.75-4.97C517.19,233.73,512.49,214.57,516.15,199.22Z", "9":"M687.97,124.57c-6.96-41.92-35.01-74.37-80.39-69.59-6.21.71-12.16,2.25-18.03,4.75-1.69.75-3.54,1.49-4.64,2.99-2.02,2.8,1.13,7.03-1.6,9.8-8.82,7.24-18.78,14.07-26.95,22.3-14.2,13.49-26.18,29.8-34.16,47.64-12.98,28.42,5.65-.12,42.19,7,21.79,5.56,39.45,19.83,47.78,41.22,1.47,4.62,5.09,3.47,8.85,2.56,4.86-1.52,8.95-4.84,12.31-8.48,2.03-2.09,3.93-5.74,6-5.86,4.6.29,7.35,6.5,6.56,10.53-3.45,12.94-9.69,24.69-17.89,36.76-4.23,6.29-9.16,12.1-13.85,17.95-2.06,2.72-3.71,5.62-5.31,8.6-3.86,7.17-8.88,13.55-14.96,19.21-1.72,1.61-3.57,3.15-5.42,4.57-2.04,1.63-4.79,3.38-3.56,6.14,2.03,4.02,5.76,7.62,8.48,11.27,1.34,1.56,2.74,3.23,4.72,3.62,1.4.23,2.86-.45,4.54-1.52,21.98-14.9,40.36-34.29,55.59-58.18,22.23-35.09,34.77-74.29,29.76-113.09L687.97,124.57ZM655.17,133.88c-.14,4.61-.37,10.23-1.1,14.51-.52,2.56-2.2,4.3-4.49,5.63-6.48,3.4-13.71,7.19-20.35,8.77-9.36,2.21-19.25,1.57-27.7-3.1-7.63-4.37-14.54-10.37-18.05-18.62-7.44-16.59-2.57-38.54,12.65-49.09,9.78-7.1,24.69-7.87,35.48-2.75,16.29,7.67,24.1,27.22,23.56,44.47v.18Z" };

let gameSaved = null;          // { best, sound, seen }
let gameRun = null;            // the open game, or null
let gameClockOffset = 0;       // tests move the clock with this; always 0 for people
let gameAudio = null;
let gameOfflineCard = null;

function gameNow(){ return performance.now() + gameClockOffset; }

/* ---- saved bits ---- */

function gameLoad(){
  if(gameSaved) return gameSaved;
  let s = {};
  try{ s = JSON.parse(localStorage.getItem(GAME_KEY)) || {}; }catch(e){ s = {}; }
  gameSaved = {
    best: Number.isInteger(s.best) && s.best >= 0 && s.best <= 99999 ? s.best : 0,
    sound: s.sound === true,
    seen: s.seen === true
  };
  return gameSaved;
}
function gameStore(){ try{ localStorage.setItem(GAME_KEY, JSON.stringify(gameLoad())); }catch(e){ /* blocked: kept in memory */ } }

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
const GAME_NOTES = [392, 440, 523, 587, 784];

/* ---- building the screen (once) ---- */

function gameBuild(){
  const el = document.createElement("div");
  el.id = "gameOverlay"; el.className = "game game-r1"; el.hidden = true;
  el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Switch, a small game");
  const letters = GAME_LETTERS.map(k=> '<path class="g-l" data-l="' + k + '" d="' + GAME_W[k] + '"/>').join("");
  el.innerHTML =
    '<div class="game-bar">' +
      '<span class="game-round" id="gameRound"></span><span class="game-best" id="gameBest"></span>' +
      '<button type="button" class="game-btn" id="gameSound" aria-pressed="false"></button>' +
      '<button type="button" class="game-btn game-close" id="gameClose" aria-label="Close the game">\u00D7</button>' +
    '</div>' +
    '<div class="game-online" id="gameOnline" hidden><span>You are back online.</span> <button type="button" class="game-btn" id="gameBack">Back to your webtop</button></div>' +
    '<div class="game-stage" id="gameStage" role="button" tabindex="0" aria-label="Tap when the ring meets the light">' +
      '<svg class="game-svg" viewBox="0 0 400 400" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="gGrad" x1="0" y1="104.5" x2="192" y2="104.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#12142e"/><stop offset="1" stop-color="#0a7156"/></linearGradient></defs>' +
        '<g class="game-rings" id="gameRings"></g>' +
        '<g class="game-icon" transform="translate(125 118.5) scale(0.78)"><rect class="g-off" width="191.96" height="209.03" rx="48.21"/><rect class="g-on" width="191.96" height="209.03" rx="48.21" fill="url(#gGrad)"/><path class="g-o" d="' + GAME_O_D + '"/></g>' +
        '<g id="gameBursts"></g>' +
      '</svg>' +
    '</div>' +
    '<svg class="game-word" viewBox="0 0 725.52 346.3" aria-hidden="true" focusable="false">' + letters + '</svg>' +
    '<p class="game-hint" id="gameHint">Tap when the ring meets the light</p>' +
    '<div class="game-live" id="gameLive" aria-live="polite"></div>';
  document.body.appendChild(el);

  el.addEventListener("pointerdown", (e)=>{ if(e.target.closest("button")) return; e.preventDefault(); gameTap(); });
  el.addEventListener("keydown", (e)=>{
    if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); gameClose(); return; }
    if((e.key === " " || e.key === "Enter") && !e.repeat && !(e.target.closest && e.target.closest("button"))){ e.preventDefault(); gameTap(); }
  });
  document.getElementById("gameClose").addEventListener("click", gameClose);
  document.getElementById("gameBack").addEventListener("click", gameClose);
  document.getElementById("gameSound").addEventListener("click", ()=>{
    const s = gameLoad(); s.sound = !s.sound; gameStore(); gameShowSound();
    if(s.sound) gameBeep(523, 160, "sine", 0.1);
  });
  return el;
}

function gameShowSound(){
  const b = document.getElementById("gameSound"), on = gameLoad().sound;
  b.textContent = on ? "Sound on" : "Sound off";
  b.setAttribute("aria-pressed", on ? "true" : "false");
}

/* ---- running ---- */

function gameOpen(){
  if(gameRun) return;
  if(typeof tourActive !== "undefined" && tourActive) tourEnd(null);
  document.getElementById("settingsPop").classList.remove("open");
  gameHideOfflineCard();
  const el = document.getElementById("gameOverlay") || gameBuild();
  gameRun = { el, round:0, lit:0, streak:0, misses:0, rings:[], raf:0, timers:[], locked:false, paused:0,
              returnFocus: document.activeElement };
  document.getElementById("gameRings").textContent = "";
  document.getElementById("gameBursts").textContent = "";
  document.getElementById("gameOnline").hidden = true;
  el.hidden = false;
  gameShowSound(); gameView(true);
  gameFill();
  document.getElementById("gameStage").focus({ preventScroll:true });
  gameRun.raf = requestAnimationFrame(gameFrame);
}

function gameClose(){
  const g = gameRun;
  if(!g) return;
  cancelAnimationFrame(g.raf);
  g.timers.forEach(clearTimeout);
  g.el.hidden = true;
  document.getElementById("gameRings").textContent = "";
  gameRun = null;
  if(g.returnFocus && g.returnFocus.isConnected){ try{ g.returnFocus.focus(); }catch(e){} }
}

function gameLater(fn, ms){ const t = setTimeout(()=>{ if(gameRun) fn(); }, ms); gameRun.timers.push(t); }

function gameSpawn(delay){
  const g = gameRun, r = GAME_ROUNDS[g.round];
  let t0 = gameNow() + delay;
  if(r.rings > 1 && g.rings.length) t0 = Math.max(t0, g.rings[g.rings.length - 1].t0 + r.dur * 0.55);
  const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  c.setAttribute("class", "g-ring"); c.setAttribute("cx", "200"); c.setAttribute("cy", "200"); c.setAttribute("r", GAME_MAXR); c.style.opacity = "0";
  document.getElementById("gameRings").appendChild(c);
  g.rings.push({ t0, el:c });
}
function gameFill(){
  const g = gameRun, r = GAME_ROUNDS[g.round];
  while(g.rings.length < r.rings) gameSpawn(g.rings.length ? 0 : 450);
}
function gameDropRing(){
  const ring = gameRun.rings.shift();
  if(ring && ring.el.parentNode) ring.el.parentNode.removeChild(ring.el);
}

function gameFrame(){
  const g = gameRun;
  if(!g) return;
  const r = GAME_ROUNDS[g.round], now = gameNow();
  if(!g.locked){
    for(const ring of g.rings){
      const p = (now - ring.t0) / r.dur;
      if(p < 0){ ring.el.style.opacity = "0"; continue; }
      ring.el.setAttribute("r", (GAME_TARGET + (GAME_MAXR - GAME_TARGET) * (1 - p)).toFixed(1));
      ring.el.style.opacity = String(Math.max(0, Math.min(1, p / 0.15, (1.12 - p) / 0.12)));
    }
    const first = g.rings[0];
    if(first && now > first.t0 + r.dur + r.good) gameMiss(true);       // the ring went past without a tap
  }
  g.raf = requestAnimationFrame(gameFrame);
}

function gameTap(){
  const g = gameRun;
  if(!g || g.locked || g.paused) return;
  const ring = g.rings[0];
  if(!ring) return;
  const r = GAME_ROUNDS[g.round], now = gameNow();
  if(now < ring.t0) return;                                    // this ring has not started yet
  const p = (now - ring.t0) / r.dur, delta = Math.abs(now - (ring.t0 + r.dur));
  if(p < 0.4 && r.early) return;                               // calm rounds: stray early taps are ignored
  if(delta <= r.good) gameHit(delta <= r.perfect); else gameMiss(false);
}

function gameBurst(big){
  const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  c.setAttribute("class", "g-burst" + (big ? " big" : "")); c.setAttribute("cx", "200"); c.setAttribute("cy", "200"); c.setAttribute("r", String(GAME_TARGET));
  const host = document.getElementById("gameBursts");
  host.appendChild(c);
  setTimeout(()=>{ if(c.parentNode) c.parentNode.removeChild(c); }, 900);
}

function gameHit(perfect){
  const g = gameRun, s = gameLoad();
  gameDropRing();
  g.lit++; g.streak++; g.misses = 0;
  if(g.streak > s.best){ s.best = g.streak; }
  if(!s.seen){ s.seen = true; }
  gameStore();
  gameBeep(GAME_NOTES[Math.min(g.lit, 5) - 1], 220, "sine", perfect ? 0.16 : 0.1);
  gameBurst(perfect);
  gameView(false, GAME_LETTERS[g.lit - 1] === "O" ? "Light on. 1 of 5." : "Lit " + g.lit + " of 5.");
  if(g.lit >= GAME_LETTERS.length) gameWin(); else { gameFill(); }
}

function gameMiss(late){
  const g = gameRun, r = GAME_ROUNDS[g.round];
  gameDropRing();
  g.misses++;
  gameBeep(196, 180, "triangle", 0.06);
  g.el.classList.remove("game-miss"); void g.el.offsetWidth; g.el.classList.add("game-miss");
  gameLater(()=> g.el.classList.remove("game-miss"), 600);
  let say = "Missed. Try again.";
  if(r.lose){ g.lit = Math.max(0, g.lit - r.lose); g.streak = 0; }
  if(g.round >= 2 && g.misses >= 2){                          // two misses in a row: ease back, never punish
    g.round--; g.misses = 0; g.rings.slice().forEach(()=> gameDropRing());
    say = "Easing back to " + GAME_ROUNDS[g.round].name + ".";
  }
  gameView(false, say);
  gameFill();
}

function gameWin(){
  const g = gameRun;
  g.locked = true;
  g.rings.slice().forEach(()=> gameDropRing());
  g.el.classList.add("game-win");
  gameBurst(true);
  [523, 659, 784].forEach((f, i)=> setTimeout(()=> gameBeep(f, 600, "sine", 0.09), i * 140));
  const next = Math.min(g.round + 1, GAME_ROUNDS.length - 1);
  gameView(false, "ON369 is lit. Next: " + GAME_ROUNDS[next].name + ".");
  gameLater(()=>{
    g.el.classList.remove("game-win");
    g.round = next; g.lit = 0; g.locked = false;
    gameView(true, "Round " + (g.round + 1) + ", " + GAME_ROUNDS[g.round].name + ".");
    gameFill();
  }, 1700);
}

function gameView(full, say){
  const g = gameRun, el = g.el;
  el.classList.remove("game-r1", "game-r2", "game-r3", "game-r4");
  el.classList.add("game-r" + (g.round + 1));
  el.classList.toggle("game-on", g.lit > 0);
  el.querySelectorAll(".g-l").forEach(p=> p.classList.toggle("on", GAME_LETTERS.indexOf(p.dataset.l) < g.lit));
  document.getElementById("gameRound").textContent = "Round " + (g.round + 1) + " \u00B7 " + GAME_ROUNDS[g.round].name;
  document.getElementById("gameBest").textContent = "Best streak " + gameLoad().best;
  document.getElementById("gameHint").hidden = gameLoad().seen;
  if(say) document.getElementById("gameLive").textContent = say;
}

/* ---- pause while the tab is hidden, so the ring never "runs away" ---- */

document.addEventListener("visibilitychange", ()=>{
  const g = gameRun;
  if(!g) return;
  if(document.hidden){ g.paused = gameNow(); cancelAnimationFrame(g.raf); }
  else if(g.paused){
    const lost = gameNow() - g.paused; g.paused = 0;
    g.rings.forEach(r=> { r.t0 += lost; });
    g.raf = requestAnimationFrame(gameFrame);
  }
});

/* ---- offline: a small, optional card (never takes over the screen) ---- */

function gameShowOfflineCard(){
  if(gameRun) return;
  if(!gameOfflineCard){
    const c = document.createElement("div");
    c.id = "gameOfflineCard"; c.className = "game-offline"; c.setAttribute("role", "status");
    c.innerHTML = '<span>You are offline. Play a game while you wait?</span><span class="game-offline-btns"><button type="button" class="game-btn" id="gameOfflinePlay">Play</button><button type="button" class="game-btn" id="gameOfflineNo">Not now</button></span>';
    document.body.appendChild(c);
    c.querySelector("#gameOfflinePlay").addEventListener("click", gameOpen);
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
    document.getElementById("gameLive").textContent = "You are back online.";
  }
}

/* Runs once at startup (see main.js). */
function initUiGame(){
  const btn = document.getElementById("playGameBtn");
  if(btn) btn.addEventListener("click", gameOpen);
  window.addEventListener("offline", gameShowOfflineCard);
  window.addEventListener("online", gameOnline);
  if(navigator.onLine === false) setTimeout(gameShowOfflineCard, 1500);
}
