"use strict";

/* ============ GAME: Tab Snake ============
   Steer a snake of little tabs to the glowing letter. Eat the letters in order, O N 3 6 9, and the logo at the
   top lights up; all five = the next level (faster). Controls: arrow keys or WASD, swipe, or tap the left or right
   side of the board to turn left or right. The snake waits for your first move.
   Levels 1-2 are calm: the edges wrap around and a bump into yourself only shortens the snake.
   From level 3 a crash costs a letter; from level 4 wrong letters appear (do not eat them); from level 5 the walls
   are solid. Two crashes in a row take you down a level. Short notes say what changed.
   Plain JavaScript on a canvas; uses the frame in game.js. */

const GSN_SIZE = 12;                          // the board is 12 x 12 cells
let gsn = null;                               // the running game, or null

function gsnLevel(n){
  const ms = n <= 7 ? [230, 200, 180, 160, 150, 135, 120][n - 1] : Math.max(80, 120 - 8 * (n - 7));
  return {
    n, ms,
    name: n <= 2 ? "Calm" : n <= 4 ? "Warm" : n <= 6 ? "Charged" : "Overload",
    stage: n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4,
    walls: n >= 5,                            // solid walls (otherwise the edges wrap around)
    lose: n >= 3,                             // a crash costs a letter
    decoys: n <= 3 ? 0 : n <= 5 ? 1 : 2       // wrong letters to avoid
  };
}

function gsnRule(L){
  let r = "Steer to the glowing letter.";
  r += L.walls ? " The walls are solid." : " The edges wrap around.";
  if(L.decoys) r += " Avoid the grey letters.";
  return r;
}

function gsnStart(body, signal){
  body.innerHTML = '<div class="gsn"><p class="g3-note" id="gsnNote" aria-hidden="true"></p><div class="gsn-board" id="gsnBoard"><canvas id="gsnCanvas" aria-hidden="true"></canvas></div><p class="game-hint" id="gsnRule"></p></div>';
  const canvas = document.getElementById("gsnCanvas");
  const s = gsn = { level:1, lit:0, streak:0, misses:0, snake:[], dir:{ x:0, y:-1 }, queue:[], food:null, decoys:[], ready:true, locked:false, manual:false,
                    nextAt:0, raf:0, paused:0, flash:0, canvas, ctx:canvas.getContext("2d"), body, px:0, dpr:1, down:null };
  gsnSize();
  gsnReset();
  gsnView("Level 1, Calm. " + gsnRule(gsnLevel(1)) + " Press an arrow key, swipe, or tap to start.");
  gsnNote("Level 1. " + gsnRule(gsnLevel(1)));
  window.addEventListener("resize", gsnSize, { signal });
  gameRun.el.addEventListener("keydown", (e)=>{
    const k = e.key, map = { ArrowUp:[0, -1], w:[0, -1], W:[0, -1], ArrowDown:[0, 1], s:[0, 1], S:[0, 1], ArrowLeft:[-1, 0], a:[-1, 0], A:[-1, 0], ArrowRight:[1, 0], d:[1, 0], D:[1, 0] };
    if(map[k] && !(e.target.closest && e.target.closest("button"))){ e.preventDefault(); gsnSteer(map[k][0], map[k][1]); }
    else if((k === " " || k === "Enter") && !e.repeat && !(e.target.closest && e.target.closest("button"))){ e.preventDefault(); gsnStartMoving(); }
  }, { signal });
  body.addEventListener("pointerdown", (e)=>{ if(e.target.closest("button")) return; e.preventDefault(); s.down = { x:e.clientX, y:e.clientY }; }, { signal });
  body.addEventListener("pointerup", (e)=>{
    if(!s.down) return;
    const dx = e.clientX - s.down.x, dy = e.clientY - s.down.y; s.down = null;
    if(Math.max(Math.abs(dx), Math.abs(dy)) >= 24){                              // a swipe
      if(Math.abs(dx) > Math.abs(dy)) gsnSteer(dx > 0 ? 1 : -1, 0); else gsnSteer(0, dy > 0 ? 1 : -1);
    }else{                                                                        // a tap: left half turns left, right half turns right
      const r = s.canvas.getBoundingClientRect();
      gsnTurn(e.clientX < r.left + r.width / 2 ? "left" : "right");
    }
  }, { signal });
  s.nextAt = gameNow() + 1e9;
  s.raf = requestAnimationFrame(gsnFrame);
  return {
    stop(){ cancelAnimationFrame(s.raf); if(gsn === s) gsn = null; },
    pause(){ if(!s.paused){ s.paused = gameNow(); cancelAnimationFrame(s.raf); } },
    resume(){ if(s.paused){ const lost = gameNow() - s.paused; s.paused = 0; s.nextAt += lost; s.raf = requestAnimationFrame(gsnFrame); } }
  };
}

