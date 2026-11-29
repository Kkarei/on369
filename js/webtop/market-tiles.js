"use strict";

/* ============ MARKET TILES ============
   Two tiles that work as board tiles AND as free-floating widgets:

   1. "Market prices": crypto and currencies with 7-day mini charts, read straight from two free public services
      (CoinGecko for crypto, Frankfurter for currencies, which are the European Central Bank's daily rates). No account
      or key. The request goes from your browser to that service; on369 has no server in between.
   2. "Market chart (TradingView)": TradingView's free embeds, for what the two free services above don't cover: stocks,
      indices and commodities. Quotes table, a single chart, or a ticker strip. These load TradingView's own script and
      TradingView can see that you opened it (the tile says so). They can't run inside the browser extension.

   Prices are for information only, can be delayed and are NOT financial advice. */

TILE_TYPES.markets = { name:"Market prices",              icon:"\u{1F4B9}", desc:"Crypto & currencies with mini charts (needs internet)", w:3, h:3 };
TILE_TYPES.tvchart = { name:"Market chart (TradingView)", icon:"\u{1F4C8}", desc:"Stocks, indices, commodities (needs internet)",          w:3, h:3 };
TILE_PREVIEW_COLORS.markets = "#2ecc71"; TILE_PREVIEW_COLORS.tvchart = "#2962ff";
TILE_WIDGET_TYPES.push("markets", "tvchart");
TILE_WIDGET_SIZE.markets = [300, 330]; TILE_WIDGET_SIZE.tvchart = [380, 300];

const MARKET_CRYPTO = [["bitcoin", "BTC"], ["ethereum", "ETH"], ["solana", "SOL"], ["binancecoin", "BNB"], ["ripple", "XRP"], ["cardano", "ADA"], ["dogecoin", "DOGE"], ["chainlink", "LINK"]];
// [base, quote]: shown the way traders quote them (EUR/USD = dollars per euro, USD/JPY = yen per dollar)
const MARKET_FX = [["EUR", "USD"], ["GBP", "USD"], ["USD", "JPY"], ["AUD", "USD"], ["USD", "CAD"], ["USD", "CHF"], ["USD", "CNY"], ["USD", "ZAR"]];
const MARKET_GROUPS = [["overview", "Overview (crypto + currencies)"], ["crypto", "Crypto"], ["fx", "Currencies (daily rates)"]];
const marketCache = new Map();          // key -> { t, rows }: redraws and several tiles share one fetch for 5 minutes

const tvLocalDefaults = tileDefaults;
tileDefaults = function(type){
  if(type === "markets") return { title:"Markets", group:"overview", count:6 };
  if(type === "tvchart") return { mode:"quotes", symbol:"OANDA:XAUUSD", custom:"" };
  return tvLocalDefaults(type);
};

function marketSparkline(values, up){
  const v = (values || []).filter(n=> typeof n === "number" && isFinite(n));
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 60 22"); svg.setAttribute("class", "mk-spark"); svg.setAttribute("aria-hidden", "true");
  if(v.length < 2) return svg;
  const lo = Math.min(...v), hi = Math.max(...v), span = (hi - lo) || 1;
  const pts = v.map((n, i)=> (i / (v.length - 1) * 60).toFixed(1) + "," + (20 - (n - lo) / span * 18).toFixed(1)).join(" ");
  const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  line.setAttribute("points", pts); line.setAttribute("fill", "none"); line.setAttribute("stroke-width", "1.6");
  line.setAttribute("class", up ? "mk-up" : "mk-down"); svg.appendChild(line);
  return svg;
}
function marketPriceText(n){
  if(typeof n !== "number" || !isFinite(n)) return "\u2013";
  const a = Math.abs(n);
  const d = a >= 1000 ? [0, 0] : a >= 1 ? [2, 2] : [2, 4];                  // [fewest, most] decimals: 97,001 / 210.10 / 0.0123
  return n.toLocaleString(undefined, { minimumFractionDigits: d[0], maximumFractionDigits: d[1] });
}

