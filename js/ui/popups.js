"use strict";

/* ============ DRAGGABLE POPUPS ============
   Settings panels can be dragged by their header, so you can move one out of the way
   and watch your changes happen on the clock, widget or webtop underneath. */
function clampPop(pop){
  if(!pop.style.left) return;
  const r = pop.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - r.width - 8)) + "px";
  pop.style.top = Math.max(8, Math.min(r.top, window.innerHeight - 48)) + "px";
}
function makePopDraggable(pop, handle){
  handle.addEventListener("pointerdown", (e)=>{
    if(e.target.closest(".pop-close") || e.button > 0) return;
    e.preventDefault();
    const r = pop.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
    pop.style.left = r.left + "px"; pop.style.top = r.top + "px"; pop.style.right = "auto"; pop.style.bottom = "auto";
    pop.classList.add("moving");
    const mv = (ev)=>{
      pop.style.left = Math.max(8, Math.min(ev.clientX - ox, window.innerWidth - pop.offsetWidth - 8)) + "px";
      pop.style.top = Math.max(8, Math.min(ev.clientY - oy, window.innerHeight - 48)) + "px";
    };
    const up = ()=>{ pop.classList.remove("moving"); document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); };
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up);
  });
}

// Shows a widget's settings panel next to the widget (not on top of it), with a title bar
// to drag it by and a close button. It stays open while you work on that widget.
function showWidgetPop(pop, w, title, x, y){
  const head = document.createElement("div"); head.className = "pop-head"; head.title = "Drag to move";
  const t = document.createElement("span"); t.textContent = title;
  const close = document.createElement("span"); close.className = "pop-close"; close.textContent = "\u00d7"; close.title = "Close";
  close.addEventListener("click", closeWidgetPop);
  head.append(t, close); pop.prepend(head);
  if(state.webtops.length > 1){
    const lab = document.createElement("label"); lab.append(document.createTextNode("Webtop"));
    const sel = document.createElement("select");
    state.webtops.forEach(wt=>{ const o = document.createElement("option"); o.value = wt.id; o.textContent = `${wt.icon} ${wt.name}`; sel.appendChild(o); });
    sel.value = w.space || state.activeWebtop;
    sel.addEventListener("change", ()=>{ w.space = sel.value; closeWidgetPop(); save(); render(); });
    lab.appendChild(sel); pop.appendChild(lab);
  }
  document.body.appendChild(pop);
  const el = gridLayer.querySelector(`.widget[data-id="${w.id}"]`);
  const pw = pop.offsetWidth, ph = pop.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  let left = x, top = y;
  if(el){
    const r = el.getBoundingClientRect();
    top = Math.min(Math.max(8, r.top), vh - ph - 8);
    if(r.right + 12 + pw <= vw - 8) left = r.right + 12;
    else if(r.left - 12 - pw >= 8) left = r.left - 12 - pw;
    else{ left = Math.min(Math.max(8, r.left), vw - pw - 8); top = r.bottom + 12 + ph <= vh - 8 ? r.bottom + 12 : Math.max(8, r.top - 12 - ph); }
  }
  pop.style.left = Math.max(8, Math.min(left, vw - pw - 8)) + "px";
  pop.style.top = Math.max(8, Math.min(top, vh - ph - 8)) + "px";
  makePopDraggable(pop, head);
  setTimeout(()=> document.addEventListener("pointerdown", function away(e){
    if(pop.contains(e.target) || (e.target.closest && e.target.closest(`.widget[data-id="${w.id}"]`))) return;   // working on the widget itself keeps the panel open
    pop.remove(); document.removeEventListener("pointerdown", away);
  }), 0);
}

/* Runs once at startup (see main.js). */
function initUiPopups(){
  const sp = document.getElementById("settingsPop");
  makePopDraggable(sp, document.getElementById("settingsHead"));
  window.addEventListener("resize", ()=> clampPop(sp));
  // tabs: one section of settings at a time
  const tabs = Array.from(document.querySelectorAll("#settingsTabs .stab")), panes = Array.from(document.querySelectorAll("#settingsPop .spane"));
  const showTab = (name)=>{
    tabs.forEach(t=>{ const on = t.dataset.tab === name; t.classList.toggle("active", on); t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
    panes.forEach(p=>{ p.hidden = p.dataset.pane !== name; });
    clampPop(sp);
  };
  tabs.forEach((t, i)=>{
    t.addEventListener("click", ()=> showTab(t.dataset.tab));
    t.addEventListener("keydown", (e)=>{
      if(e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const nxt = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      showTab(nxt.dataset.tab); nxt.focus(); e.preventDefault();
    });
  });
  showTab("look");
  // (i) buttons: tap to show or hide a short explanation under the label; one open at a time
  sp.addEventListener("click", (e)=>{
    const b = e.target.closest(".info-btn");
    if(!b) return;
    const box = document.getElementById(b.getAttribute("aria-controls")), open = box && box.hidden;
    sp.querySelectorAll(".info-btn").forEach(x=>{ x.setAttribute("aria-expanded", "false"); const t = document.getElementById(x.getAttribute("aria-controls")); if(t) t.hidden = true; });
    if(box && open){ box.hidden = false; b.setAttribute("aria-expanded", "true"); }
    clampPop(sp);
  });
}