function gsnSize(){
  const s = gsn;
  if(!s) return;
  const board = document.getElementById("gsnBoard");
  const px = Math.max(120, Math.floor(board.getBoundingClientRect().width));
  s.dpr = Math.min(2, window.devicePixelRatio || 1); s.px = px;
  s.canvas.width = Math.round(px * s.dpr); s.canvas.height = Math.round(px * s.dpr);
  s.canvas.style.width = px + "px"; s.canvas.style.height = px + "px";
}

function gsnReset(){
  const s = gsn, m = Math.floor(GSN_SIZE / 2);
  s.snake = [{ x:m, y:m }, { x:m, y:m + 1 }, { x:m, y:m + 2 }];
  s.dir = { x:0, y:-1 }; s.queue = []; s.ready = true; s.nextAt = gameNow() + 1e9;
  gsnPlace();
}

function gsnFree(){
  const s = gsn, taken = new Set(s.snake.map(c=> c.x + "," + c.y));
  if(s.food) taken.add(s.food.x + "," + s.food.y);
  s.decoys.forEach(d=> taken.add(d.x + "," + d.y));
  const head = s.snake[0], list = [];
  for(let x = 0; x < GSN_SIZE; x++) for(let y = 0; y < GSN_SIZE; y++){
    if(taken.has(x + "," + y)) continue;
    if(Math.abs(x - head.x) + Math.abs(y - head.y) < 3) continue;               // never right in front of the head
    list.push({ x, y });
  }
  return list;
}
function gsnPickCell(){ const f = gsnFree(); return f[Math.floor(Math.random() * f.length)]; }

// Put the glowing letter and the wrong letters on the board.
function gsnPlace(){
  const s = gsn, L = gsnLevel(s.level);
  s.food = null; s.decoys = [];
  s.food = Object.assign(gsnPickCell(), { k: GAME_LETTERS[s.lit] });
  for(let i = 0; i < L.decoys; i++){
    const wrong = GAME_LETTERS.filter(k=> k !== s.food.k);
    s.decoys.push(Object.assign(gsnPickCell(), { k: wrong[Math.floor(Math.random() * wrong.length)] }));
  }
}

function gsnStartMoving(){
  const s = gsn;
  if(!s || s.locked || !s.ready) return;
  s.ready = false; s.nextAt = gameNow() + gsnLevel(s.level).ms;
  document.getElementById("gsnRule").hidden = false;
}

function gsnSteer(dx, dy){
  const s = gsn;
  if(!s || s.locked) return;
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if(dx === last.x && dy === last.y) { gsnStartMoving(); return; }
  if(dx === -last.x && dy === -last.y) return;                                   // no U-turn into yourself
  if(s.queue.length < 2) s.queue.push({ x:dx, y:dy });
  gsnStartMoving();
}

function gsnTurn(side){
  const s = gsn;
  if(!s || s.locked) return;
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  gsnSteer(side === "left" ? last.y : -last.y, side === "left" ? -last.x : last.x);
}

function gsnFrame(){
  const s = gsn;
  if(!s) return;
  if(!s.manual && !s.ready && !s.locked){
    const now = gameNow(), L = gsnLevel(s.level);
    let guard = 0;
    while(now >= s.nextAt && guard++ < 3 && gsn === s && !s.locked){ gsnStep(); s.nextAt += L.ms; }
    if(now > s.nextAt + 400) s.nextAt = now + L.ms;
  }
  if(gsn === s){ gsnDraw(); s.raf = requestAnimationFrame(gsnFrame); }
}

