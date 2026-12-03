"use strict";

/* ============ APP WIDGETS ============
   Widgets made for web apps from the catalog (js/data/app-catalog.js). Each one works as a board tile AND as a free-floating
   widget, and is listed in the right-click menu under  Add widget > App widgets  (grouped by topic).

   Two kinds, both without any server of ours:
   1. EMBEDS ("embed"): the app's own official embed, shown in an iframe (YouTube, Spotify, Lichess, Desmos, Figma...).
      You paste the app's normal link and we turn it into the embed address. Only the exact hosts listed in each
      provider below are ever used, so a pasted link can't point the frame anywhere else. The frame is sandboxed.
   2. DATA widgets ("data"): we read the app's public data straight from your browser and draw it ourselves
      (Wikipedia, GitHub, DEV, Chess.com daily puzzle, Binance prices, currency rates).
   Embeds can't load inside the browser extension (the apps refuse that), so there they say so.
   Like the TradingView tile, the iframe lives in #tvLayer, outside the board, so a redraw of the board doesn't reload
   (and restart) a playing video; see market-tiles.js. */

/* ---------- helpers ---------- */
function awUrl(s){ try{ const u = new URL(String(s || "").trim()); return (u.protocol === "https:" || u.protocol === "http:") ? u : null; }catch(_){ return null; } }
const awHost = (u, ...hosts)=> !!u && hosts.some(h=> u.hostname === h || u.hostname.endsWith("." + h));
// People paste either a link or the whole <iframe ...> code; take the address out of the code.
function awSrcOf(text){ const t = String(text || "").trim(), m = /<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i.exec(t); return m ? m[1].replace(/&amp;/g, "&") : t; }
const awInExtension = ()=> /^(chrome|moz|safari-web)-extension:$/.test(location.protocol);
const awDark = ()=> { try{ return tvIsDark(); }catch(_){ return true; } };
const awId = (re, s)=> { const m = re.exec(s); return m ? m[1] : ""; };

/* ---------- embed providers: link or settings in, embed address out (null = not a usable link) ---------- */
const AW_SPOTIFY_RE = /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(playlist|album|track|artist|show|episode)\/([A-Za-z0-9]{10,30})/;
const AW_PHET = [["projectile-motion", "Projectile motion"], ["circuit-construction-kit-dc", "Circuits (DC)"], ["build-an-atom", "Build an atom"], ["ph-scale", "pH scale"],
  ["gravity-and-orbits", "Gravity and orbits"], ["states-of-matter", "States of matter"], ["forces-and-motion-basics", "Forces and motion"],
  ["energy-forms-and-changes", "Energy forms and changes"], ["wave-on-a-string", "Wave on a string"], ["balancing-act", "Balancing act"]];

