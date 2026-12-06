// Used by tests/security.spec.js: a script file from the site itself that tries eval(). The page's policy must refuse it.
try{ eval("window.__pwn2 = 1"); }catch(e){ window.__evalErr = e.name; }
window.__probeRan = 1;
