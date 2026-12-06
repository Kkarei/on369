"use strict";
/* Reads { script, cfg } from the part of the address after # (it is never sent to any server) and starts that
   TradingView widget. Only a plain widget name is accepted, so the address cannot point the script anywhere else. */
(function(){
  try{
    const d = JSON.parse(decodeURIComponent(location.hash.slice(1)));
    const name = String((d && d.script) || "");
    if(!/^[a-z0-9-]{3,40}$/.test(name)) return;
    const s = document.createElement("script");
    s.src = "https://s3.tradingview.com/external-embedding/embed-widget-" + name + ".js";
    s.async = true;
    s.textContent = JSON.stringify((d && d.cfg && typeof d.cfg === "object") ? d.cfg : {});     // TradingView reads its settings from the script's own text
    document.querySelector(".tradingview-widget-container").appendChild(s);
  }catch(_){ /* a broken address shows nothing */ }
})();
