"use strict";


/* ============ STATE ============ */
const STORAGE_KEY = "on369.state.v1"; // legacy single-blob format, read once for migration only

const COLORS = ["#7c9fff","#f2a65a","#6bd1a0","#ea6b83","#c792ea","#57c7d4"];

/* ---------- safe values ----------
   Anything that arrives from outside (an imported backup, cloud restore, a shared link) is untrusted: it may carry a
   "colour" that is really a piece of HTML, or an id with quotes in it. These helpers decide what is allowed; the item
   model (models/items.js) uses them for every item it creates, so bad values never reach the page. */
const SAFE_COLOR_RE = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const SAFE_ID_RE = /^[\w-]{1,40}$/;
function isSafeColor(c){ return typeof c === "string" && SAFE_COLOR_RE.test(c); }
function safeColor(c, fallback){ return isSafeColor(c) ? c : (fallback || COLORS[0]); }
function safeId(v){ return typeof v === "string" && SAFE_ID_RE.test(v) ? v : ""; }
// Only web addresses may be opened from an icon. Empty is allowed (a tab group has none).
function safeItemUrl(u){ return typeof u === "string" && (u === "" || /^https?:\/\//i.test(u)) ? u.slice(0, 2048) : ""; }
const safeNum = (v, d)=> typeof v === "number" && isFinite(v) ? v : (d || 0);
const clampNum = (v, lo, hi, d)=> Math.min(hi, Math.max(lo, safeNum(v, d)));
// A copy of saved data (plain objects, arrays, text, numbers, true/false) without keys that could tamper with objects
// (__proto__, constructor, prototype). Anything else, such as functions, is dropped.
function cleanJson(v, depth){
  depth = depth || 0;
  if(v === null || typeof v === "string" || typeof v === "boolean") return v;
  if(typeof v === "number") return isFinite(v) ? v : 0;
  if(depth > 12) return null;
  if(Array.isArray(v)) return v.slice(0, 2000).map(x=> cleanJson(x, depth + 1));
  if(typeof v === "object"){
    const out = {};
    Object.keys(v).slice(0, 500).forEach(k=>{ if(k === "__proto__" || k === "constructor" || k === "prototype") return; out[k] = cleanJson(v[k], depth + 1); });
    return out;
  }
  return null;
}

