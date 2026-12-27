"use strict";

/* ============ GAME: Icon Runner ============
   The ON369 icon runs along the desktop. Tap, click or press Space to jump over pop-up windows. Every obstacle you
   clear lights the next letter of the logo: O, N, 3, 6, 9. All five = the next level: faster, with less time to rest
   between obstacles, then wide banners, taller windows and double windows. The icon waits for your first tap.
   Levels 1-2 are calm: hitting something only makes the icon flicker. From level 3 a hit costs a letter, and two
   hits in a row take you down a level. Short notes say what changed. Plain JavaScript on a canvas.
   The simulation (grnUpdate) is driven by elapsed time so it behaves the same on every screen. */

const GRN_W = 480, GRN_H = 280, GRN_GROUND = 236;        // the picture is 480 x 280 units, scaled to the screen
const GRN_PX = 90, GRN_PW = 38, GRN_PH = 41;              // the icon's place and size
const GRN_VY = 850, GRN_G = 1800;                         // jump strength and gravity (units per second)
let grn = null;                                           // the running game, or null

function grnLevel(n){
  const speeds = [150, 175, 200, 225, 250, 280, 310];
  const gaps = [[2.4, 3.2], [2.2, 3.0], [2.0, 2.8], [1.8, 2.5], [1.6, 2.2], [1.4, 2.0], [1.25, 1.8]];
  const i = Math.min(n, 7) - 1;
  return {
    n,
    name: n <= 2 ? "Calm" : n <= 4 ? "Warm" : n <= 6 ? "Charged" : "Overload",
    stage: n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4,
    speed: n <= 7 ? speeds[i] : Math.min(460, 310 + 22 * (n - 7)),
    gap: n <= 7 ? gaps[i] : n <= 9 ? [0.95, 1.35] : [0.85, 1.2],
    lose: n >= 3,
    banners: n >= 4,                                      // wide, low banners
    tall: n >= 5,                                         // taller windows
    doubles: n >= 6                                       // two windows close together
  };
}

function grnRule(L){
  let r = "Tap, click or press Space to jump over the windows.";
  if(L.banners) r += " Banners are wide.";
  if(L.doubles) r += " Double windows need one good jump.";
  return r;
}

function grnStart(body, signal){
  body.innerHTML = '<div class="grn"><p class="g3-note" id="grnNote" aria-hidden="true"></p><div class="grn-board" id="grnBoard"><canvas id="grnCanvas" aria-hidden="true"></canvas></div><p class="game-hint" id="grnRule"></p></div>';
  const canvas = document.getElementById("grnCanvas");
  const s = grn = { level:1, lit:0, streak:0, misses:0, ready:true, manual:false, y:0, vy:0, air:false, buffer:0, obstacles:[], dist:0, scroll:0, invuln:0, flip:0, pop:null,
                    celebrate:0, last:0, raf:0, paused:0, canvas, ctx:canvas.getContext("2d"), body, px:0, dpr:1, nextGap:0 };
  grnSize();
  grnView("Level 1, Calm. " + grnRule(grnLevel(1)) + " Tap to start.");
  grnNote("Level 1. " + grnRule(grnLevel(1)));
  window.addEventListener("resize", grnSize, { signal });
  gameRun.el.addEventListener("keydown", (e)=>{
    if((e.key === " " || e.key === "Enter" || e.key === "ArrowUp" || e.key === "w" || e.key === "W") && !e.repeat && !(e.target.closest && e.target.closest("button"))){ e.preventDefault(); grnJump(); }
  }, { signal });
  body.addEventListener("pointerdown", (e)=>{ if(e.target.closest("button")) return; e.preventDefault(); grnJump(); }, { signal });
  s.last = gameNow();
  s.raf = requestAnimationFrame(grnFrame);
  return {
    stop(){ cancelAnimationFrame(s.raf); if(grn === s) grn = null; },
    pause(){ if(!s.paused){ s.paused = gameNow(); cancelAnimationFrame(s.raf); } },
    resume(){ if(s.paused){ s.paused = 0; s.last = gameNow(); s.raf = requestAnimationFrame(grnFrame); } }
  };
}

