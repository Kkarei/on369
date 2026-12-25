#!/usr/bin/env node
/* Deploy-time build. Development stays buildless; this only makes the copy that is published.
   It copies the site to dist/, then:
     - joins all app scripts (in the order index.html lists them) into ONE minified js/bundle.js
     - joins all app stylesheets into ONE minified css/bundle.css
     - stamps ?v=<stamp> on both and on the service worker's cache name (stamp = the commit, or the time)
   Scripts stay plain, un-moduled and in one shared global scope, so nothing about how the app works changes.
   Usage:  node tools/build-dist.js            (stamp from GITHUB_SHA, else the clock)
           STAMP=abc123 node tools/build-dist.js                                                       */
"use strict";
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const ROOT = path.resolve(__dirname, "..");
const DIST = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.join(ROOT, "dist");
const stamp = (process.env.STAMP || (process.env.GITHUB_SHA || "").slice(0, 8) || Date.now().toString(36)).replace(/[^a-z0-9]/gi, "");
if(!stamp) throw new Error("empty stamp");

// What is NOT published: tests, tooling for developers, CI files, previous builds.
const SKIP = new Set(["node_modules", ".git", ".github", "tests", "test-results", "playwright-report", "dist",
  "package.json", "package-lock.json", "playwright.config.js", ".gitignore"]);

function copyTree(from, to){
  fs.mkdirSync(to, { recursive:true });
  for(const name of fs.readdirSync(from)){
    if(from === ROOT && SKIP.has(name)) continue;
    const a = path.join(from, name), b = path.join(to, name);
    if(fs.statSync(a).isDirectory()) copyTree(a, b); else fs.copyFileSync(a, b);
  }
}

fs.rmSync(DIST, { recursive:true, force:true });
copyTree(ROOT, DIST);

let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

// ---- scripts ----
const scriptTag = /[ \t]*<script defer src="(js\/[^"?]+)(?:\?v=[^"]*)?"><\/script>\r?\n?/g;
const scripts = [...html.matchAll(scriptTag)].map(m => m[1]);
if(scripts.length < 50) throw new Error("expected the app's script tags, found " + scripts.length);
let js = "";
for(const f of scripts){
  const out = esbuild.transformSync(fs.readFileSync(path.join(ROOT, f), "utf8"), { minify:true, loader:"js", legalComments:"none", sourcefile:f });
  js += out.code.trimEnd() + "\n;\n";            // the ; keeps two files from running together
}
fs.writeFileSync(path.join(DIST, "js", "bundle.js"), js);
let first = true;
html = html.replace(scriptTag, () => { if(!first) return ""; first = false; return '<script defer src="js/bundle.js?v=' + stamp + '"></script>\n'; });

// ---- styles ----
const linkTag = /[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)(?:\?v=[^"]*)?">\r?\n?/g;
const sheets = [...html.matchAll(linkTag)].map(m => m[1]);
if(sheets.length < 5) throw new Error("expected the app's stylesheets, found " + sheets.length);
let css = "";
for(const f of sheets) css += fs.readFileSync(path.join(ROOT, f), "utf8") + "\n";
css = esbuild.transformSync(css, { minify:true, loader:"css", legalComments:"none" }).code;
fs.writeFileSync(path.join(DIST, "css", "bundle.css"), css);
first = true;
html = html.replace(linkTag, () => { if(!first) return ""; first = false; return '<link rel="stylesheet" href="css/bundle.css?v=' + stamp + '">\n'; });
fs.writeFileSync(path.join(DIST, "index.html"), html);

// ---- service worker: a new cache name for every release ----
const swPath = path.join(DIST, "sw.js");
const sw = fs.readFileSync(swPath, "utf8");
if(!/const CACHE_NAME = "[^"]*";/.test(sw)) throw new Error("CACHE_NAME not found in sw.js");
fs.writeFileSync(swPath, sw.replace(/const CACHE_NAME = "[^"]*";/, 'const CACHE_NAME = "on369-' + stamp + '";'));

// The individual source files are not needed on the live site any more.
for(const f of scripts) fs.rmSync(path.join(DIST, f), { force:true });
for(const f of sheets) fs.rmSync(path.join(DIST, f), { force:true });

const kb = (n) => (n / 1024).toFixed(0) + " KB";
console.log("Built dist/ (stamp " + stamp + "): " + scripts.length + " scripts -> js/bundle.js " + kb(js.length) +
            ", " + sheets.length + " stylesheets -> css/bundle.css " + kb(css.length));
