"use strict";

/* ============ GAME: Pairs ============
   Flip two cards at a time and match the pairs of ON369 pictures.
   Levels 1-4 are calm: a stopwatch counts UP from the first flip and the best time of each level is kept.
   Level 5 pauses with a warning to read; from then on the clock counts DOWN: match every pair before it
   reaches zero. Each level after has more cards and less time. If time runs out the level is tried again;
   twice in a row takes you down a level (never worse than that). Fewer moves earn up to three stars.
   Plain JavaScript; uses the frame in game.js. */

const GP_SHAPES = ["O", "N", "3", "6", "9", "icon", "dark", "word"];
const GP_COUNTDOWN_FROM = 5;                   // level number where the clock starts counting down
const GP_MAX_PAIRS = 15;
let gp = null;                                 // the running game, or null

// Pictures: the 8 logo shapes, then the same 8 in other colours with 1, 2 or 3 dots (a mark that is not only colour).
function gpPicture(i){ return { shape: GP_SHAPES[i % GP_SHAPES.length], tint: Math.floor(i / GP_SHAPES.length) }; }

function gpSymbol(shape){
  if(shape === "icon") return gameSvgTile("on");
  if(shape === "dark") return gameSvgTile("dark");
  if(shape === "word") return gameSvgWord(5);
  return gameSvgLetter(shape);
}

// n = 0 for level 1. Returns what the level looks like.
function gpLevel(n){
  const num = n + 1, count = [3, 4, 6, 8];
  const pairs = num <= 4 ? count[n] : Math.min(GP_MAX_PAIRS, 10 + (num - GP_COUNTDOWN_FROM));
  const cards = pairs * 2;
  const cols = cards <= 6 ? 3 : cards <= 16 ? 4 : cards <= 20 ? 5 : 6;
  const limit = num >= GP_COUNTDOWN_FROM ? Math.max(40, 90 - (num - GP_COUNTDOWN_FROM) * 5) : 0;   // seconds, 0 = no limit
  return { num, pairs, cards, cols, rows: Math.ceil(cards / cols), limit, back: Math.max(450, 1000 - n * 90) };
}

function gpFmt(ms){
  const t = Math.max(0, Math.round(ms / 100)), m = Math.floor(t / 600), sec = Math.floor((t % 600) / 10);
  return m + ":" + String(sec).padStart(2, "0") + "." + (t % 10);
}