function grnSize(){
  const s = grn;
  if(!s) return;
  const board = document.getElementById("grnBoard");
  const w = Math.max(200, Math.floor(board.getBoundingClientRect().width)), h = Math.round(w * GRN_H / GRN_W);
  s.dpr = Math.min(2, window.devicePixelRatio || 1); s.px = w;
  s.canvas.width = Math.round(w * s.dpr); s.canvas.height = Math.round(h * s.dpr);
  s.canvas.style.width = w + "px"; s.canvas.style.height = h + "px";
}

function grnJump(){
  const s = grn;
  if(!s) return;
  if(s.ready){ s.ready = false; s.last = gameNow(); s.nextGap = 0.4; grnView(""); }   // the first tap starts the run (and jumps)
  if(!s.air){ s.air = true; s.vy = GRN_VY; s.buffer = 0; gameBeep(330, 90, "square", 0.04); }
  else s.buffer = 0.12;                                                       // a tap just before landing still counts
}

function grnFrame(){
  const s = grn;
  if(!s) return;
  const now = gameNow();
  const dt = Math.min(0.05, Math.max(0, (now - s.last) / 1000));
  s.last = now;
  if(!s.manual && !s.ready) grnUpdate(dt);
  if(grn === s){ grnDraw(); s.raf = requestAnimationFrame(grnFrame); }
}

function grnSpawn(){
  const s = grn, L = grnLevel(s.level);
  const kinds = ["window"]; if(L.banners) kinds.push("banner"); if(L.doubles) kinds.push("double");
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const o = kind === "banner" ? { kind, w:86, h:26 } : kind === "double" ? { kind, w:92, h: L.tall ? 52 : 46 } : { kind, w:36, h: L.tall ? 54 : 40 };
  o.x = GRN_W + 24; o.hit = false; o.done = false;
  s.obstacles.push(o);
  const g = L.gap[0] + Math.random() * (L.gap[1] - L.gap[0]);
  s.nextGap = g;                                                               // seconds of room before the next one
}

// Moves the world forward by dt seconds. Everything that depends on time lives here.
function grnUpdate(dt){
  const s = grn;
  if(!s || s.ready) return;
  const L = grnLevel(s.level);
  // the icon
  if(s.air){
    s.vy -= GRN_G * dt; s.y += s.vy * dt;
    if(s.y <= 0){ s.y = 0; s.vy = 0; s.air = false; if(s.buffer > 0){ s.air = true; s.vy = GRN_VY; s.buffer = 0; } }
  }
  s.buffer = Math.max(0, s.buffer - dt);
  s.invuln = Math.max(0, s.invuln - dt);
  s.scroll += L.speed * dt; s.dist += L.speed * dt;
  // the obstacles
  s.obstacles.forEach(o=> { o.x -= L.speed * dt; });
  s.obstacles = s.obstacles.filter(o=> o.x + o.w > -40);
  if(s.celebrate > 0){
    s.celebrate -= dt;
    if(s.celebrate <= 0) grnLevelUp();
  }else{
    const last = s.obstacles[s.obstacles.length - 1];                          // room (in seconds) after the last one
    if(!last || last.x + last.w + L.speed * s.nextGap <= GRN_W + 24) grnSpawn();
  }
  // hits and clears
  const left = GRN_PX + 5, right = GRN_PX + GRN_PW - 5, bottom = GRN_GROUND - s.y, top = bottom - GRN_PH + 4;
  s.obstacles.forEach(o=>{
    if(o.hit || o.done) return;
    const oTop = GRN_GROUND - o.h;
    if(right > o.x + 3 && left < o.x + o.w - 3 && bottom > oTop + 3){ if(s.invuln <= 0 && s.celebrate <= 0) grnHit(o); else o.done = true; return; }
    if(o.x + o.w < GRN_PX){ o.done = true; if(s.celebrate <= 0) grnClear(); }
  });
}

function grnClear(){
  const s = grn;
  s.lit++; s.streak++; s.misses = 0;
  gameBestSet("runner", s.streak);
  gameMarkSeen("runner");
  gameBeep(GAME_NOTES[Math.min(s.lit, 5) - 1], 200, "sine", 0.12);
  s.flip = 0.45; s.pop = { k: GAME_LETTERS[s.lit - 1], t: 0.8 };
  grnView("Lit " + s.lit + " of 5.");
  if(s.lit >= GAME_LETTERS.length){
    s.celebrate = 1.7; gameRun.el.classList.add("game-win");
    [523, 659, 784].forEach((f, i)=> setTimeout(()=> gameBeep(f, 600, "sine", 0.09), i * 140));
    grnView("ON369 is lit. Level up!");
  }
}