const AW_SRC = {
  youtube(p){
    const u = awUrl(awSrcOf(p.link)); if(!awHost(u, "youtube.com", "youtu.be", "youtube-nocookie.com")) return null;
    const base = "https://www.youtube-nocookie.com/embed/", ok = /^[\w-]{6,20}$/;
    const list = u.searchParams.get("list"), okList = list && /^[\w-]{10,60}$/.test(list);
    const channel = awId(/^\/channel\/(UC[\w-]{20,24})/, u.pathname) || u.searchParams.get("channel");
    if(channel && /^UC[\w-]{20,24}$/.test(channel)) return base + "live_stream?channel=" + channel;
    let id = u.searchParams.get("v");
    if(u.hostname === "youtu.be") id = u.pathname.slice(1);
    else{ const m = /^\/(?:embed|shorts|live|v)\/([\w-]{6,20})/.exec(u.pathname); if(m && !/^(videoseries|live_stream)$/.test(m[1])) id = id || m[1]; }
    if(id && ok.test(id)) return base + id + (okList ? "?list=" + list : "");
    if(okList) return base + "videoseries?list=" + list;
    return null;
  },
  spotify(p){
    const u = awUrl(awSrcOf(p.link)); if(!awHost(u, "spotify.com")) return null;
    const m = AW_SPOTIFY_RE.exec(u.pathname); return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null;
  },
  soundcloud(p){
    const u = awUrl(awSrcOf(p.link)); if(!awHost(u, "soundcloud.com") || u.pathname.length < 3) return null;
    return "https://w.soundcloud.com/player/?url=" + encodeURIComponent(u.origin + u.pathname) + "&color=%23ff5500&auto_play=false&hide_related=true&show_comments=false";
  },
  twitch(p){
    let ch = String(p.channel || "").trim(); const u = awUrl(ch);
    if(u){ if(!awHost(u, "twitch.tv")) return null; ch = u.pathname.split("/").filter(Boolean)[0] || ""; }
    if(!/^[A-Za-z0-9_]{3,25}$/.test(ch) || !location.hostname) return null;
    return `https://player.twitch.tv/?channel=${ch}&parent=${encodeURIComponent(location.hostname)}&muted=true&autoplay=false`;     // Twitch only plays inside the site named in "parent"
  },
  lichess(p){ return `https://lichess.org/${p.mode === "puzzle" ? "training" : "tv"}/frame?theme=brown&bg=${awDark() ? "dark" : "light"}`; },
  gcal(p){
    const raw = awSrcOf(p.cal), u = awUrl(raw);
    if(u){ return awHost(u, "google.com") && u.pathname.startsWith("/calendar/embed") ? u.href : null; }
    const id = String(raw || "").trim(); if(!/^[^\s<>"']{3,200}@[^\s<>"']{3,200}$|^[^\s<>"']{3,200}#[^\s<>"']{3,200}$/.test(id)) return null;
    let tz = ""; try{ tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; }catch(_){}
    return "https://calendar.google.com/calendar/embed?mode=AGENDA&showTitle=0&showPrint=0&showTabs=0&showCalendars=0&showTz=0" + (tz ? "&ctz=" + encodeURIComponent(tz) : "") + "&src=" + encodeURIComponent(id);
  },
  gfiles(p){
    const u = awUrl(awSrcOf(p.link)); if(!awHost(u, "google.com")) return null;
    const pub = /^\/(document|spreadsheets|presentation)\/d\/e\/([\w-]{10,200})\//.exec(u.pathname);
    if(u.hostname === "docs.google.com" && pub){
      const base = `https://docs.google.com/${pub[1]}/d/e/${pub[2]}/`;
      return pub[1] === "document" ? base + "pub?embedded=true" : pub[1] === "spreadsheets" ? base + "pubhtml?widget=true&headers=false" : base + "embed?start=false&loop=false&delayms=3000";
    }
    const own = /^\/(document|spreadsheets|presentation)\/d\/([\w-]{10,200})(?:\/|$)/.exec(u.pathname);
    if(u.hostname === "docs.google.com" && own) return `https://docs.google.com/${own[1]}/d/${own[2]}/preview`;       // for people who can open the file
    const folder = /^\/drive\/(?:u\/\d+\/)?folders\/([\w-]{10,100})/.exec(u.pathname);
    if(u.hostname === "drive.google.com" && folder) return "https://drive.google.com/embeddedfolderview?id=" + folder[1] + "#grid";
    return null;
  },
  gmaps(p){
    const u = awUrl(awSrcOf(p.link));
    return awHost(u, "google.com") && u.pathname.startsWith("/maps/embed") ? u.href : null;       // Google Maps: Share > Embed a map
  },
  desmos(p){
    const u = awUrl(p.link);
    if(u){ const id = awHost(u, "desmos.com") ? awId(/^\/calculator\/([a-z0-9]{6,30})/i, u.pathname) : ""; return id ? `https://www.desmos.com/calculator/${id}?embed` : null; }
    return p.kind === "scientific" ? "https://www.desmos.com/scientific" : p.kind === "basic" ? "https://www.desmos.com/fourfunction" : "https://www.desmos.com/calculator";
  },
  geogebra(p){
    const u = awUrl(awSrcOf(p.link)); if(!awHost(u, "geogebra.org")) return null;
    const id = awId(/^\/(?:m|material\/iframe\/id)\/([A-Za-z0-9]{3,30})/, u.pathname); if(!id) return null;
    return `https://www.geogebra.org/material/iframe/id/${id}/width/800/height/600/border/888888/sfsb/true/smb/false/stb/false/stbh/false/ai/false/asb/false/sri/true/rc/false/ld/false/sdz/false/ctl/false`;
  },
  phet(p){ const sim = AW_PHET.some(s=> s[0] === p.sim) ? p.sim : AW_PHET[0][0]; return `https://phet.colorado.edu/sims/html/${sim}/latest/${sim}_en.html`; },
  codedemo(p){
    const u = awUrl(awSrcOf(p.link)); if(!u) return null;
    if(awHost(u, "codepen.io")){ const m = /^\/([\w-]+)\/(?:pen|full|details|embed|debug)\/([\w-]{4,20})/.exec(u.pathname); return m ? `https://codepen.io/${m[1]}/embed/${m[2]}?default-tab=result` : null; }
    if(awHost(u, "jsfiddle.net")){ const m = /^\/((?:[\w-]+\/)?[\w-]{4,12})(?:\/\d+)?\//.exec(u.pathname + "/"); return m ? `https://jsfiddle.net/${m[1]}/embedded/result/` : null; }
    if(awHost(u, "stackblitz.com")){ const m = /^\/(edit\/[\w-]{3,80}|github\/[\w.-]+\/[\w.-]+)/.exec(u.pathname); return m ? `https://stackblitz.com/${m[1]}?embed=1&view=preview` : null; }
    if(awHost(u, "replit.com")){ const m = /^\/(@[\w-]+\/[\w-]+)/.exec(u.pathname); return m ? `https://replit.com/${m[1]}?embed=true` : null; }
    return null;
  },
  figma(p){ const u = awUrl(awSrcOf(p.link)); return awHost(u, "figma.com") && /^\/(file|design|proto|board|slides)\//.test(u.pathname) ? "https://www.figma.com/embed?embed_host=on369&url=" + encodeURIComponent(u.origin + u.pathname + u.search) : null; },
  canva(p){ const u = awUrl(awSrcOf(p.link)); const m = awHost(u, "canva.com") ? /^\/design\/([\w-]{6,30})\/([\w-]{6,40})\//.exec(u.pathname) : null; return m ? `https://www.canva.com/design/${m[1]}/${m[2]}/view?embed` : null; },
  photopea(){ return "https://www.photopea.com"; },
  discord(p){ const id = String(p.server || "").trim(); return /^\d{15,22}$/.test(id) ? `https://discord.com/widget?id=${id}&theme=${awDark() ? "dark" : "light"}` : null; }
};

/* ---------- the catalogue of widgets ----------
   id        tile type is "app-" + id
   app       the catalog web app it belongs to (js/data/app-catalog.js)
   group     where it sits in the Add widget > App widgets menu
   setup     true = needs a link or name from you first, so its settings open straight after adding
   props     starting settings        fields    what the settings pop-up shows                                  */
const APP_WIDGET_GROUPS = ["Media", "Games", "Learn", "Code", "Design", "Google", "Finance", "Chat"];
const APP_WIDGETS = [
  { id:"youtube", app:"youtube", group:"Media", name:"YouTube", icon:"\u25B6\uFE0F", color:"#ff0033", desc:"A video, playlist or live stream", w:3, h:3, size:[380, 260], kind:"embed",
    props:{ link:"https://www.youtube.com/watch?v=jfKfPfyJRdk" }, fields:[{ k:"link", t:"text", l:"Video, playlist or channel link", max:300 }],
    hint:"Paste a YouTube video, playlist or channel link in this widget's settings.", note:"This widget loads YouTube's player (the privacy-enhanced version), so YouTube can see that you opened it." },
  { id:"spotify", app:"spotify", group:"Media", name:"Spotify", icon:"\u{1F3A7}", color:"#1db954", desc:"A playlist, album, podcast or track", w:3, h:3, size:[360, 360], kind:"embed",
    props:{ link:"https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ" }, fields:[{ k:"link", t:"text", l:"Spotify link (playlist, album, track, show...)", max:300 }],
    hint:"Paste a Spotify link in this widget's settings (open Spotify, Share, Copy link).", note:"Plays 30-second previews unless you are signed in to Spotify in this browser. Spotify can see that you opened it." },
  { id:"soundcloud", app:"soundcloud", group:"Media", name:"SoundCloud", icon:"\u2601\uFE0F", color:"#ff5500", desc:"A track or set", w:3, h:2, size:[380, 200], kind:"embed", setup:true,
    props:{ link:"" }, fields:[{ k:"link", t:"text", l:"SoundCloud track or set link", max:300 }], hint:"Paste a SoundCloud track or set link in this widget's settings.", note:"SoundCloud can see that you opened this widget." },
  { id:"twitch", app:"twitch", group:"Media", name:"Twitch", icon:"\u{1F4FA}", color:"#9146ff", desc:"A live channel (website only)", w:3, h:3, size:[400, 260], kind:"embed", setup:true,
    props:{ channel:"" }, fields:[{ k:"channel", t:"text", l:"Channel name (or its Twitch link)", max:120 }], hint:"Type a Twitch channel name in this widget's settings.",
    note:"Twitch only plays inside the website it was set up for, so this widget works on on369.top and not in the browser extension." },
  { id:"lichess", app:"lichess", group:"Games", name:"Lichess", icon:"\u265E", color:"#8a6d3b", desc:"Live top game or the daily puzzle", w:3, h:5, size:[360, 440], kind:"embed",
    props:{ mode:"tv" }, fields:[{ k:"mode", t:"select", l:"Show", opts:()=> [["tv", "Lichess TV (top live game)"], ["puzzle", "Daily puzzle"]] }], note:"Lichess's own embed. Lichess can see that you opened it." },
  { id:"chesscom", app:"chesscom", group:"Games", name:"Chess.com puzzle", icon:"\u265F\uFE0F", color:"#769656", desc:"The daily puzzle (needs internet)", w:3, h:4, size:[300, 360], kind:"data",
    props:{}, fields:[], note:"Read from Chess.com's public data service. Click the puzzle to solve it on Chess.com." },
  { id:"wikipedia", app:"wikipedia", group:"Learn", name:"Wikipedia", icon:"\u{1F4D6}", color:"#9aa5b1", desc:"Featured article, on this day, or a random page (needs internet)", w:3, h:3, size:[340, 340], kind:"data",
    props:{ mode:"today" }, fields:[{ k:"mode", t:"select", l:"Show", opts:()=> [["today", "Today's featured article"], ["onthisday", "On this day in history"], ["random", "A random article"]] }],
    note:"Read from Wikipedia's public service (English). Text is from Wikipedia, under CC BY-SA." },
  { id:"desmos", app:"desmos", group:"Learn", name:"Desmos", icon:"\u{1F4C9}", color:"#2ca24f", desc:"A graphing, scientific or basic calculator", w:3, h:4, size:[420, 380], kind:"embed",
    props:{ kind:"graphing", link:"" }, fields:[{ k:"kind", t:"select", l:"Calculator", opts:()=> [["graphing", "Graphing"], ["scientific", "Scientific"], ["basic", "Basic"]] }, { k:"link", t:"text", l:"Or a shared Desmos graph link (optional)", max:200 }],
    hint:"That doesn't look like a Desmos graph link.", note:"Desmos's own calculators. Desmos can see that you opened this widget." },
  { id:"geogebra", app:"geogebra", group:"Learn", name:"GeoGebra", icon:"\u{1F4D0}", color:"#6557d2", desc:"A GeoGebra activity from its link", w:3, h:4, size:[420, 380], kind:"embed", setup:true,
    props:{ link:"" }, fields:[{ k:"link", t:"text", l:"GeoGebra material link (geogebra.org/m/...)", max:200 }], hint:"Paste a GeoGebra material link (geogebra.org/m/...) in this widget's settings.", note:"GeoGebra can see that you opened this widget." },
  { id:"phet", app:"phet", group:"Learn", name:"PhET", icon:"\u{1F52C}", color:"#f5a623", desc:"An interactive science simulation", w:3, h:4, size:[440, 380], kind:"embed",
    props:{ sim:"projectile-motion" }, fields:[{ k:"sim", t:"select", l:"Simulation", opts:()=> AW_PHET }],
    caption:"Simulation by PhET Interactive Simulations, University of Colorado Boulder, CC-BY-4.0", note:"PhET simulations are free for non-commercial educational use (CC BY 4.0). PhET can see that you opened this widget." },
  { id:"github", app:"github", group:"Code", name:"GitHub", icon:"\u{1F431}", color:"#8b949e", desc:"Stars, forks and activity of repositories (needs internet)", w:3, h:3, size:[340, 300], kind:"data",
    props:{ repos:"microsoft/vscode, facebook/react, torvalds/linux" }, fields:[{ k:"repos", t:"text", l:"Repositories, e.g. owner/name, owner/name (up to 5)", max:200 }],
    note:"Read from GitHub's public service, which allows about 60 requests an hour per network, so figures are kept for 30 minutes." },
  { id:"devto", app:"devto", group:"Code", name:"DEV", icon:"\u{1F4DD}", color:"#3b49df", desc:"Top or latest DEV Community articles (needs internet)", w:3, h:3, size:[340, 340], kind:"data",
    props:{ mode:"top", tag:"" }, fields:[{ k:"mode", t:"select", l:"Show", opts:()=> [["top", "Top this week"], ["latest", "Latest"]] }, { k:"tag", t:"text", l:"Only this tag (optional, e.g. javascript)", max:30 }],
    note:"Read from the public DEV Community service." },
  { id:"codedemo", app:"codepen", group:"Code", name:"Code demo", icon:"\u{1F9EA}", color:"#47cf73", desc:"A CodePen, JSFiddle, StackBlitz or Replit project", w:3, h:4, size:[420, 340], kind:"embed", setup:true,
    props:{ link:"" }, fields:[{ k:"link", t:"text", l:"Project link (CodePen, JSFiddle, StackBlitz or Replit)", max:300 }], hint:"Paste a CodePen, JSFiddle, StackBlitz or Replit project link in this widget's settings.",
    note:"Runs the project's own page inside the frame, so only use links you trust." },
  { id:"figma", app:"figma", group:"Design", name:"Figma", icon:"\u{1F3A8}", color:"#a259ff", desc:"A Figma file or prototype you can view", w:3, h:4, size:[440, 340], kind:"embed", setup:true,
    props:{ link:"" }, fields:[{ k:"link", t:"text", l:"Figma file or prototype link", max:300 }], hint:"Paste a Figma file or prototype link in this widget's settings.", note:"Figma shows it only if the file's sharing allows you to view it." },
  { id:"canva", app:"canva", group:"Design", name:"Canva", icon:"\u{1F58C}\uFE0F", color:"#00c4cc", desc:"A Canva design shared with a link", w:3, h:4, size:[440, 340], kind:"embed", setup:true,
    props:{ link:"" }, fields:[{ k:"link", t:"text", l:"Canva design link (from Share)", max:300 }], hint:"Paste a Canva design link in this widget's settings (Share, then copy the link).", note:"Canva makes a design public when it is embedded. Use designs you are happy to show." },
  { id:"photopea", app:"photopea", group:"Design", name:"Photopea", icon:"\u{1F5BC}\uFE0F", color:"#18a497", desc:"The Photopea image editor", w:6, h:6, size:[560, 420], kind:"embed",
    props:{}, fields:[], note:"The full Photopea editor, which Photopea allows to be shown in a frame. Photopea can see that you opened it." },
  { id:"gcal", app:"google-calendar", group:"Google", name:"Google Calendar", icon:"\u{1F4C5}", color:"#4285f4", desc:"Your agenda from a Google calendar", w:3, h:4, size:[360, 360], kind:"embed", setup:true,
    props:{ cal:"" }, fields:[{ k:"cal", t:"text", l:"Calendar ID (your Gmail address) or its embed link", max:400 }],
    hint:"Type the Google calendar's ID (often your Gmail address) in this widget's settings.", note:"Shows only calendars that are public, or that you can open because you are signed in to Google in this browser (some browsers block that)." },
  { id:"gfiles", app:"google-docs", group:"Google", name:"Docs, Sheets, Slides", icon:"\u{1F4C4}", color:"#34a853", desc:"A Google doc, sheet, slide deck or Drive folder", w:3, h:4, size:[420, 340], kind:"embed", setup:true,
    props:{ link:"" }, fields:[{ k:"link", t:"text", l:"Link to the file or Drive folder", max:400 }],
    hint:"Paste the link of a Google doc, sheet, slide deck or Drive folder in this widget's settings.", note:"Works best with files you chose File > Share > Publish to web for. Other files show only if you can open them in this browser." },
  { id:"gmaps", app:"google-maps", group:"Google", name:"Google Maps", icon:"\u{1F5FA}\uFE0F", color:"#ea4335", desc:"A map you set up with Share > Embed a map", w:3, h:4, size:[400, 340], kind:"embed", setup:true,
    props:{ link:"" }, fields:[{ k:"link", t:"text", l:"Embed link (Maps: Share > Embed a map > copy)", max:900 }],
    hint:"In Google Maps choose Share, Embed a map, copy the HTML and paste it in this widget's settings.", note:"Google Maps can see that you opened this widget." },
  { id:"binance", app:"binance", group:"Finance", name:"Binance prices", icon:"\u{1FA99}", color:"#f3ba2f", desc:"Live crypto prices from Binance (needs internet)", w:3, h:3, size:[300, 300], kind:"data",
    props:{ pairs:"BTCUSDT, ETHUSDT, BNBUSDT, SOLUSDT, XRPUSDT, DOGEUSDT" }, fields:[{ k:"pairs", t:"text", l:"Pairs, e.g. BTCUSDT, ETHUSDT (up to 8)", max:120 }],
    note:"Prices come from Binance's public market data service. Binance blocks some countries. Prices can be delayed and are not financial advice." },
  { id:"converter", app:"xe", group:"Finance", name:"Currency converter", icon:"\u{1F4B1}", color:"#2d9cdb", desc:"Convert between currencies (needs internet)", w:3, h:2, size:[320, 230], kind:"data",
    props:{ from:"USD", to:"EUR", amount:100 }, fields:[], note:"Rates are the European Central Bank's daily reference rates, through Frankfurter. They are for information only." },
  { id:"discord", app:"discord", group:"Chat", name:"Discord", icon:"\u{1F4AC}", color:"#5865f2", desc:"A Discord server's widget (who is online)", w:3, h:4, size:[350, 400], kind:"embed", setup:true,
    props:{ server:"" }, fields:[{ k:"server", t:"text", l:"Server ID (the server owner must turn on its widget)", max:30 }], hint:"Type a Discord server ID in this widget's settings. The server must have its widget turned on.", note:"Discord can see that you opened this widget." }
];
const AW_BY_TYPE = {};
// More ways to add tiles that already exist, so one menu holds everything from a web app.
const APP_WIDGET_PRESETS = [
  { group:"Finance", name:"TradingView: prices", type:"tvchart", props:{ mode:"quotes" }, icon:"\u{1F4C8}" },
  { group:"Finance", name:"TradingView: economic calendar", type:"tvchart", props:{ mode:"calendar" }, icon:"\u{1F4C5}" },
  { group:"Finance", name:"TradingView: stock heatmap", type:"tvchart", props:{ mode:"heatmap" }, icon:"\u{1F7E9}" },
  { group:"Finance", name:"TradingView: crypto heatmap", type:"tvchart", props:{ mode:"cryptoheat" }, icon:"\u{1FA99}" },
  { group:"Finance", name:"TradingView: forex rates", type:"tvchart", props:{ mode:"forexrates" }, icon:"\u{1F4B1}" },
  { group:"Finance", name:"TradingView: top stories", type:"tvchart", props:{ mode:"stories" }, icon:"\u{1F4F0}" },
  { group:"Finance", name:"CoinGecko: crypto prices", type:"markets", props:{ group:"crypto" }, icon:"\u{1F4B9}" }
];

/* ---------- register every widget as a tile type ---------- */
const awPrevDefaults = tileDefaults;
tileDefaults = function(type){
  const d = AW_BY_TYPE[type]; if(d) return JSON.parse(JSON.stringify(d.props));
  return awPrevDefaults(type);
};
APP_WIDGETS.forEach(d=>{
  const type = "app-" + d.id; d.type = type; AW_BY_TYPE[type] = d;
  TILE_TYPES[type] = { name:d.name, icon:d.icon, desc:d.desc, w:d.w, h:d.h, app:true, note:d.note };
  TILE_PREVIEW_COLORS[type] = d.color;
  TILE_WIDGET_SIZE[type] = d.size;
  TILE_FIELDS[type] = d.fields;
  TILE_RENDER[type] = (w, tile, box)=> awRender(d, w, tile, box);
});

/* ---------- drawing ---------- */
function awRender(d, w, tile, box){
  box.classList.add("t-aw", "t-aw-" + d.id);
  if(d.kind === "embed") return awRenderEmbed(d, w, tile, box);
  if(w.kind !== "tile") box.appendChild(bx("div", "aw-title aw-head", d.name));        // in a board there is no title bar like a free widget has
  const body = bx("div", "aw-body"); box.appendChild(body);
  try{ AW_DRAW[d.id](body, tile.p, tile); }catch(e){ body.textContent = "This widget couldn't be drawn."; console.warn("on369: app widget failed", e); }
}

function awMakeFrame(d, src){
  const host = bx("div", "aw-host"), f = document.createElement("iframe");
  f.src = src; f.title = d.name; f.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  f.setAttribute("allow", "autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write");
  f.setAttribute("allowfullscreen", "");
  f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation allow-modals allow-downloads");
  f.style.cssText = "border:0;width:100%;height:100%;display:block;background:transparent";
  host.appendChild(f); return host;
}

function awRenderEmbed(d, w, tile, box){
  const p = tile.p;
  if(awInExtension()){ box.appendChild(bx("div", "t-hint", d.name + " can't load inside the browser extension. Open on369 on the website to use it.")); return; }
  const src = AW_SRC[d.id](p);
  if(!src){ box.appendChild(bx("div", "t-hint", p && (p.link || p.cal || p.channel || p.server) ? "That doesn't look like a " + d.name + " link we can show. Check it in this widget's settings (the cog)." : d.hint || "Open this widget's settings (the cog) to set it up.")); return; }
  const id = String(tile.id || w.id), key = d.id + "|" + src, caption = d.caption ? bx("div", "aw-caption", d.caption) : null;
  if(typeof boardEditing !== "undefined" && boardEditing.has(w.id)){            // editing: draw it inside the tile so the handles stay clickable
    const host = awMakeFrame(d, src); host.style.cssText = "width:100%;flex:1;min-height:80px"; box.appendChild(host); if(caption) box.appendChild(caption); return;
  }
  const slot = bx("div", "tv-slot"); box.appendChild(slot); if(caption) box.appendChild(caption);
  let rec = tvHosts.get(id);
  if(rec && rec.key !== key){ rec.host.remove(); tvHosts.delete(id); rec = null; }       // its own settings changed: a new embed
  if(!rec){ rec = { key, host: awMakeFrame(d, src), slot, radius:"", goneAt:0, p }; rec.host.classList.add("tv-host"); tvLayerEl().appendChild(rec.host); tvHosts.set(id, rec); }
  rec.slot = slot; rec.goneAt = 0; rec.p = p;
  tvSync(); tvKeepSynced();
}

/* ---------- data widgets ---------- */
const awCache = new Map();          // key -> { t, data } or { pr }: redraws share one fetch
function awLoad(body, key, ttl, fetcher, draw){
  const hit = awCache.get(key);
  if(hit && hit.data !== undefined && Date.now() - hit.t < ttl){ draw(hit.data); return; }
  body.appendChild(bx("div", "t-hint", "Loading\u2026"));
  const pr = hit && hit.pr ? hit.pr : fetcher();
  awCache.set(key, { pr, t: 0 });
  pr.then(data=>{ awCache.set(key, { t: Date.now(), data }); if(body.isConnected){ body.textContent = ""; draw(data); } },
          err=>{ awCache.delete(key); if(body.isConnected){ body.textContent = ""; body.appendChild(bx("div", "t-hint", (err && err.message) || "Couldn't load this right now.")); } });
}
async function awJson(url, what){
  let r; try{ r = await fetch(url, { headers:{ Accept:"application/json" } }); }catch(_){ throw new Error(what + " can't be reached right now."); }
  if(r.status === 403 || r.status === 429) throw new Error(what + " is busy right now. Try again in a little while.");
  if(r.status === 451) throw new Error(what + " isn't available in your region.");
  if(!r.ok) throw new Error(what + " is unavailable right now (" + r.status + ").");
  return r.json();
}
const awHttps = (s, ...hosts)=> { const u = awUrl(s); return u && u.protocol === "https:" && awHost(u, ...hosts) ? u.href : ""; };
function awLink(parent, cls, text, href){ const a = bx("a", cls, text); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; parent.appendChild(a); return a; }
const awCount = (n)=> n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
function awAgo(iso){
  const s = (Date.now() - new Date(iso).getTime()) / 1000; if(!isFinite(s) || s < 0) return "";
  if(s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago"; if(s < 86400) return Math.round(s / 3600) + " h ago";
  const d = Math.round(s / 86400); return d < 60 ? d + " days ago" : Math.round(d / 30) + " months ago";
}
const awDay = ()=> { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")]; };

const AW_DRAW = {
  wikipedia(body, p){
    const mode = ["today", "onthisday", "random"].includes(p.mode) ? p.mode : "today", [y, m, dd] = awDay();
    const WP = "https://en.wikipedia.org/api/rest_v1/";
    const card = (s)=>{
      const wrap = bx("div", "aw-wiki"), img = awHttps(s.thumbnail && s.thumbnail.source, "wikimedia.org");
      if(img){ const i = bx("img", "aw-thumb"); i.src = img; i.alt = ""; i.loading = "lazy"; wrap.appendChild(i); }
      const page = awHttps(s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page, "wikipedia.org");
      const t = bx("div", "aw-title"); if(page) awLink(t, "", String(s.normalizedtitle || s.title || ""), page); else t.textContent = String(s.title || "");
      wrap.append(t, bx("div", "aw-text", String(s.extract || "")));
      return wrap;
    };
    if(mode === "onthisday"){
      awLoad(body, `wp-otd-${m}-${dd}`, 6 * 3600e3, async ()=> (await awJson(`${WP}feed/onthisday/events/${m}/${dd}`, "Wikipedia")).events || [], (events)=>{
        body.appendChild(bx("div", "aw-sub", "On this day"));
        events.filter(e=> e && e.text).sort((a, b)=> (b.year || 0) - (a.year || 0)).slice(0, 7).forEach(e=>{
          const row = bx("div", "aw-row"), pg = (e.pages || [])[0], href = pg && awHttps(pg.content_urls && pg.content_urls.desktop && pg.content_urls.desktop.page, "wikipedia.org");
          row.appendChild(bx("b", "aw-year", String(e.year)));
          if(href) awLink(row, "aw-txt", String(e.text), href); else row.appendChild(bx("span", "aw-txt", String(e.text)));
          body.appendChild(row);
        });
      }); return;
    }
    if(mode === "random"){
      const key = "wp-random-" + (awCache.get("wp-random-seed") || 0);
      awLoad(body, key, 3600e3, ()=> awJson(WP + "page/random/summary", "Wikipedia"), (s)=>{
        body.appendChild(card(s));
        const more = bx("button", "aw-btn", "Another article"); more.type = "button";
        more.addEventListener("click", ()=>{ awCache.set("wp-random-seed", (awCache.get("wp-random-seed") || 0) + 1); render(); });
        body.appendChild(more);
      }); return;
    }
    awLoad(body, `wp-tfa-${y}${m}${dd}`, 6 * 3600e3, async ()=> { const j = await awJson(`${WP}feed/featured/${y}/${m}/${dd}`, "Wikipedia"); if(!j.tfa) throw new Error("No featured article today."); return j.tfa; }, (s)=>{
      body.appendChild(bx("div", "aw-sub", "Today's featured article")); body.appendChild(card(s));
    });
  },

  chesscom(body){
    awLoad(body, "chesscom-puzzle", 3600e3, ()=> awJson("https://api.chess.com/pub/puzzle", "Chess.com"), (j)=>{
      const href = awHttps(j.url, "chess.com"), img = awHttps(j.image, "chess.com");
      body.appendChild(bx("div", "aw-sub", "Daily puzzle"));
      const inner = bx("div", "aw-puzzle");
      if(img){ const i = bx("img", "aw-board"); i.src = img; i.alt = "The puzzle position"; inner.appendChild(i); }
      inner.appendChild(bx("div", "aw-title", String(j.title || "Daily puzzle")));
      if(href){ const a = awLink(body, "aw-puzzle-link", "", href); a.appendChild(inner); } else body.appendChild(inner);
    });
  },

  github(body, p){
    const repos = String(p.repos || "").split(/[,\s]+/).filter(r=> /^[\w.-]{1,39}\/[\w.-]{1,100}$/.test(r)).slice(0, 5);
    if(!repos.length){ body.appendChild(bx("div", "t-hint", "Add repositories like owner/name in this widget's settings (the cog).")); return; }
    awLoad(body, "gh-" + repos.join(","), 30 * 60e3, async ()=>{
      const rows = await Promise.allSettled(repos.map(r=> awJson("https://api.github.com/repos/" + r, "GitHub")));
      if(rows.every(x=> x.status === "rejected")) throw rows[0].reason;
      return rows.map((x, i)=> x.status === "fulfilled" ? x.value : { missing: repos[i] });
    }, (rows)=>{
      rows.forEach(r=>{
        const row = bx("div", "aw-repo");
        if(r.missing){ row.appendChild(bx("div", "aw-title", r.missing)); row.appendChild(bx("div", "aw-text", "Not found or not public.")); body.appendChild(row); return; }
        const head = bx("div", "aw-title"), href = awHttps(r.html_url, "github.com"); if(href) awLink(head, "", String(r.full_name), href); else head.textContent = String(r.full_name);
        row.appendChild(head);
        if(r.description) row.appendChild(bx("div", "aw-text", String(r.description).slice(0, 110)));
        row.appendChild(bx("div", "aw-meta", `\u2605 ${awCount(r.stargazers_count || 0)}   \u2442 ${awCount(r.forks_count || 0)}   \u25CB ${awCount(r.open_issues_count || 0)} open   \u00B7 updated ${awAgo(r.pushed_at)}`));
        body.appendChild(row);
      });
    });
  },

  devto(body, p){
    const tag = /^[a-z0-9]{1,30}$/i.test(String(p.tag || "").trim()) ? String(p.tag).trim().toLowerCase() : "", top = p.mode !== "latest";
    awLoad(body, `dev-${top}-${tag}`, 15 * 60e3, ()=> awJson("https://dev.to/api/articles?per_page=7" + (top ? "&top=7" : "") + (tag ? "&tag=" + tag : ""), "DEV"), (list)=>{
      if(!Array.isArray(list) || !list.length){ body.appendChild(bx("div", "t-hint", "No articles found.")); return; }
      list.slice(0, 7).forEach(a=>{
        const row = bx("div", "aw-article"), href = awHttps(a.url, "dev.to");
        const t = bx("div", "aw-title"); if(href) awLink(t, "", String(a.title), href); else t.textContent = String(a.title);
        row.append(t, bx("div", "aw-meta", `${(a.user && a.user.name) || ""}   \u2665 ${a.positive_reactions_count || 0}   ${a.reading_time_minutes || 1} min read`));
        body.appendChild(row);
      });
    });
  },

  binance(body, p){
    const pairs = [...new Set(String(p.pairs || "").toUpperCase().split(/[,\s]+/).filter(s=> /^[A-Z0-9]{5,14}$/.test(s)))].slice(0, 8);
    if(!pairs.length){ body.appendChild(bx("div", "t-hint", "Add pairs like BTCUSDT in this widget's settings (the cog).")); return; }
    awLoad(body, "bn-" + pairs.join(","), 60e3, ()=> awJson("https://data-api.binance.vision/api/v3/ticker/24hr?symbols=" + encodeURIComponent(JSON.stringify(pairs)), "Binance"), (rows)=>{
      const by = new Map((Array.isArray(rows) ? rows : []).map(r=> [r.symbol, r]));
      pairs.forEach(s=>{
        const r = by.get(s), row = bx("div", "aw-price"); row.appendChild(bx("b", "aw-sym", s.replace(/(USDT|USDC|BUSD|FDUSD)$/, "") + "/" + (/(USDT|USDC|BUSD|FDUSD)$/.exec(s) || ["", ""])[1]));
        if(!r){ row.appendChild(bx("span", "aw-txt", "unknown pair")); body.appendChild(row); return; }
        const chg = parseFloat(r.priceChangePercent), px = parseFloat(r.lastPrice);
        row.appendChild(bx("span", "aw-px", marketPriceText(px)));
        row.appendChild(bx("span", "aw-chg " + (chg >= 0 ? "mk-up" : "mk-down"), (chg >= 0 ? "+" : "") + (isFinite(chg) ? chg.toFixed(2) : "0.00") + "%"));
        body.appendChild(row);
      });
      body.appendChild(bx("div", "aw-meta", "24 h change. Not financial advice."));
    });
  },

  converter(body, p, tile){
    const FALLBACK = { USD:"US dollar", EUR:"Euro", GBP:"British pound", JPY:"Japanese yen", CHF:"Swiss franc", AUD:"Australian dollar", CAD:"Canadian dollar", CNY:"Chinese yuan", INR:"Indian rupee", ZAR:"South African rand" };
    const cur = (v, d)=> /^[A-Z]{3}$/.test(v) ? v : d;
    const amount = ()=> { const n = Number(p.amount); return isFinite(n) && n > 0 && n < 1e12 ? n : 1; };
    const mkSel = (value, list, onChange)=>{ const s = bx("select", "aw-sel"); Object.keys(list).forEach(c=>{ const o = bx("option", "", c + (list[c] ? " \u00B7 " + list[c] : "")); o.value = c; s.appendChild(o); }); s.value = list[value] !== undefined ? value : "USD"; s.addEventListener("change", ()=> onChange(s.value)); s.setAttribute("aria-label", "Currency"); return s; };
    awLoad(body, "fx-list", 24 * 3600e3, async ()=> { try{ const j = await awJson("https://api.frankfurter.dev/v1/currencies", "Frankfurter"); return Object.assign({ EUR: j.EUR || "Euro" }, j); }catch(_){ return FALLBACK; } }, (list)=>{
      if(list.USD === undefined) list = Object.assign({ USD:"US dollar" }, list);
      const from = cur(p.from, "USD"), to = cur(p.to, "EUR");
      const amt = bx("input", "aw-amt"); amt.type = "number"; amt.min = "0"; amt.step = "any"; amt.value = String(amount()); amt.setAttribute("aria-label", "Amount");
      const f = mkSel(from, list, v=>{ p.from = v; save(); render(); }), t = mkSel(to, list, v=>{ p.to = v; save(); render(); });
      const swap = bx("button", "aw-btn", "\u21C5"); swap.type = "button"; swap.title = "Swap"; swap.setAttribute("aria-label", "Swap currencies"); swap.addEventListener("click", ()=>{ const a = p.from; p.from = p.to; p.to = a; save(); render(); });
      const out = bx("div", "aw-result", "\u2013"), note = bx("div", "aw-meta", "");
      const show = (j)=>{ const v = j.rates && j.rates[to], a = amount(); if(typeof v !== "number") throw new Error("That pair isn't available."); out.textContent = `${a.toLocaleString()} ${from} = ${v.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${to}`; note.textContent = "ECB rates for " + j.date; };
      const calc = async ()=>{
        const a = amount(); if(from === to){ out.textContent = `${a.toLocaleString()} ${from} = ${a.toLocaleString()} ${to}`; return; }
        const key = `fx-${a}-${from}-${to}`, hit = awCache.get(key);                        // a redraw reuses the answer for 30 minutes
        try{
          if(hit && hit.data !== undefined && Date.now() - hit.t < 30 * 60e3){ show(hit.data); return; }
          const j = await awJson(`https://api.frankfurter.dev/v1/latest?amount=${a}&base=${from}&symbols=${to}`, "Frankfurter");
          awCache.set(key, { t: Date.now(), data: j }); show(j);
        }catch(e){ out.textContent = e.message; }
      };
      amt.addEventListener("change", ()=>{ p.amount = Number(amt.value) || 1; save(); calc(); });
      const rowA = bx("div", "aw-conv"); rowA.append(amt, f, swap, t);
      body.append(rowA, out, note); calc();
    });
  }
};
// Shorter than a "type" per entry: the menu code needs these.
const awDefFor = (type)=> AW_BY_TYPE[type];

/* ---------- Add widget > App widgets ---------- */
function awGroupItems(group, make){
  const items = [];
  APP_WIDGETS.filter(d=> d.group === group).forEach(d=> items.push(make({ label: d.icon + "  " + d.name, hint: "", type: d.type, props:null, def:d })));
  APP_WIDGET_PRESETS.filter(x=> x.group === group).forEach(x=> items.push(make({ label: x.icon + "  " + x.name, hint:"", type:x.type, props:x.props, def:null })));
  return items;
}
// One submenu per group; `make` turns an entry into a menu item that adds the right thing (a free widget, or a board tile).
function awMenuGroups(make){
  return APP_WIDGET_GROUPS.map(g=>({ label: g, icon:"grid", submenu: awGroupItems(g, make) })).filter(x=> x.submenu.length);
}
function awWidgetMenuItems(wx, wy, popX, popY){
  return awMenuGroups(e=>({ label: e.label, action: ()=>{
    const w = addTileWidget(e.type, wx, wy, e.props || null, e.def ? null : (TILE_TYPES[e.type] || {}).name);
    if(w && e.def && e.def.setup) openTileWidgetSettings(w, popX, popY);
  } }));
}
function awBoardMenuItems(board){
  return awMenuGroups(e=>({ label: e.label, action: ()=>{
    const d = TILE_TYPES[e.type];
    const spot = firstFreeSpot(board.tiles, board.cols, d.w, d.h);
    board.tiles.push({ id: uid(), type: e.type, col: spot.col, row: spot.row, w: Math.min(d.w, board.cols), h: d.h, p: Object.assign(tileDefaults(e.type), e.props || {}) });
    save(); render();
  } }));
}