async function marketFetchCrypto(){
  const url = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=" + MARKET_CRYPTO.map(c=> c[0]).join(",") + "&sparkline=true&price_change_percentage=24h";
  const r = await fetch(url); if(!r.ok) throw new Error("Crypto prices are unavailable right now.");
  const j = await r.json(); if(!Array.isArray(j)) throw new Error("Crypto prices are unavailable right now.");
  const byId = new Map(j.map(c=> [c.id, c]));
  return MARKET_CRYPTO.map(([id, sym])=>{
    const c = byId.get(id); if(!c) return null;
    return { sym, name:c.name, price:c.current_price, unit:"$", chg:c.price_change_percentage_24h, spark:(c.sparkline_in_7d || {}).price || [] };
  }).filter(Boolean);
}
async function marketFetchFx(){
  const d = new Date(); d.setDate(d.getDate() - 14);
  const start = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const syms = [...new Set(MARKET_FX.flatMap(p=> p).filter(c=> c !== "USD"))].join(",");
  const r = await fetch("https://api.frankfurter.dev/v1/" + start + "..?base=USD&symbols=" + syms); if(!r.ok) throw new Error("Currency rates are unavailable right now.");
  const j = await r.json(), days = Object.keys(j.rates || {}).sort(); if(days.length < 2) throw new Error("Currency rates are unavailable right now.");
  return MARKET_FX.map(([base, quote])=>{
    const series = days.map(day=> { const x = j.rates[day]; return base === "USD" ? x[quote] : 1 / x[base]; }).filter(n=> typeof n === "number" && isFinite(n));
    if(series.length < 2) return null;
    const last = series[series.length - 1], prev = series[series.length - 2];
    return { sym: base + "/" + quote, name:"", price:last, unit:"", chg:(last - prev) / prev * 100, spark:series };
  }).filter(Boolean);
}
async function marketRows(group){
  const hit = marketCache.get(group);
  if(hit && Date.now() - hit.t < 5 * 60 * 1000) return hit.rows;
  let rows;
  if(group === "crypto") rows = await marketFetchCrypto();
  else if(group === "fx") rows = await marketFetchFx();
  else{
    const [c, f] = await Promise.allSettled([marketFetchCrypto(), marketFetchFx()]);     // one failing service doesn't hide the other
    rows = [].concat(c.status === "fulfilled" ? c.value.slice(0, 3) : [], f.status === "fulfilled" ? f.value.slice(0, 3) : []);
    if(!rows.length) throw new Error("Prices are unavailable right now.");
  }
  marketCache.set(group, { t: Date.now(), rows });
  return rows;
}

function renderMarketsTile(w, tile, box){
  const p = tile.p, group = MARKET_GROUPS.some(g=> g[0] === p.group) ? p.group : "overview";
  box.classList.add("t-markets");
  const list = bx("div", "mk-list", "Loading\u2026");
  const foot = bx("div", "t-hint mk-foot", "Prices can be delayed. Not financial advice.");
  box.append(bx("div", "t-title", p.title || "Markets"), list, foot);
  const draw = ()=> marketRows(group).then(rows=>{
    if(!box.isConnected) return;
    list.textContent = "";
    rows.slice(0, Math.max(1, p.count || 6)).forEach(r=>{
      const up = (r.chg || 0) >= 0, row = bx("div", "mk-row");
      const label = bx("span", "mk-sym", r.sym); if(r.name) label.title = r.name;
      const price = bx("span", "mk-price", (r.unit || "") + marketPriceText(r.price));
      const chg = bx("span", "mk-chg " + (up ? "mk-up" : "mk-down"), typeof r.chg === "number" ? (up ? "+" : "") + r.chg.toFixed(2) + "%" : "");
      row.append(label, marketSparkline(r.spark, up), price, chg); list.appendChild(row);
    });
  }).catch(err=>{ if(box.isConnected) list.textContent = err.message || "Couldn't load prices."; });
  draw();
  const timer = setInterval(()=>{ if(!box.isConnected){ clearInterval(timer); return; } draw(); }, 5 * 60 * 1000);
}

