"use strict";
// Offline support + installability (see sw.js). Skipped on file:// where service workers can't run.
// This is its own file (not an inline script) so the page's Content-Security-Policy can forbid inline scripts.
if("serviceWorker" in navigator && location.protocol !== "file:"){
  window.addEventListener("load", ()=>{
    navigator.serviceWorker.register("sw.js").catch(err=> console.warn("on369: service worker not registered", err));
  });
}