function gpShuffle(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

function gpStart(body){
  const s = gp = { level:0, body, cards:[], first:-1, lock:false, moves:0, left:0, back:1000, done:0, fails:0, t0:0, pausedAt:0, over:false, raf:0, limitMs:0 };
  gpDeal();
  s.raf = requestAnimationFrame(gpFrame);
  return {
    stop(){ cancelAnimationFrame(s.raf); if(gp === s) gp = null; },
    pause(){ if(!s.pausedAt && s.t0 && !s.over) s.pausedAt = gameNow(); },
    resume(){ if(s.pausedAt){ s.t0 += gameNow() - s.pausedAt; s.pausedAt = 0; } }
  };
}

function gpDeal(){
  const s = gp, L = gpLevel(s.level);
  const pics = []; for(let i = 0; i < L.pairs; i++) pics.push(i);
  s.cards = gpShuffle(pics.concat(pics)).map(pic=> ({ pic, up:false, done:false }));
  s.first = -1; s.lock = false; s.moves = 0; s.left = L.pairs; s.back = L.back;
  s.t0 = 0; s.pausedAt = 0; s.over = false; s.limitMs = L.limit * 1000;
  s.body.innerHTML = '<div class="gp"><div class="gp-timer" id="gpTimer" role="timer" aria-live="off"><span class="gp-clock" id="gpClock">0:00.0</span><span class="gp-tlabel" id="gpTLabel"></span><span class="gp-tbest" id="gpTBest"></span></div>' +
    '<div class="gp-grid" id="gpGrid" style="--cols:' + L.cols + ';--rows:' + L.rows + ';--gap:' + (L.cols >= 5 ? 7 : 10) + 'px" role="group" aria-label="Cards"></div>' +
    '<p class="gp-status" id="gpStatus"></p><p class="game-hint" id="gpHint">Flip two cards to find a match.</p></div>';
  const grid = document.getElementById("gpGrid");
  s.cards.forEach((c, i)=>{
    const p = gpPicture(c.pic), b = document.createElement("button");
    b.type = "button"; b.className = "gp-card"; b.dataset.i = String(i);
    b.innerHTML = '<span class="gp-in"><span class="gp-face gp-backface">' + gameSvgTile("off") + '</span><span class="gp-face gp-front gp-t' + p.tint + '">' + gpSymbol(p.shape) + (p.tint ? '<i class="gp-dots" aria-hidden="true">' + "\u2022".repeat(p.tint) + '</i>' : '') + '</span></span>';
    b.addEventListener("click", ()=> gpTap(i));
    grid.appendChild(b);
    gpLabel(i);
  });
  gameLevelClass(Math.min(4, 1 + Math.floor(s.level / 2)));
  gameSetLogo(5);
  document.getElementById("gpTLabel").textContent = L.limit ? "time left" : "time";
  document.getElementById("gpStatus").textContent = "Level " + L.num + " \u00B7 " + L.cards + " cards" + (L.limit ? " \u00B7 " + L.limit + " seconds" : "");
  gpShowBest();
  gpTick();
  gpView("Level " + L.num + ". " + L.cards + " cards." + (L.limit ? " " + L.limit + " seconds." : ""));
  const first = grid.querySelector(".gp-card"); if(first) first.focus({ preventScroll:true });
}

function gpShowBest(){
  const L = gpLevel(gp.level), el = document.getElementById("gpTBest");
  if(L.limit){ const v = gameBest("pl" + L.num); el.textContent = v ? "Best left " + gpFmt(v * 100) : ""; }
  else{ const v = gameBest("pt" + L.num); el.textContent = v ? "Best " + gpFmt(v * 100) : "Best \u2014"; }
}

/* ---- the clock ---- */

function gpElapsed(){ const s = gp; return s.t0 ? (s.pausedAt || gameNow()) - s.t0 : 0; }

function gpFrame(){
  const s = gp;
  if(!s) return;
  gpTick();
  s.raf = requestAnimationFrame(gpFrame);
}

function gpTick(){
  const s = gp;
  if(!s || s.over) return;
  const clock = document.getElementById("gpClock"), timer = document.getElementById("gpTimer");
  if(!clock) return;
  if(s.limitMs){
    const left = s.limitMs - gpElapsed();
    clock.textContent = gpFmt(left);
    timer.classList.toggle("warn", left < 15000 && left >= 5000);
    timer.classList.toggle("danger", left < 5000);
    if(s.t0 && left <= 0) gpTimeUp();
  }else{
    clock.textContent = gpFmt(gpElapsed());
    timer.classList.remove("warn", "danger");
  }
}

/* ---- playing ---- */

function gpLabel(i){
  const c = gp.cards[i], b = gp.body.querySelectorAll(".gp-card")[i];
  b.setAttribute("aria-label", "Card " + (i + 1) + " of " + gp.cards.length + (c.done ? ", matched" : c.up ? ", face up" : ", face down"));
  b.classList.toggle("up", c.up || c.done); b.classList.toggle("done", c.done);
}

function gpTap(i){
  const s = gp;
  if(!s || s.lock || s.over) return;
  const c = s.cards[i];
  if(c.up || c.done) return;
  if(!s.t0) s.t0 = gameNow();                                  // the clock starts at the first flip
  c.up = true; gpLabel(i);
  gameBeep(GAME_NOTES[i % 5], 160, "sine", 0.08);
  gameMarkSeen("pairs");
  document.getElementById("gpHint").hidden = true;
  if(s.first < 0){ s.first = i; return; }
  const a = s.first; s.first = -1; s.moves++;
  if(s.cards[a].pic === c.pic){
    s.cards[a].done = c.done = true; s.left--;
    gpLabel(a); gpLabel(i);
    gameBeep(659, 260, "sine", 0.12);
    gpView(s.left ? "A match." : "");
    if(!s.left) gpWin();
  }else{
    s.lock = true;
    gpView("Not a match.");
    gameLater(()=>{ if(gp === s) gpUnflip(a, i); }, s.back);
  }
}

function gpUnflip(a, b){
  const s = gp;
  if(!s || s.over) return;
  s.cards[a].up = s.cards[b].up = false;
  gpLabel(a); gpLabel(b);
  s.lock = false;
}

function gpWin(){
  const s = gp, L = gpLevel(s.level);
  const ms = gpElapsed();
  s.over = true; s.lock = true; s.fails = 0;
  const stars = s.moves <= L.pairs + 1 ? 3 : s.moves <= Math.ceil(L.pairs * 1.7) ? 2 : 1;
  s.done = L.num;
  gameBestSet("pairs", s.done);
  let record = "";
  if(L.limit){
    const left = Math.max(1, Math.round((s.limitMs - ms) / 100)), prev = gameBest("pl" + L.num);
    if(!prev || left > prev) record = " New best!";
    gameBestSet("pl" + L.num, left);
    record = gpFmt(s.limitMs - ms) + " left." + record;
  }else{
    const t = Math.max(1, Math.round(ms / 100)), prev = gameBest("pt" + L.num);
    if(!prev || t < prev) record = " New best time!";
    gameBestLowSet("pt" + L.num, t);
    record = gpFmt(ms) + "." + record;
  }
  gpShowBest();
  gameRun.el.classList.add("game-win");
  [523, 659, 784].forEach((f, i)=> setTimeout(()=> gameBeep(f, 500, "sine", 0.09), i * 130));
  const status = "Level " + L.num + " done  " + "\u2605".repeat(stars) + "\u2606".repeat(3 - stars) + "  " + record;
  document.getElementById("gpStatus").textContent = status;
  gameSay("Level " + L.num + " complete. " + stars + (stars === 1 ? " star. " : " stars. ") + record);
  gpView("");
  gameLater(()=>{
    gameRun.el.classList.remove("game-win");
    const wasCountdown = L.limit > 0;
    s.level++; gpDeal();
    if(!wasCountdown && gpLevel(s.level).limit) gpCountdownNotice();
  }, 2400);
}

function gpTimeUp(){
  const s = gp, L = gpLevel(s.level);
  if(s.over) return;
  s.over = true; s.lock = true; s.fails++;
  gameBeep(196, 300, "triangle", 0.08);
  document.getElementById("gpClock").textContent = gpFmt(0);
  const down = s.fails >= 2 && s.level > 0;
  const note = down ? "Time's up again. Level down: back to level " + s.level + "." : "Time's up. Let's try level " + L.num + " again.";
  document.getElementById("gpStatus").textContent = note;
  gameSay(note);
  gameLater(()=>{ if(down){ s.level--; s.fails = 0; } gpDeal(); }, 2400);
}

// Level 5 (and every time you reach it from the stopwatch levels): the game waits until the warning is read.
function gpCountdownNotice(){
  const s = gp, L = gpLevel(s.level);
  s.lock = true;
  gameNotice("Level " + L.num + ": beat the clock", [
    "Until now the timer counted up. From here it counts down.",
    "Match every pair before it reaches zero.",
    "This level has " + L.cards + " cards and " + L.limit + " seconds. Each level after it has more cards and less time.",
    "The clock starts at your first flip, so take a moment to look first.",
    "If time runs out you try the level again. Run out twice in a row and you go down a level.",
    "Read this, then press Play."
  ], "Play", ()=>{
    if(gp !== s) return;
    s.lock = false;
    const first = s.body.querySelector(".gp-card"); if(first) first.focus({ preventScroll:true });
    gameSay("Go.");
  });
}

function gpView(say){
  const s = gp;
  gameTitle("Level " + (s.level + 1) + " \u00B7 " + s.moves + (s.moves === 1 ? " move" : " moves"));
  gameBestText(gameBest("pairs") ? "Best " + gameBest("pairs") : "");
  if(say) gameSay(say);
}

function gpHowTo(){
  return { title:"How to play Pairs", lines:[
    "Tap a card to flip it, then tap a second card.",
    "Two cards with the same picture are a match and stay lit.",
    "If they are different they flip back, so try to remember where each picture is.",
    "Match every pair to finish the level. Each level has more cards.",
    "Levels 1 to 4: a stopwatch counts up from your first flip. Try to beat your best time for each level.",
    "From level " + GP_COUNTDOWN_FROM + ": the clock counts down. Match every pair before it reaches zero. Each level has more cards and less time.",
    "If time runs out you try the level again. Run out twice in a row and you go down a level.",
    "Fewer moves earn up to three stars."
  ] };
}

function gpBestLabel(n){
  const times = [];
  for(let i = 1; i < GP_COUNTDOWN_FROM; i++){ const v = gameBest("pt" + i); if(v) times.push("L" + i + " " + gpFmt(v * 100)); }
  if(!n && !times.length) return "Not played yet";
  return "Best level " + n + (times.length ? " \u00B7 Fastest " + times.join(" \u00B7 ") : "");
}

gameRegister({ id:"pairs", name:"Pairs", blurb:"Flip cards and match the logo.", bestLabel:gpBestLabel, start:gpStart, howTo:gpHowTo });
