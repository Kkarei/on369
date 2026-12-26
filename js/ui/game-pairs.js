"use strict";

/* ============ GAME: Pairs ============
   Flip two cards at a time and match the pairs of ON369 pictures. No timer: it starts small and calm
   (3 pairs) and grows (up to 8 pairs) while wrong guesses flip back faster. Fewer moves earn more stars.
   Plain JavaScript; uses the frame in game.js. */

const GP_SYMS = ["O", "N", "3", "6", "9", "icon", "dark", "word"];
const GP_LEVELS = [
  { pairs:3, cols:3, back:1000 },
  { pairs:4, cols:4, back: 900 },
  { pairs:6, cols:4, back: 750 },
  { pairs:8, cols:4, back: 650 }
];
let gp = null;                 // the running game, or null

function gpSymbol(sym){
  if(sym === "icon") return gameSvgTile("on");
  if(sym === "dark") return gameSvgTile("dark");
  if(sym === "word") return gameSvgWord(5);
  return gameSvgLetter(sym);
}

function gpLevel(n){ const L = GP_LEVELS[Math.min(n, GP_LEVELS.length - 1)]; return { pairs:L.pairs, cols:L.cols, back: Math.max(450, L.back - Math.max(0, n - 3) * 50), rows: Math.ceil(L.pairs * 2 / L.cols) }; }

function gpShuffle(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

function gpStart(body){
  gp = { level:0, body, cards:[], first:-1, lock:false, moves:0, left:0, back:1000, done:0 };
  gpDeal();
  return { stop(){ gp = null; } };
}

function gpDeal(){
  const s = gp, L = gpLevel(s.level);
  const syms = GP_SYMS.slice(0, L.pairs);
  s.cards = gpShuffle(syms.concat(syms)).map(sym=> ({ sym, up:false, done:false }));
  s.first = -1; s.lock = false; s.moves = 0; s.left = L.pairs; s.back = L.back;
  s.body.innerHTML = '<div class="gp"><div class="gp-grid" id="gpGrid" style="--cols:' + L.cols + ';--rows:' + L.rows + '" role="group" aria-label="Cards"></div>' +
    '<p class="gp-status" id="gpStatus" aria-hidden="true"></p><p class="game-hint" id="gpHint">Flip two cards to find a match.</p></div>';
  const grid = document.getElementById("gpGrid");
  s.cards.forEach((c, i)=>{
    const b = document.createElement("button");
    b.type = "button"; b.className = "gp-card"; b.dataset.i = String(i);
    b.innerHTML = '<span class="gp-in"><span class="gp-face gp-backface">' + gameSvgTile("off") + '</span><span class="gp-face gp-front">' + gpSymbol(c.sym) + '</span></span>';
    b.addEventListener("click", ()=> gpTap(i));
    grid.appendChild(b);
    gpLabel(i);
  });
  gameLevelClass(s.level + 1);
  gameSetLogo(5);
  gpView("Level " + (s.level + 1) + ". " + L.pairs + " pairs.");
  const first = grid.querySelector(".gp-card"); if(first) first.focus({ preventScroll:true });
}

function gpLabel(i){
  const c = gp.cards[i], b = gp.body.querySelectorAll(".gp-card")[i];
  b.setAttribute("aria-label", "Card " + (i + 1) + " of " + gp.cards.length + (c.done ? ", matched" : c.up ? ", face up" : ", face down"));
  b.classList.toggle("up", c.up || c.done); b.classList.toggle("done", c.done);
}

function gpTap(i){
  const s = gp;
  if(!s || s.lock) return;
  const c = s.cards[i];
  if(c.up || c.done) return;
  c.up = true; gpLabel(i);
  gameBeep(GAME_NOTES[i % 5], 160, "sine", 0.08);
  gameMarkSeen("pairs");
  document.getElementById("gpHint").hidden = true;
  if(s.first < 0){ s.first = i; return; }
  const a = s.first; s.first = -1; s.moves++;
  if(s.cards[a].sym === c.sym){
    s.cards[a].done = c.done = true; s.left--;
    gpLabel(a); gpLabel(i);
    gameBeep(659, 260, "sine", 0.12);
    gpView(s.left ? "A match." : "");
    if(!s.left) gpWin();
  }else{
    s.lock = true;
    gpView("Not a match.");
    gameLater(()=> gpUnflip(a, i), s.back);
  }
}

function gpUnflip(a, b){
  const s = gp;
  if(!s) return;
  s.cards[a].up = s.cards[b].up = false;
  gpLabel(a); gpLabel(b);
  s.lock = false;
}

function gpWin(){
  const s = gp, L = gpLevel(s.level);
  const stars = s.moves <= L.pairs + 1 ? 3 : s.moves <= Math.ceil(L.pairs * 1.7) ? 2 : 1;
  s.done = s.level + 1;
  gameBestSet("pairs", s.done);
  s.lock = true;
  gameRun.el.classList.add("game-win");
  [523, 659, 784].forEach((f, i)=> setTimeout(()=> gameBeep(f, 500, "sine", 0.09), i * 130));
  document.getElementById("gpStatus").textContent = "Level " + s.done + " done  " + "\u2605".repeat(stars) + "\u2606".repeat(3 - stars);
  gameSay("Level " + s.done + " complete. " + stars + (stars === 1 ? " star." : " stars."));
  gpView("");
  gameLater(()=>{ gameRun.el.classList.remove("game-win"); s.level++; gpDeal(); }, 2000);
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
    "Match every pair to finish the level. The next level has more cards.",
    "There is no timer. Fewer moves earn more stars, up to three."
  ] };
}

gameRegister({ id:"pairs", name:"Pairs", blurb:"Flip cards and match the logo.", bestLabel:(n)=> n ? "Best level " + n : "Not played yet", start:gpStart, howTo:gpHowTo });
