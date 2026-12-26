#!/usr/bin/env node
// Builds the installable apps from the same page the Claude artifact uses (page/dist/index.html).
// Run: node playbooks/cash-rebate/app/build.js
//   docs/cash-rebate/  Ines' own app, her Supabase project (app/config.js)
//   docs/friends/      the friends' app, their own Supabase project (app/friends/config.js), invite only
// GitHub Pages serves both. After changing data/ or src/, run page/embed.js first.
const fs = require("fs");
const path = require("path");
const app = __dirname;
const root = path.join(app, "..", "..", "..");
const read = (...p) => fs.readFileSync(path.join(app, ...p), "utf8");
const page = read("..", "page", "dist", "index.html");
const build = new Date().toISOString().replace(/\D/g, "").slice(0, 12);

const block = (html, id) => { const open = '<script type="application/json" id="' + id + '">', a = html.indexOf(open) + open.length; return [a, html.indexOf("</script>", a)]; };
const getJson = (html, id) => JSON.parse(html.slice(...block(html, id)));
const setJson = (html, id, v) => { const [a, b] = block(html, id); return html.slice(0, a) + JSON.stringify(v).replace(/<\/script/gi, "<\\/script") + html.slice(b); };
const swap = (html, from, to) => { if (html.split(from).length !== 2) throw new Error("page changed: expected once: " + String(from).slice(0, 80)); return html.replace(from, () => to); };

for (const [id, file] of [["rulesData", "rules.json"], ["promosData", "promos.json"]])
  if (JSON.stringify(getJson(page, id)) !== JSON.stringify(JSON.parse(read("..", "data", file)))) throw new Error("page/dist/index.html has an older " + file + ": run page/embed.js first");

// Friends start with no cards and none of Ines' own choices, reminders or payment methods.
function forFriends(html) {
  const rules = getJson(html, "rulesData"), promos = getJson(html, "promosData");
  rules.defaultWallet = [];
  for (const c of Object.values(rules.choices || {})) { c.default = "none"; c.options = Object.assign({ none: "Not chosen yet" }, c.options); }
  for (const p of [...promos.promos, ...promos.merchantOffers]) p.flags = (p.flags || []).filter((f) => f.who !== "you" && !/\bInes\b/.test(f.text || f));
  html = setJson(setJson(html, "rulesData", rules), "promosData", promos);
  html = swap(html, ', uk_chase: "UK Chase"', "");
  // Ines adds the cards friends ask for by hand (private.card_requests), so say that.
  html = swap(html, "It’s set up from the bank’s terms first, then switches on here by itself.", "Ines sees which card you asked for, checks the bank’s terms and adds it. Then it switches on here.");
  html = swap(html, "Its terms, fees and offers are being checked. It switches on here by itself.", "Ines is asked to add it. It switches on here once that’s done.");
  html = html.replace(/^  \["uk_chase",.*\n/m, "").replace(/<meta name="claude:search"[^>]*>\n?/, "");
  return html.split("cr-merchant-cats").join("crf-merchant-cats"); // both apps share one web address
}

function make({ dir, edition, src, title }) {
  const out = path.join(root, "docs", dir), config = read(src, "config.js");
  let html = edition === "friends" ? forFriends(page) : page;
  const head = [
    '<link rel="manifest" href="manifest.webmanifest">',
    '<meta name="theme-color" content="#eaf4e2" media="(prefers-color-scheme: light)">',
    '<meta name="theme-color" content="#12241b" media="(prefers-color-scheme: dark)">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="' + title + '">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
    '<link rel="apple-touch-icon" href="icons/apple-touch-icon-bird.png">',
    '<link rel="icon" href="icons/icon-192-bird.png">',
    ...(edition === "friends" ? ['<meta name="robots" content="noindex">'] : []),
    "<style>" + read("gate.css") + "</style>",
  ].join("\n");
  html = html.replace("</head>", () => head + "\n</head>");
  html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
  const runtime = '<script src="vendor/supabase.js"></script>\n<script src="config.js"></script>\n<script>' + read("host.js").replace(/<\/script/gi, "<\\/script") + "</script>\n";
  html = swap(html, '<script type="application/json" id="rulesData">', runtime + '<script type="application/json" id="rulesData">');

  if (edition === "friends") {
    const url = (t) => (t.match(/supabaseUrl:\s*"([^"]*)"/) || [])[1];
    if (url(config) && url(config) === url(read("config.js"))) throw new Error("friends/config.js points at Ines' own database. It must be a separate project.");
    const leak = (html + config).match(/uk_chase|claude\.ai\/|Ines confirmed/) || (url(read("config.js")) && (html + config).includes(url(read("config.js"))) && ["Ines' project URL"]);
    if (leak) throw new Error("Something of Ines' own is in the friends' app: " + leak[0]);
  }
  if (/sb_secret_|service_role"/.test(config)) throw new Error("A secret key is in " + src + "/config.js. Only the publishable key belongs there.");

  for (const d of ["icons", "vendor"]) {
    fs.mkdirSync(path.join(out, d), { recursive: true });
    for (const f of fs.readdirSync(path.join(app, d))) fs.copyFileSync(path.join(app, d, f), path.join(out, d, f));
  }
  fs.writeFileSync(path.join(out, "index.html"), html);
  fs.writeFileSync(path.join(out, "config.js"), config);
  fs.writeFileSync(path.join(out, "sw.js"), read("sw.js").replace("__APP__", dir).replace("__BUILD__", build));
  fs.copyFileSync(path.join(app, src, "manifest.webmanifest"), path.join(out, "manifest.webmanifest"));
  if (edition === "friends") { // Ines' usage dashboard: no data in the page, answers admins only
    fs.mkdirSync(path.join(out, "usage"), { recursive: true });
    fs.copyFileSync(path.join(app, src, "usage.html"), path.join(out, "usage", "index.html"));
  }
  console.log("Built docs/" + dir + "/ (" + html.length + " bytes, build " + build + ")");
}

make({ dir: "cash-rebate", edition: "ines", src: ".", title: "Cash Rebate" });
make({ dir: "friends", edition: "friends", src: "friends", title: "Ines finance" });
fs.writeFileSync(path.join(root, "docs", ".nojekyll"), "");
