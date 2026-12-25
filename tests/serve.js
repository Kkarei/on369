// A tiny static file server for the tests and for trying the site on your own computer (no dependencies).
// It answers the way GitHub Pages does, so what you see here is what visitors get:
//   /about        -> /about/            (301, when "about" is a folder)
//   /about/       -> about/index.html   (200)
//   /pricing      -> pricing.html       (200, a page without the ".html")
//   anything else -> 404.html with a real 404 status (not a "soft 404")
// on369 has no build step, so serving the folder is enough.
const http = require("http");
const fs = require("fs");
const path = require("path");

// ON369_ROOT=dist runs the same tests against the built copy (see tools/build-dist.js).
const ROOT = process.env.ON369_ROOT ? path.resolve(process.env.ON369_ROOT) : path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2",
  ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".webmanifest": "application/manifest+json",
};
const isFile = (p) => { try{ return fs.statSync(p).isFile(); }catch(_){ return false; } };
const isDir = (p) => { try{ return fs.statSync(p).isDirectory(); }catch(_){ return false; } };

function send(res, req, status, file, extra = {}){
  const body = fs.readFileSync(file);
  res.writeHead(status, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store", ...extra });
  res.end(req.method === "HEAD" ? undefined : body);
}

http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://x");
  let rel;
  try{ rel = decodeURIComponent(url.pathname); }catch(_){ res.writeHead(400); return res.end("Bad request"); }
  // Test helper files (tests/probe/...) are not published, so when testing the built copy read them from the source.
  const base = rel.startsWith("/tests/") ? path.resolve(__dirname, "..") : ROOT;
  const file = path.resolve(base, "." + rel);
  if(file !== base && !file.startsWith(base + path.sep)){ res.writeHead(403); return res.end("Forbidden"); }

  if(isFile(file)) return send(res, req, 200, file);
  if(isDir(file)){
    if(!rel.endsWith("/")) { res.writeHead(301, { Location: rel + "/" + url.search }); return res.end(); }
    if(isFile(path.join(file, "index.html"))) return send(res, req, 200, path.join(file, "index.html"));
  }else if(!rel.endsWith("/") && isFile(file + ".html")) return send(res, req, 200, file + ".html");

  const nf = path.join(ROOT, "404.html");
  if(isFile(nf)) return send(res, req, 404, nf);
  res.writeHead(404, { "Content-Type": "text/plain" }); res.end("Not found");
}).listen(PORT, () => console.log(`on369 server: http://localhost:${PORT}`));
