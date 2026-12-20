#!/usr/bin/env node
// Builds the installable Cash Rebate app from the same page the Claude artifact uses.
// Run: node playbooks/cash-rebate/app/build.js  →  docs/cash-rebate/ (served by GitHub Pages), from page/dist as it is
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const app = __dirname;
const root = path.join(app, "..", "..", "..");
const out = path.join(root, "docs", "cash-rebate");

// page/dist/index.html is the live Claude page (see page/LIVE-CHANGES.md). template.html is behind it,
// so the page is NOT rebuilt here unless asked with --rebuild-page; the app ships exactly what is live.
if (process.argv.includes("--rebuild-page")) execFileSync(process.execPath, [path.join(app, "..", "page", "build.js")], { stdio: "inherit" });
let html = fs.readFileSync(path.join(app, "..", "page", "dist", "index.html"), "utf8");
const css = fs.readFileSync(path.join(app, "gate.css"), "utf8");
const head = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<meta name="theme-color" content="#0f5c4c">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Cash Rebate">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',
  '<link rel="icon" href="icons/icon-192.png">',
  "<style>" + css + "</style>",
].join("\n");
html = html.replace("</head>", head + "\n</head>");
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
const runtime = '<script src="vendor/supabase.js"></script>\n<script src="config.js"></script>\n<script>' +
  fs.readFileSync(path.join(app, "host.js"), "utf8").replace(/<\/script/gi, "<\\/script") + "</script>\n";
const at = html.indexOf('<script type="application/json" id="rulesData">');
if (at < 0) throw new Error("page layout changed: rulesData script not found");
html = html.slice(0, at) + runtime + html.slice(at);

fs.mkdirSync(path.join(out, "icons"), { recursive: true });
fs.writeFileSync(path.join(out, "index.html"), html);
const build = new Date().toISOString().replace(/\D/g, "").slice(0, 12);
fs.writeFileSync(path.join(out, "sw.js"), fs.readFileSync(path.join(app, "sw.js"), "utf8").replace("__BUILD__", build));
for (const f of ["manifest.webmanifest", "config.js"]) fs.copyFileSync(path.join(app, f), path.join(out, f));
fs.mkdirSync(path.join(out, "vendor"), { recursive: true });
for (const f of fs.readdirSync(path.join(app, "vendor"))) fs.copyFileSync(path.join(app, "vendor", f), path.join(out, "vendor", f));
for (const f of fs.readdirSync(path.join(app, "icons"))) fs.copyFileSync(path.join(app, "icons", f), path.join(out, "icons", f));
fs.writeFileSync(path.join(root, "docs", ".nojekyll"), "");
console.log("Built docs/cash-rebate/ (" + html.length + " bytes, build " + build + ")");
