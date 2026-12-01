"use strict";
/* Runs only on the on369 website (see the manifest). It is the go-between for the page and the extension:
   - the page asks it to open a tab group  -> it passes the list to the extension, which opens the tabs;
   - the extension has a group to save      -> it hands it to the page, which shows its "New tab group" window.
   It only listens to messages from the page itself, and marks the page so on369 knows the extension is installed. */
(function(){
  const api = globalThis.browser || globalThis.chrome;
  document.documentElement.setAttribute("data-on369-ext", "1");
  let waitingAck = 0;
  // If the page never answers, this copy of the on369 website is older than the extension: say so instead of failing silently.
  function showOldSiteBanner(){
    if(document.getElementById("on369-ext-banner")) return;
    const b = document.createElement("div"); b.id = "on369-ext-banner"; b.setAttribute("role", "alert");
    b.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;max-width:min(560px,92vw);padding:12px 14px;border-radius:10px;background:#7a1f1f;color:#fff;font:14px/1.4 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.4)";
    b.textContent = "The on369 extension tried to save your tabs as a group, but this version of the on369 website doesn't support tab groups yet. Update the website, reload this page, and try again. ";
    const x = document.createElement("button"); x.type = "button"; x.textContent = "Dismiss"; x.style.cssText = "margin-left:8px;padding:2px 8px;border-radius:6px;border:0;cursor:pointer";
    x.addEventListener("click", ()=> b.remove()); b.appendChild(x); document.documentElement.appendChild(b);
  }
  window.addEventListener("message", (e)=>{
    if(e.source !== window || e.origin !== location.origin) return;
    const d = e.data;
    if(!d || d.source !== "on369-page") return;
    if(d.type === "group-ack"){ clearTimeout(waitingAck); return; }
    if(d.type === "open-group" && Array.isArray(d.urls)) api.runtime.sendMessage({ type:"open-group", urls: d.urls.slice(0, 40) }).catch(()=>{});
    if(d.type === "ready"){
      api.runtime.sendMessage({ type:"hello" }).then(r=>{
        if(r && r.group){
          window.postMessage({ source:"on369-ext", type:"save-group", group: r.group }, location.origin);
          clearTimeout(waitingAck); waitingAck = setTimeout(showOldSiteBanner, 4000);
        }
      }).catch(()=>{});
    }
  });
})();