function gsnStep(){
  const s = gsn, L = gsnLevel(s.level), N = GSN_SIZE;
  if(!s || s.locked) return;
  if(s.queue.length) s.dir = s.queue.shift();
  const h = s.snake[0];
  let nx = h.x + s.dir.x, ny = h.y + s.dir.y;
  if(L.walls){ if(nx < 0 || ny < 0 || nx >= N || ny >= N){ gsnCrash("wall"); return; } }
  else{ nx = (nx + N) % N; ny = (ny + N) % N; }
  const eats = s.food && s.food.x === nx && s.food.y === ny;
  const solid = eats ? s.snake : s.snake.slice(0, s.snake.length - 1);          // the tail tip moves away
  if(solid.some(c=> c.x === nx && c.y === ny)){ gsnCrash("self"); return; }
  const di = s.decoys.findIndex(d=> d.x === nx && d.y === ny);
  if(di >= 0){ s.decoys.splice(di, 1); gsnCrash("wrong"); return; }
  s.snake.unshift({ x:nx, y:ny });
  if(eats) gsnEat(); else s.snake.pop();
}

function gsnEat(){
  const s = gsn;
  s.lit++; s.streak++; s.misses = 0;
  gameBestSet("snake", s.streak);
  gameMarkSeen("snake");
  gameBeep(GAME_NOTES[Math.min(s.lit, 5) - 1], 200, "sine", 0.12);
  s.flash = gameNow();
  gsnView("Lit " + s.lit + " of 5.");
  if(s.lit >= GAME_LETTERS.length){ gsnWin(); return; }
  gsnPlace();
}

function gsnCrash(kind){
  const s = gsn, L = gsnLevel(s.level);
  s.misses++;
  gameBeep(196, 200, "triangle", 0.07);
  gameRun.el.classList.remove("game-miss"); void gameRun.el.offsetWidth; gameRun.el.classList.add("game-miss");
  gameLater(()=> { if(gameRun) gameRun.el.classList.remove("game-miss"); }, 600);
  if(!L.lose){                                                                    // calm: a bump just shortens the snake
    s.snake = s.snake.slice(0, Math.max(3, s.snake.length - 2));
    s.queue = [];
    gsnView("Bump! The snake got shorter. No harm done.");
    return;
  }
  s.lit = Math.max(0, s.lit - 1); s.streak = 0;
  if(s.misses >= 2 && s.level > 1){                                               // two crashes in a row: down a level
    s.level--; s.misses = 0; s.lit = 0;
    const note = "Level down: back to level " + s.level + ". Take your time.";
    gsnReset(); gsnView(note); gsnNote(note);
    return;
  }
  gsnReset();
  gsnView(kind === "wrong" ? "Wrong letter. A letter was lost." : "Crash. A letter was lost.");
}

function gsnWin(){
  const s = gsn;
  s.locked = true;
  gameRun.el.classList.add("game-win");
  [523, 659, 784].forEach((f, i)=> setTimeout(()=> gameBeep(f, 600, "sine", 0.09), i * 140));
  gsnView("ON369 is lit. Level up!");
  gameLater(()=>{
    gameRun.el.classList.remove("game-win");
    const prev = gsnLevel(s.level);
    s.level++; s.lit = 0; s.locked = false;
    const L = gsnLevel(s.level);
    let note = "Level up! Level " + s.level + ". ";
    if(L.lose && !prev.lose) note += "Crashing into yourself now costs a letter.";
    else if(L.decoys > prev.decoys && prev.decoys === 0) note += "Wrong letters appear in grey. Do not eat them.";
    else if(L.walls && !prev.walls) note += "The walls are solid now. Do not hit them.";
    else if(L.decoys > prev.decoys) note += "More wrong letters.";
    else note += "A little faster.";
    gsnReset(); gsnView(note); gsnNote(note);
  }, 1700);
}

function gsnNote(text){
  const el = document.getElementById("gsnNote");
  if(!el) return;
  el.textContent = text; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  gameLater(()=>{ const n = document.getElementById("gsnNote"); if(n) n.classList.remove("show"); }, 5000);
}

function gsnView(say){
  const s = gsn, L = gsnLevel(s.level);
  gameLevelClass(L.stage);
  gameSetLogo(s.lit);
  gameTitle("Level " + s.level + " \u00B7 " + L.name);
  gameBestText("Best " + gameBest("snake"));
  document.getElementById("gsnRule").textContent = gsnRule(L);
  if(say) gameSay(say);
}

/* ---- drawing ---- */

const gsnPaths = {};
function gsnPath(k){ return gsnPaths[k] || (gsnPaths[k] = new Path2D(GAME_W[k])); }

