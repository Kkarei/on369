"use strict";

function uid(){ return Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4); }


/* ---------- ITEM MODEL ----------
   Every webtop object shares one base shape; type-specific subclasses add
   only what's unique to them. Adding a future type (Note, Widget, File)
   means one new small class + one registry entry — nothing else in the
   app needs to change to accommodate it.

   Field note: the base model's "Name" concept is implemented as `label`
   here (matching every existing call site — rename, search, ARIA labels,
   the .icon-label DOM node) rather than renamed to `name`, to avoid a
   pure-cosmetic rename across ~20 locations on top of an already
   substantial storage-layer change. "Icon" isn't a stored field — glyphs
   are derived from type+color+url/appId (see glyphFor) rather than
   uploaded, so there's nothing to persist there yet. */
class WebtopItem{
  constructor(opts){
    opts = opts || {};
    this.id = safeId(opts.id) || uid();
    this.label = (typeof opts.label === "string" && opts.label) ? opts.label.slice(0, 200) : "Untitled";
    this.color = safeColor(opts.color, COLORS[0]);
    this.x = safeNum(opts.x, 0);
    this.y = safeNum(opts.y, 0);
    this.parentId = safeId(opts.parentId) || null;
    this.createdAt = opts.createdAt || Date.now();
    this.modifiedAt = opts.modifiedAt || this.createdAt;
    this.metadata = (opts.metadata && typeof opts.metadata === "object" && !Array.isArray(opts.metadata)) ? cleanJson(opts.metadata) : {};
    this.space = safeId(opts.space) || undefined;      // which webtop a top-level item lives on (see webtops.js)
    this.tags = Array.isArray(opts.tags) ? opts.tags.filter(t=> typeof t === "string").slice(0, 50) : [];
    this.visible = opts.visible !== false;
  }
}

class BookmarkItem extends WebtopItem{
  constructor(opts){ super(opts); this.type = "bookmark"; this.url = safeItemUrl(opts.url); }
}

class FolderItem extends WebtopItem{
  constructor(opts){ super(opts); this.type = "folder"; }
}

class AppItem extends WebtopItem{
  constructor(opts){ super(opts); this.type = "app"; this.appId = safeId(opts.appId) || opts.appId && String(opts.appId).replace(/[^\w-]/g, "").slice(0, 40) || undefined; }
}

// A URL-based "app" — distinct from AppItem (which points at a built-in
// APP_REGISTRY entry like Calculator). This is what "Add web app" creates:
// a site the person points at directly, upgraded with its real manifest
// icon/name/color when that's fetchable. New type, zero changes to any
// existing class — exactly what the base model was built to allow.
class WebAppItem extends WebtopItem{
  constructor(opts){
    super(opts);
    this.type = "webapp";
    this.url = safeItemUrl(opts.url);
    this.manifestIcon = safeItemUrl(opts.manifestIcon) || null;   // resolved absolute URL of the app's real icon, once found
    this.themeColor = isSafeColor(opts.themeColor) ? opts.themeColor : null;        // from the manifest, if present
  }
}

// A free-floating, named, colored, translucent panel that holds other items
// (children point at it via parentId). Not part of the root icon grid.
// Board tiles from saved data: only plain tiles with sensible numbers.
function cleanTiles(list){
  if(!Array.isArray(list)) return [];
  return list.slice(0, 200).filter(t=> t && typeof t === "object" && typeof t.type === "string").map(t=>({
    id: safeId(t.id) || uid(), type: t.type.replace(/[^\w-]/g, "").slice(0, 40),
    col: Math.round(clampNum(t.col, 0, 200, 0)), row: Math.round(clampNum(t.row, 0, 500, 0)),
    w: Math.round(clampNum(t.w, 1, 50, 2)), h: Math.round(clampNum(t.h, 1, 50, 2)),
    p: (t.p && typeof t.p === "object" && !Array.isArray(t.p)) ? cleanJson(t.p) : {}
  }));
}

class WidgetItem extends WebtopItem{
  constructor(o){
    super(o); this.type = "widget"; o = o || {};
    this.wx = clampNum(o.wx, -5000, 20000, 40); this.wy = clampNum(o.wy, -5000, 20000, 140);
    this.pw = clampNum(o.pw, 40, 5000, 340); this.ph = clampNum(o.ph, 40, 5000, 260);
    this.opacity = clampNum(o.opacity, 0, 1, 0.35); this.blur = o.blur !== false; this.collapsed = !!o.collapsed;
    this.kind = ["clock", "calendar", "board", "recents", "tile"].includes(o.kind) ? o.kind : "group";   // "group" (a Shelf) holds icons; "clock" and "calendar" show their own content
    this.calStyle = o.calStyle || "month"; this.weekStartMon = !!o.weekStartMon;
    this.embedded = !!o.embedded;      // a shelf that lives inside a board tile (drawn there, not on its own)
    this.cols = Math.round(clampNum(o.cols, 1, 24, 8)); this.tiles = cleanTiles(o.tiles); this.tstyle = (o.tstyle && typeof o.tstyle === "object" && !Array.isArray(o.tstyle)) ? cleanJson(o.tstyle) : {};   // boards
    this.clockStyle = typeof o.clockStyle === "string" ? o.clockStyle.slice(0, 30) : "poster"; this.accent = isSafeColor(o.accent) ? o.accent : "";
    this.showSeconds = !!o.showSeconds; this.showDate = o.showDate !== false;
    this.tileType = typeof o.tileType === "string" ? o.tileType.replace(/[^\w-]/g, "").slice(0, 40) : "";                                           // kind "tile": which board tile type it shows
    this.tileProps = o.tileProps && typeof o.tileProps === "object" && !Array.isArray(o.tileProps) ? cleanJson(o.tileProps) : null;
    this.autoFlow = !!o.autoFlow;      // an embedded shelf whose icons are packed in reading order and centred (starter templates)
    this.recentsMode = o.recentsMode === "recent" ? "recent" : "frequent"; this.recentsCount = o.recentsCount || 8;   // "Most used" shelf
  }
}

const ITEM_CLASSES = { bookmark: BookmarkItem, folder: FolderItem, app: AppItem, webapp: WebAppItem, widget: WidgetItem };

function createItem(type, opts){
  const Ctor = ITEM_CLASSES[type];
  if(!Ctor){ console.warn("on369: unknown item type, skipping:", type); return null; }
  return new Ctor(opts || {});
}