/* ---------- TradingView embeds ---------- */
const TV_SYMBOLS = [
  ["OANDA:XAUUSD", "Gold"], ["OANDA:XAGUSD", "Silver"], ["TVC:USOIL", "Crude oil (WTI)"], ["TVC:UKOIL", "Brent oil"],
  ["FOREXCOM:SPXUSD", "S&P 500"], ["FOREXCOM:NSXUSD", "Nasdaq 100"], ["FOREXCOM:DJI", "Dow Jones"], ["TVC:DXY", "US Dollar index"], ["TVC:VIX", "VIX (fear index)"],
  ["FX:EURUSD", "EUR/USD"], ["FX:GBPUSD", "GBP/USD"], ["FX:USDJPY", "USD/JPY"],
  ["BITSTAMP:BTCUSD", "Bitcoin"], ["BITSTAMP:ETHUSD", "Ethereum"],
  ["NASDAQ:AAPL", "Apple"], ["NASDAQ:NVDA", "NVIDIA"], ["NASDAQ:TSLA", "Tesla"], ["NYSE:JPM", "JPMorgan"]
];
const TV_QUOTE_GROUPS = [
  { name:"Indices",     symbols:[["FOREXCOM:SPXUSD", "S&P 500"], ["FOREXCOM:NSXUSD", "Nasdaq 100"], ["FOREXCOM:DJI", "Dow Jones"], ["FOREXCOM:UKXGBP", "FTSE 100"], ["FOREXCOM:GRXEUR", "DAX"], ["FOREXCOM:JPXJPY", "Nikkei 225"]] },
  { name:"Commodities", symbols:[["OANDA:XAUUSD", "Gold"], ["OANDA:XAGUSD", "Silver"], ["TVC:USOIL", "WTI crude"], ["TVC:UKOIL", "Brent crude"], ["COMEX:HG1!", "Copper"]] },
  { name:"Forex",       symbols:[["FX:EURUSD", "EUR/USD"], ["FX:GBPUSD", "GBP/USD"], ["FX:USDJPY", "USD/JPY"], ["FX:AUDUSD", "AUD/USD"], ["FX:USDCAD", "USD/CAD"], ["TVC:DXY", "US Dollar index"]] },
  { name:"Crypto",      symbols:[["BITSTAMP:BTCUSD", "Bitcoin"], ["BITSTAMP:ETHUSD", "Ethereum"], ["COINBASE:SOLUSD", "Solana"]] },
  { name:"Stocks",      symbols:[["NASDAQ:AAPL", "Apple"], ["NASDAQ:MSFT", "Microsoft"], ["NASDAQ:NVDA", "NVIDIA"], ["NASDAQ:TSLA", "Tesla"], ["NASDAQ:AMZN", "Amazon"], ["NASDAQ:GOOGL", "Alphabet"]] }
];
function tvIsDark(){
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg-0").trim(), m = /^#([0-9a-f]{6})$/i.exec(bg);
  if(!m) return true;
  const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 140;
}
function tvConfig(p){
  const base = { colorTheme: tvIsDark() ? "dark" : "light", isTransparent: true, locale: "en", width: "100%", height: "100%" };
  if(p.mode === "tape") return { script:"ticker-tape", cfg: Object.assign(base, { showSymbolLogo:true, displayMode:"adaptive", height:undefined,
    symbols: [].concat(...TV_QUOTE_GROUPS.slice(0, 4).map(g=> g.symbols.slice(0, 3))).map(([proName, title])=> ({ proName, title })) }) };
  if(p.mode === "chart") return { script:"mini-symbol-overview", cfg: Object.assign(base, { symbol: safeTvSymbol(p.custom) || safeTvSymbol(p.symbol) || "OANDA:XAUUSD", dateRange:"1M", autosize:true, largeChartUrl:"", chartOnly:false }) };
  return { script:"market-quotes", cfg: Object.assign(base, { showSymbolLogo:true, symbolsGroups: TV_QUOTE_GROUPS.map(g=> ({ name:g.name, symbols: g.symbols.map(([name, displayName])=> ({ name, displayName })) })) }) };
}
function safeTvSymbol(s){ s = String(s || "").trim().toUpperCase(); return /^[A-Z0-9_.!-]{1,20}(:[A-Z0-9_.!&-]{1,24})?$/.test(s) ? s : ""; }

function renderTvchartTile(w, tile, box){
  const p = tile.p; box.classList.add("t-tvchart");
  if(/^(chrome|moz|safari-web)-extension:$/.test(location.protocol)){
    box.appendChild(bx("div", "t-hint", "TradingView charts can't load inside the browser extension. Open on369 on the website to use them."));
    return;
  }
  const { script, cfg } = tvConfig(p);
  const host = bx("div", "tradingview-widget-container"), inner = bx("div", "tradingview-widget-container__widget");
  host.style.cssText = "width:100%;height:100%;min-height:80px"; inner.style.cssText = "width:100%;height:100%";
  const s = document.createElement("script");
  s.src = "https://s3.tradingview.com/external-embedding/embed-widget-" + script + ".js"; s.async = true;
  s.textContent = JSON.stringify(cfg);                      // TradingView reads its settings from the script's own text
  host.append(inner, s); box.appendChild(host);
}

TILE_RENDER.markets = renderMarketsTile;
TILE_RENDER.tvchart = renderTvchartTile;
TILE_FIELDS.markets = [{ k:"title", t:"text", l:"Title", max:30 }, { k:"group", t:"select", l:"Show", opts:()=> MARKET_GROUPS },
                       { k:"count", t:"select", l:"How many", opts:()=> [[3, "3"], [4, "4"], [6, "6"], [8, "8"]] }];
TILE_FIELDS.tvchart = [{ k:"mode", t:"select", l:"Show", opts:()=> [["quotes", "Prices table (indices, commodities, forex, crypto, stocks)"], ["chart", "One chart"], ["tape", "Ticker strip"]] },
                       { k:"symbol", t:"select", l:"Chart of", opts:()=> TV_SYMBOLS }, { k:"custom", t:"text", l:"Or any TradingView symbol (e.g. NASDAQ:AMD)", max:30 }];