function gsnLetter(ctx, k, cx, cy, size, fill, alpha){
  const b = GAME_BB[k], sc = size / Math.max(b[2], b[3]);
  ctx.save();
  ctx.globalAlpha = alpha; ctx.fillStyle = fill;
  ctx.translate(cx - (b[0] + b[2] / 2) * sc, cy - (b[1] + b[3] / 2) * sc); ctx.scale(sc, sc);
  ctx.fill(gsnPath(k));
  ctx.restore();
}

function gsnDraw(){
  const s = gsn;
  if(!s) return;
  const ctx = s.ctx, W = s.canvas.width, c = W / GSN_SIZE, L = gsnLevel(s.level), now = gameNow();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, W);
  ctx.fillStyle = "rgba(255,255,255,.05)"; ctx.fillRect(0, 0, W, W);
  ctx.fillStyle = "rgba(255,255,255,.07)";
  for(let x = 0; x < GSN_SIZE; x++) for(let y = 0; y < GSN_SIZE; y++) if((x + y) % 2) ctx.fillRect(x * c, y * c, c, c);
  if(L.walls){ ctx.strokeStyle = "rgba(255,138,138,.9)"; ctx.lineWidth = Math.max(3, c * 0.12); ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, W - ctx.lineWidth); }
  s.decoys.forEach(d=> gsnLetter(ctx, d.k, (d.x + 0.5) * c, (d.y + 0.5) * c, c * 0.62, "#8b92a8", 0.75));
  if(s.food){
    const pulse = 0.5 + 0.5 * Math.sin(now / 220);
    ctx.fillStyle = "rgba(110,231,183," + (0.16 + 0.14 * pulse) + ")"; ctx.beginPath(); ctx.arc((s.food.x + 0.5) * c, (s.food.y + 0.5) * c, c * (0.5 + 0.06 * pulse), 0, 7); ctx.fill();
    gsnLetter(ctx, s.food.k, (s.food.x + 0.5) * c, (s.food.y + 0.5) * c, c * 0.66, "#ffffff", 1);
  }
  const n = s.snake.length, r = c * 0.18;
  s.snake.forEach((p, i)=>{
    const t = 1 - i / Math.max(8, n), pad = c * 0.07;
    ctx.fillStyle = i === 0 ? "#baffe8" : "rgba(110,231,183," + (0.45 + 0.5 * t) + ")";
    ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(p.x * c + pad, p.y * c + pad, c - pad * 2, c - pad * 2, r); else ctx.rect(p.x * c + pad, p.y * c + pad, c - pad * 2, c - pad * 2); ctx.fill();
  });
  const h = s.snake[0];
  ctx.fillStyle = "#12142e";
  const ex = s.dir.x, ey = s.dir.y, ox = ey !== 0 ? c * 0.17 : 0, oy = ex !== 0 ? c * 0.17 : 0;
  [[-1, -1], [1, 1]].forEach(([a])=>{ ctx.beginPath(); ctx.arc((h.x + 0.5) * c + ex * c * 0.12 + a * ox, (h.y + 0.5) * c + ey * c * 0.12 + a * oy, c * 0.07, 0, 7); ctx.fill(); });
  if(s.flash && now - s.flash < 300){ ctx.fillStyle = "rgba(186,255,232," + (0.35 * (1 - (now - s.flash) / 300)) + ")"; ctx.fillRect(0, 0, W, W); }
}

function gsnHowTo(){
  const L = gsnLevel(gsn ? gsn.level : 1);
  return { title:"How to play Tab Snake", lines:[
    "Steer the snake to the glowing letter. Eat the letters in order: O, N, 3, 6, 9. The logo at the top lights up as you go.",
    "Steer with the arrow keys or WASD, swipe on the board, or tap the left or right side of the board to turn left or right.",
    "The snake waits until your first move. You cannot turn straight back into yourself.",
    "Light all five letters to level up. Each level is a little faster.",
    "Levels 1 and 2 are calm: the edges wrap around, and bumping into yourself only shortens the snake.",
    "Level 3: a crash costs a letter. Level 4: wrong letters appear in grey, so do not eat them. Level 5: the walls are solid.",
    "Two crashes in a row take you down a level." + (L.walls ? " The walls are solid now." : "")
  ] };
}

gameRegister({ id:"snake", name:"Tab Snake", blurb:"Steer the snake to the letters.", bestLabel:(n)=> n ? "Best streak " + n : "Not played yet", start:gsnStart, howTo:gsnHowTo });