function grnHit(o){
  const s = grn, L = grnLevel(s.level);
  o.hit = true; s.invuln = 1;
  s.misses++;
  gameBeep(196, 200, "triangle", 0.07);
  gameRun.el.classList.remove("game-miss"); void gameRun.el.offsetWidth; gameRun.el.classList.add("game-miss");
  gameLater(()=> { if(gameRun) gameRun.el.classList.remove("game-miss"); }, 600);
  if(!L.lose){ grnView("Oops. No harm done: just jump the next one."); return; }
  s.lit = Math.max(0, s.lit - 1); s.streak = 0;
  if(s.misses >= 2 && s.level > 1){                                            // two hits in a row: down a level
    s.level--; s.misses = 0; s.lit = 0;
    const note = "Level down: back to level " + s.level + ". Take your time.";
    grnView(note); grnNote(note);
    return;
  }
  grnView("Hit. A letter was lost.");
}

function grnLevelUp(){
  const s = grn, prev = grnLevel(s.level);
  gameRun.el.classList.remove("game-win");
  s.level++; s.lit = 0; s.celebrate = 0;
  const L = grnLevel(s.level);
  let note = "Level up! Level " + s.level + ". ";
  if(L.lose && !prev.lose) note += "Hitting a window now costs a letter.";
  else if(L.banners && !prev.banners) note += "Wide banners appear. They need a good jump.";
  else if(L.tall && !prev.tall) note += "The windows are taller.";
  else if(L.doubles && !prev.doubles) note += "Double windows appear: one jump clears both.";
  else note += "A little faster.";
  grnView(note); grnNote(note);
}

function grnNote(text){
  const el = document.getElementById("grnNote");
  if(!el) return;
  el.textContent = text; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  gameLater(()=>{ const n = document.getElementById("grnNote"); if(n) n.classList.remove("show"); }, 5000);
}

function grnView(say){
  const s = grn, L = grnLevel(s.level);
  gameLevelClass(L.stage);
  gameSetLogo(s.lit);
  gameTitle("Level " + s.level + " \u00B7 " + L.name);
  gameBestText("Best " + gameBest("runner"));
  document.getElementById("grnRule").textContent = s.ready ? "Tap, click or press Space to start." : grnRule(L);
  if(say) gameSay(say);
}

/* ---- drawing ---- */

const grnPaths = {};
function grnPath(k){ return grnPaths[k] || (grnPaths[k] = new Path2D(GAME_W[k])); }
let grnOPath = null;

