"use strict";

/* ============ SELECTION ============ */
// The icon you last plain-clicked (or Ctrl-clicked): the starting point for Shift-click ranges.
let selectionAnchor = null;

// Shift-click: select everything between the anchor and the clicked icon, in reading
// order (left to right, top to bottom) within the same folder, widget or webtop.
// With Ctrl held too, the range is added to what is already selected.
function selectRange(targetId, parentId, additive){
  const order = childrenOf(parentId).slice().sort((a, b)=> a.y - b.y || a.x - b.x).map(i=> i.id);
  const to = order.indexOf(targetId);
  if(to < 0) return;
  const from = selectionAnchor && selectionAnchor.parentId === parentId ? order.indexOf(selectionAnchor.id) : -1;
  if(from < 0){
    selectionAnchor = { id: targetId, parentId };
    selected = new Set(additive ? [...selected, targetId] : [targetId]);
  }else{
    const range = order.slice(Math.min(from, to), Math.max(from, to) + 1);
    selected = new Set(additive ? [...selected, ...range] : range);
  }
  updateSelectionClasses();
}

function clearSelection(){ selected.clear(); render(); }


function selectOnly(id){ selected = new Set([id]); render(); }


// Non-destructive selection update: toggles .selected on whatever icon
// elements already exist, without tearing any of them down and rebuilding
// — unlike render()/selectOnly(), which remove and recreate every icon
// node. Needed specifically where a selection change happens mid-gesture
// (see wireIconEvents' pointerdown): destroying the very element a drag
// is about to manipulate makes the drag continue against a detached,
// invisible clone until the next real render on release.
function updateSelectionClasses(){
  document.querySelectorAll(".icon").forEach(el=>{
    const isSel = selected.has(el.dataset.id);
    el.classList.toggle("selected", isSel);
    const check = el.querySelector(".select-check");
    if(check) check.classList.toggle("checked", isSel);
  });
  if(multiSelectMode) updateStatusBar();
}


// Single source of truth for the status bar text: what it shows depends
// on whether multi-select mode is active, not just which container is
// being rendered. Called from render() (full rebuild) and from
// updateSelectionClasses() (mid-gesture, no rebuild) so both paths agree.
// What is on the current webtop, counted the way you see it:
//  items   = apps, bookmarks and folders: loose on the webtop, or inside a shelf (a shelf widget, or a shelf tile in a board)
//  widgets = every widget (clock, calendar, to-do list, app widget...) and every tile of a board (a shelf counts as one)
// Things inside a folder, and things on other webtops, are not counted.
function webtopCounts(){
  const mine = state.icons.filter(w=> w.type === "widget" && inSpace(w));
  const ids = new Set(mine.map(w=> w.id));
  const items = state.icons.filter(i=> i.type !== "widget" && ((i.parentId === null && inSpace(i)) || ids.has(i.parentId))).length;
  const widgets = mine.reduce((n, w)=> n + (w.kind === "board" ? (w.tiles || []).length : w.embedded ? 0 : 1), 0);
  return { items, widgets };
}
function webtopStatusText(c){
  const it = `${c.items} item${c.items === 1 ? "" : "s"}`, wd = `${c.widgets} widget${c.widgets === 1 ? "" : "s"}`;
  return (c.items && c.widgets ? `${it} \u00B7 ${wd}` : c.widgets ? wd : it) + " on webtop";
}
function updateStatusBar(){
  if(multiSelectMode){
    statusEl.textContent = `${selected.size} selected`;
  }else{
    statusEl.textContent = webtopStatusText(webtopCounts());
  }
}


function toggleMultiSelect(){
  multiSelectMode = !multiSelectMode;
  if(!multiSelectMode) selected.clear();
  render();
}


function selectAllInContext(parentId){
  selected = new Set(childrenOf(parentId).map(i=>i.id));
  updateSelectionClasses();
}

function deselectAll(){
  selected.clear();
  updateSelectionClasses();
}

function invertSelectionInContext(parentId){
  const allIds = childrenOf(parentId).map(i=>i.id);
  selected = new Set(allIds.filter(id => !selected.has(id)));
  updateSelectionClasses();
}

