"use strict";

/* ============ GAME: 369 ============
   A random number appears for a few seconds. Tap (click, Space or Enter) if it has a 3, 6 or 9 in it,
   and let the others pass. From level 5 letters are mixed in too, and the letters O and N (capital or small)
   count as well. A right tap flips the card and lights the next letter of the logo: O, N, 3, 6, 9.
   All five lit = the next level: the numbers get one digit longer (5 digits at level 1, up to 10) and faster.
   Levels 1-4 cannot be lost (a mistake only shakes the card). From level 5 a mistake takes a letter away and
   two in a row take you down a level. Short notes say what changed whenever the level goes up or down.
   Plain JavaScript; uses the frame in game.js. */

const G3_LETTER_LEVEL = 5;          // letters (and the O / N rule) start here
const G3_SAFE_DIGITS = "124578";    // no 0 (it looks like the letter O), no 3, 6 or 9
const G3_TRIGGER_DIGITS = "369";
const G3_SAFE_LETTERS = "abcdefghjkmpqrstuvwxyzABCDEFGHJKMPQRSTUVWXYZ";   // no O or N; no I, l (they look like 1)
const G3_TRIGGER_LETTERS = "ONon";
let g3 = null;                      // the running game, or null

function g3Level(n){
  const letters = n >= G3_LETTER_LEVEL;
  return {
    n,
    name: n <= 2 ? "Calm" : n <= 4 ? "Warm" : n <= 6 ? "Charged" : "Overload",
    stage: n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4,          // look of the screen (1 calm ... 4 intense)
    digits: Math.min(5 + n - 1, 10),                           // total characters shown
    letters: letters ? Math.min(2 + Math.floor((n - G3_LETTER_LEVEL) / 2), 4) : 0,
    ms: Math.max(1700, 3600 - 220 * (n - 1)) + (letters ? 500 : 0),
    lose: n >= G3_LETTER_LEVEL ? 1 : 0                        // mistakes only count from here
  };
}

function g3Rule(L){
  return L.letters ? "Tap for a 3, 6 or 9, or the letter O or N (big or small)." : "Tap if the number has a 3, 6 or 9.";
}

function g3Needs(text, withLetters){ return (withLetters ? /[369ONon]/ : /[369]/).test(text); }

function g3Pick(set){ return set.charAt(Math.floor(Math.random() * set.length)); }
function g3Case(c){ return Math.random() < 0.5 ? c.toUpperCase() : c.toLowerCase(); }

// A random string for this level. About half of them need a tap, so staying quiet is part of the game.
function g3Make(L){
  const total = L.digits, arr = [], isLetter = [];
  for(let i = 0; i < total; i++) isLetter.push(false);
  for(let placed = 0; placed < L.letters;){ const p = Math.floor(Math.random() * total); if(!isLetter[p]){ isLetter[p] = true; placed++; } }
  for(let i = 0; i < total; i++) arr.push(isLetter[i] ? g3Pick(G3_SAFE_LETTERS) : g3Pick(G3_SAFE_DIGITS));
  if(Math.random() < 0.5){                                     // make this one a "tap" string
    const triggers = Math.random() < 0.25 ? 2 : 1;
    for(let t = 0; t < triggers; t++){
      const q = isLetter.indexOf(true);
      if(q >= 0 && Math.random() < 0.4) arr[q] = g3Case(g3Pick(G3_TRIGGER_LETTERS));          // an O or N among the letters
      else{
        const p = Math.floor(Math.random() * total);
        arr[p] = isLetter[p] ? g3Case(g3Pick(G3_TRIGGER_LETTERS)) : g3Pick(G3_TRIGGER_DIGITS);
      }
    }
  }
  return arr.join("");
}

function g3Start(body, signal){
  const L1 = g3Level(1);
  body.innerHTML =
    '<div class="g3"><p class="g3-note" id="g3Note" aria-hidden="true"></p>' +
    '<div class="g3-card" id="g3Card"><div class="g3-in"><div class="g3-face g3-front"><span class="g3-num" id="g3Num">&nbsp;</span></div><div class="g3-face g3-back" id="g3Back"></div></div></div>' +
    '<div class="g3-bar" aria-hidden="true"><i id="g3Bar"></i></div>' +
    '<p class="game-hint g3-rule" id="g3Rule"></p></div>';
  g3 = { level:1, lit:0, streak:0, misses:0, text:"", force:"", nextAt: gameNow() + 900, numEnds:0, showing:false, tapped:false, locked:false, raf:0, paused:0, body };
  const s = g3;
  body.addEventListener("pointerdown", (e)=>{ if(e.target.closest("button")) return; e.preventDefault(); g3Tap(); }, { signal });
  gameRun.el.addEventListener("keydown", (e)=>{
    if((e.key === " " || e.key === "Enter") && !e.repeat && !(e.target.closest && e.target.closest("button"))){ e.preventDefault(); g3Tap(); }
  }, { signal });
  g3View("Level 1, Calm. " + g3Rule(L1) + " Let the others pass.");
  g3Note("Level 1. " + g3Rule(L1));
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
  const now = gameNow(), L = g3Level(s.level);
  if(!s.locked){
    if(!s.showing){ if(now >= s.nextAt) g3Next(now); }
    else{
      const bar = document.getElementById("g3Bar");
      if(bar) bar.style.transform = "scaleX(" + Math.max(0, Math.min(1, (s.numEnds - now) / L.ms)).toFixed(3) + ")";
      if(now >= s.numEnds) g3Finish(now);
    }
  }
  s.raf = requestAnimationFrame(g3Frame);
}