function grnDraw(){
  const s = grn;
  if(!s) return;
  const ctx = s.ctx, k = s.canvas.width / GRN_W, calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, GRN_W, GRN_H);
  // ground and a few passing marks
  ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(0, GRN_GROUND, GRN_W, 2);
  ctx.fillStyle = "rgba(255,255,255,.08)";
  for(let i = 0; i < 12; i++){ const x = ((i * 53 - s.scroll) % (GRN_W + 40) + GRN_W + 40) % (GRN_W + 40) - 20; ctx.fillRect(x, GRN_GROUND + 12 + (i % 3) * 8, 14 + (i % 4) * 6, 2); }
  // obstacles
  s.obstacles.forEach(o=> grnDrawObstacle(ctx, o));
  // the icon (it flips when a letter lights)
  const y = GRN_GROUND - s.y - GRN_PH, bob = !s.air && !s.ready && !calm ? Math.abs(Math.sin(s.scroll / 14)) * 2 : 0;
  ctx.save();
  ctx.globalAlpha = s.invuln > 0 && s.celebrate <= 0 && Math.floor(s.invuln * 14) % 2 ? 0.35 : 1;
  const flip = s.flip > 0 && !calm ? Math.cos(Math.PI * (1 - s.flip / 0.45)) : 1;
  ctx.translate(GRN_PX + GRN_PW / 2, y + GRN_PH / 2 - bob); ctx.scale(flip, 1);
  const g = ctx.createLinearGradient(-GRN_PW / 2, 0, GRN_PW / 2, 0); g.addColorStop(0, "#12142e"); g.addColorStop(1, "#0a7156");
  ctx.fillStyle = s.lit > 0 || s.celebrate > 0 ? g : "#231f20";
  if(s.lit > 0){ ctx.shadowColor = "rgba(80,240,190,.7)"; ctx.shadowBlur = 10; }
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-GRN_PW / 2, -GRN_PH / 2, GRN_PW, GRN_PH, 10) : ctx.rect(-GRN_PW / 2, -GRN_PH / 2, GRN_PW, GRN_PH); ctx.fill();
  ctx.shadowBlur = 0;
  grnOPath = grnOPath || new Path2D(GAME_O_D);
  const sc = GRN_PW / 191.96; ctx.save(); ctx.translate(-GRN_PW / 2, -GRN_PH / 2); ctx.scale(sc, sc);
  ctx.fillStyle = s.lit > 0 ? "#fff" : "#6a6a70"; ctx.fill(grnOPath); ctx.restore();
  ctx.restore();
  // the letter that just lit pops up
  if(s.pop && s.pop.t > 0 && !calm){
    const b = GAME_BB[s.pop.k], sz = 34, sc2 = sz / Math.max(b[2], b[3]);
    ctx.save(); ctx.globalAlpha = Math.min(1, s.pop.t / 0.5);
    ctx.translate(GRN_PX + GRN_PW / 2 - (b[0] + b[2] / 2) * sc2, y - 38 - (0.8 - s.pop.t) * 30 - (b[1] + b[3] / 2) * sc2); ctx.scale(sc2, sc2);
    ctx.fillStyle = "#baffe8"; ctx.fill(grnPath(s.pop.k)); ctx.restore();
  }
  if(s.flip > 0) s.flip = Math.max(0, s.flip - 0.016);
  if(s.pop && s.pop.t > 0) s.pop.t = Math.max(0, s.pop.t - 0.016);
}

function grnDrawObstacle(ctx, o){
  const top = GRN_GROUND - o.h;
  const win = (x, w, h)=>{                                                       // a little pop-up window
    ctx.fillStyle = "#1b1f3a"; ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, GRN_GROUND - h, w, h, 5) : ctx.rect(x, GRN_GROUND - h, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(x + 2, GRN_GROUND - h + 2, w - 4, 9);
    ctx.fillStyle = "#ff8a8a"; ctx.fillRect(x + w - 10, GRN_GROUND - h + 4, 5, 5);
    ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fillRect(x + 5, GRN_GROUND - h + 16, w - 10, 3); ctx.fillRect(x + 5, GRN_GROUND - h + 23, w - 18, 3);
  };
  if(o.kind === "banner"){
    ctx.fillStyle = "#3a2a14"; ctx.strokeStyle = "#f5b942"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(o.x, top, o.w, o.h, 6) : ctx.rect(o.x, top, o.w, o.h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f5b942"; ctx.fillRect(o.x + o.w - 30, top + 6, 24, o.h - 12);
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(o.x + 8, top + 8, o.w - 50, 3); ctx.fillRect(o.x + 8, top + 15, o.w - 60, 3);
  }else if(o.kind === "double"){
    win(o.x, 36, o.h - 6); win(o.x + o.w - 36, 36, o.h);
  }else win(o.x, o.w, o.h);
}

function grnHowTo(){
  const L = grnLevel(grn ? grn.level : 1);
  return { title:"How to play Icon Runner", lines:[
    "The ON369 icon runs by itself. Tap, click or press Space (or the up arrow) to jump over the pop-up windows.",
    "The icon waits until your first tap, so take your time to start.",
    "Every obstacle you clear lights the next letter of the logo at the top: O, N, 3, 6, 9. Light all five to level up.",
    "Each level is faster and gives you less rest between obstacles. Later come wide banners, taller windows and double windows.",
    "Levels 1 and 2 are calm: hitting something only makes the icon flicker. From level 3 a hit costs a letter.",
    "Two hits in a row take you down a level." + (L.banners ? " Wide banners need a good jump." : "")
  ] };
}

gameRegister({ id:"runner", name:"Icon Runner", blurb:"Jump the windows with the icon.", bestLabel:(n)=> n ? "Best streak " + n : "Not played yet", start:grnStart, howTo:grnHowTo });
