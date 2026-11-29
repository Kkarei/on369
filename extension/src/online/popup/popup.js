"use strict";
/* Toolbar popup (online mode): add the current page to on369, or just open on369. Both open the website in a new tab. */
const popupAdd = document.getElementById("add"), popupOpen = document.getElementById("open"),
      popupMsg = document.getElementById("msg"), popupPage = document.getElementById("page");
let popupTab = null;

function popupSay(text, err){ popupMsg.textContent = text; popupMsg.className = err ? "err" : ""; }

// Opens on369's Add bookmark form for this page (title and address filled in; you press Save there).
async function popupAddTab(tab){
  const link = extCleanLink(tab && tab.url, tab && tab.title);
  if(!link){ popupSay("This kind of page can't be added. Open a normal web page first.", true); return; }
  await extOpenAdd(link, tab);
  window.close();
}

extApi.tabs.query({ active: true, currentWindow: true }).then(tabs=>{
  popupTab = tabs && tabs[0];
  const link = extCleanLink(popupTab && popupTab.url, popupTab && popupTab.title);
  if(link){ popupPage.textContent = link.title || link.url; popupPage.title = link.url; popupAdd.focus(); }
  else{ popupAdd.disabled = true; popupSay("Open a normal web page to add it. You can still open on369.", true); }
}).catch(()=>{ popupAdd.disabled = true; popupSay("Couldn't read this tab.", true); });

popupAdd.addEventListener("click", ()=> popupAddTab(popupTab));
popupOpen.addEventListener("click", async ()=>{ await extOpenSite(); window.close(); });