function g3Next(now){
  const s = g3, L = g3Level(s.level);
  s.text = s.force || g3Make(L); s.force = "";
  s.showing = true; s.tapped = false; s.numEnds = now + L.ms;
  document.getElementById("g3Card").classList.remove("up", "g3-miss");
  const num = document.getElementById("g3Num");
  num.textContent = s.text;
  document.getElementById("g3Card").style.setProperty("--d", String(Math.max(5, s.text.length)));
}

function g3Finish(now){
  const s = g3;
  if(g3Needs(s.text, g3Level(s.level).letters > 0) && !s.tapped) g3Miss("missed");
  if(!g3) return;
  s.showing = false; s.nextAt = now + 200;
}

function g3Tap(){
  const s = g3;
  if(!s || s.locked || !s.showing || s.tapped) return;
  s.tapped = true;
  if(g3Needs(s.text, g3Level(s.level).letters > 0)) g3Hit(); else g3Miss("wrong");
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
  const s = g3, L = g3Level(s.level);
  s.misses++;
  gameBeep(196, 180, "triangle", 0.06);
  const card = document.getElementById("g3Card");
  card.classList.remove("g3-miss"); void card.offsetWidth; card.classList.add("g3-miss");
  if(L.lose){ s.lit = Math.max(0, s.lit - L.lose); s.streak = 0; }
  if(L.lose && s.misses >= 2 && s.level > 1){                   // two misses in a row: down a level, never punish
    s.level--; s.misses = 0; s.lit = 0;
    const N = g3Level(s.level);
    const note = "Level down: back to level " + s.level + ". " + (L.letters && !N.letters ? "No letters for now. " : "") + "Take your time.";
    g3View(note); g3Note(note);
    return;
  }
  g3View(kind === "wrong" ? "Not that one." : "That one needed a tap.");
}

function g3Win(){
  const s = g3;
  s.locked = true;
  gameRun.el.classList.add("game-win");
  [523, 659, 784].forEach((f, i)=> setTimeout(()=> gameBeep(f, 600, "sine", 0.09), i * 140));
  g3View("ON369 is lit. Level up!");
  gameLater(()=>{
    gameRun.el.classList.remove("game-win");
    const prev = g3Level(s.level);
    s.level++; s.lit = 0; s.locked = false; s.showing = false; s.nextAt = gameNow() + 700;
    document.getElementById("g3Card").classList.remove("up");
    const L = g3Level(s.level);
    let note = "Level up! Level " + s.level + ". ";
    if(L.letters && !prev.letters) note += "New: letters are mixed in. Also tap for the letter O or N, big or small.";
    else if(L.digits > prev.digits) note += "Numbers now have " + L.digits + " characters.";
    else note += "A little faster.";
    g3View(note); g3Note(note);
  }, 1700);
}

function g3Note(text){
  const el = document.getElementById("g3Note");
  if(!el) return;
  el.textContent = text; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  gameLater(()=>{ const n = document.getElementById("g3Note"); if(n) n.classList.remove("show"); }, 5000);
}

function g3View(say){
  const s = g3, L = g3Level(s.level);
  gameLevelClass(L.stage);
  gameSetLogo(s.lit);
  gameTitle("Level " + s.level + " \u00B7 " + L.name);
  gameBestText("Best " + gameBest("369"));
  document.getElementById("g3Rule").textContent = g3Rule(L);
  if(say) gameSay(say);
}

function g3HowTo(){
  const L = g3Level(g3 ? g3.level : 1);
  const lines = [
    "A random string of numbers appears for a few seconds.",
    L.letters ? "Tap (click, or press Space) if it has a 3, 6 or 9, or the letter O or N, big or small."
              : "Tap (click, or press Space) if it has a 3, 6 or 9 anywhere in it.",
    "If it has none of those, do not tap. Let it pass.",
    "Each right tap flips the card and lights a letter of the logo: O, N, 3, 6, 9. Light all five to level up.",
    "Each level makes the numbers one digit longer and a little faster. From level " + G3_LETTER_LEVEL + " letters are mixed in too.",
    "Levels 1 to 4 cannot be lost. After that a mistake takes a letter away, and two in a row take you down a level."
  ];
  return { title: "How to play 369", lines };
}

gameRegister({ id:"369", name:"369", blurb:"Spot a 3, 6 or 9 in the number.", bestLabel:(n)=> n ? "Best streak " + n : "Not played yet", start:g3Start, howTo:g3HowTo });
