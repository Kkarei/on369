"use strict";

/* ============ GAME: 369 ============
   Numbers count up one at a time. Tap (click, Space or Enter) when the number has a 3, 6 or 9 in it
   (3, 13, 36, 69...) and let all the other numbers pass. A right tap flips the card to light the next letter
   of the logo: O, N, 3, 6, 9. A full ON369 starts a faster round.
   Calm and Warm cannot be lost (a miss only flickers); Charged and Overload take a letter away on a miss,
   and two misses in a row ease back a round. Plain JavaScript; uses the frame in game.js. */

const G3_ROUNDS = [
  { name:"Calm",     ms:2000, lose:0 },
  { name:"Warm",     ms:1500, lose:0 },
  { name:"Charged",  ms:1100, lose:1 },
  { name:"Overload", ms: 800, lose:1 }
];
let g3 = null;                 // the running game, or null

function g3Needs(n){ return /[369]/.test(String(n)); }

function g3Start(body, signal){
  body.innerHTML =
    '<div class="g3"><div class="g3-card" id="g3Card"><div class="g3-in"><div class="g3-face g3-front"><span class="g3-num" id="g3Num">&nbsp;</span></div><div class="g3-face g3-back" id="g3Back"></div></div></div>' +
    '<div class="g3-bar" aria-hidden="true"><i id="g3Bar"></i></div>' + gameSvgWord(0) +
    '<p class="game-hint" id="g3Hint">Tap when the number has a 3, 6 or 9. Let the others pass.</p></div>';
  g3 = { round:0, lit:0, streak:0, misses:0, n:0, nextAt: gameNow() + 900, numEnds:0, showing:false, tapped:false, locked:false, raf:0, paused:0, body };
  const s = g3;
  body.addEventListener("pointerdown", (e)=>{ if(e.target.closest("button")) return; e.preventDefault(); g3Tap(); }, { signal });
  gameRun.el.addEventListener("keydown", (e)=>{
    if((e.key === " " || e.key === "Enter") && !e.repeat && !(e.target.closest && e.target.closest("button"))){ e.preventDefault(); g3Tap(); }
  }, { signal });
  g3View("Round 1, Calm. Tap when the number has a 3, 6 or 9.");
  s.raf = requestAnimationFrame(g3Frame);
  return {
    stop(){ cancelAnimationFrame(s.raf); if(g3 === s) g3 = null; },
    pause(){ if(!s.paused){ s.paused = gameNow(); cancelAnimationFrame(s.raf); } },
    resume(){ if(s.paused){ const lost = gameNow() - s.paused; s.paused = 0; s.nextAt += lost; s.numEnds += lost; s.raf = requestAnimationFrame(g3Frame); } }
  };
}

function g3Frame(){
  const s = g3;
  if(!s) return;
  const now = gameNow(), r = G3_ROUNDS[s.round];
  if(!s.locked){
    if(!s.showing){ if(now >= s.nextAt) g3Next(now); }
    else{
      const bar = document.getElementById("g3Bar");
      if(bar) bar.style.transform = "scaleX(" + Math.max(0, Math.min(1, (s.numEnds - now) / r.ms)).toFixed(3) + ")";
      if(now >= s.numEnds) g3Finish(now);
    }
  }
  s.raf = requestAnimationFrame(g3Frame);
}

function g3Next(now){
  const s = g3, r = G3_ROUNDS[s.round];
  s.n = s.n % 99 + 1; s.showing = true; s.tapped = false; s.numEnds = now + r.ms;
  const card = document.getElementById("g3Card");
  card.classList.remove("up", "g3-miss");
  document.getElementById("g3Num").textContent = String(s.n);
}

function g3Finish(now){
  const s = g3;
  if(g3Needs(s.n) && !s.tapped) g3Miss("missed");
  if(!g3) return;
  s.showing = false; s.nextAt = now + 160;
}

function g3Tap(){
  const s = g3;
  if(!s || s.locked || !s.showing || s.tapped) return;
  s.tapped = true;
  if(g3Needs(s.n)) g3Hit(); else g3Miss("wrong");
}

function g3Hit(){
  const s = g3;
  s.lit++; s.streak++; s.misses = 0;
  gameBestSet("369", s.streak);
  gameMarkSeen("369");
  document.getElementById("g3Back").innerHTML = gameSvgLetter(GAME_LETTERS[s.lit - 1]);
  document.getElementById("g3Card").classList.add("up");
  gameBeep(GAME_NOTES[Math.min(s.lit, 5) - 1], 220, "sine", 0.12);
  g3View("Lit " + s.lit + " of 5.");
  if(s.lit >= GAME_LETTERS.length) g3Win();
}

function g3Miss(kind){
  const s = g3, r = G3_ROUNDS[s.round];
  s.misses++;
  gameBeep(196, 180, "triangle", 0.06);
  const card = document.getElementById("g3Card");
  card.classList.remove("g3-miss"); void card.offsetWidth; card.classList.add("g3-miss");
  let say = kind === "wrong" ? "Not that one." : "That one had a 3, 6 or 9.";
  if(r.lose){ s.lit = Math.max(0, s.lit - r.lose); s.streak = 0; }
  if(s.round >= 2 && s.misses >= 2){            // two misses in a row: ease back, never punish
    s.round--; s.misses = 0; say = "Easing back to " + G3_ROUNDS[s.round].name + ".";
  }
  g3View(say);
}

function g3Win(){
  const s = g3;
  s.locked = true;
  gameRun.el.classList.add("game-win");
  [523, 659, 784].forEach((f, i)=> setTimeout(()=> gameBeep(f, 600, "sine", 0.09), i * 140));
  const next = Math.min(s.round + 1, G3_ROUNDS.length - 1);
  g3View("ON369 is lit. Next: " + G3_ROUNDS[next].name + ".");
  gameLater(()=>{
    gameRun.el.classList.remove("game-win");
    s.round = next; s.lit = 0; s.locked = false; s.showing = false; s.nextAt = gameNow() + 700;
    document.getElementById("g3Card").classList.remove("up");
    g3View("Round " + (s.round + 1) + ", " + G3_ROUNDS[s.round].name + ".");
  }, 1700);
}

function g3View(say){
  const s = g3;
  gameLevelClass(s.round + 1);
  gameSetWord(s.body, s.lit);
  gameTitle("Round " + (s.round + 1) + " \u00B7 " + G3_ROUNDS[s.round].name);
  gameBestText("Best " + gameBest("369"));
  document.getElementById("g3Hint").hidden = gameSeen("369");
  if(say) gameSay(say);
}

gameRegister({ id:"369", name:"369", blurb:"Tap when a number has a 3, 6 or 9.", bestLabel:(n)=> n ? "Best streak " + n : "Not played yet", start:g3Start });
