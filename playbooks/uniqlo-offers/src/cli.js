#!/usr/bin/env node
/*
 * Uniqlo HK offers from the command line.
 *
 *   node playbooks/uniqlo-offers/src/cli.js bundle [--seen seen.json] [--date 2026-12-09] [--all] > run.js
 *       → one script for browser_repl: fetches offers in her size and the HK weather, checks stock for the
 *         new matches, runs the engine and prints the message, then a line "MARKS {…}".
 *         --all: every current match, ignoring what was already sent (for "show me all / more Uniqlo").
 *   node playbooks/uniqlo-offers/src/cli.js mark seen.json '<MARKS json>'
 *       → records what was sent (run only after the message went out); drops entries older than 60 days
 *   node playbooks/uniqlo-offers/src/cli.js digest [fetched.json] [--stock stock.json] [--seen seen.json] [--date …]
 *       → the same message from a saved fetch (default: data/sample_fetched.json). For tests and demos.
 *   node playbooks/uniqlo-offers/src/cli.js why [fetched.json] <productCode> [--date …]
 *       → every rule's verdict for one item ("why wasn't I told about X?")
 *
 * Why a bundle: uniqlo.com.hk blocks cloud fetches (Akamai), so the work runs in the built-in browser on
 * Ines' Mac, and the whole engine goes with it. Only the message and the marks come back.
 */
const fs = require("fs");
const path = require("path");
const E = require("./engine.js");
const rules = require("../data/rules.json");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k) => { const i = args.indexOf("--" + k); return i > -1 ? args[i + 1] : undefined; };
const pos = args.slice(1).filter((a, i, all) => !a.startsWith("--") && !(i > 0 && all[i - 1].startsWith("--")));
const today = opt("date") || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Hong Kong date
const read = (f, dflt) => (f && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : dflt);
// Source without comments, so the script pasted into the browser stays small
const src = (f) => fs.readFileSync(path.join(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !/^\s*\/\//.test(l) && l.trim()).join("\n");

if (cmd === "bundle") {
  const all = args.includes("--all");
  const seen = all ? {} : read(opt("seen"), {});
  const bundleRules = all ? { ...rules, notify: { ...rules.notify, max: 200 } } : rules;
  const engine = src("engine.js");
  const fetchers = src("browser_fetch.js").replace(/if \(typeof module[^\n]*\n?/, "");
  console.log(`// Uniqlo HK offers run, built ${today} by playbooks/uniqlo-offers/src/cli.js bundle. Read-only on uniqlo.com.hk.
const RULES = ${JSON.stringify(bundleRules)};
const SEEN = ${JSON.stringify(seen)};
const TODAY = ${JSON.stringify(today)};
const E = (function () { const module = { exports: {} }; ${engine}
; return module.exports; })();
${fetchers}
const tab = await browser.tabs.create("about:blank");
await tab.page.goto("https://www.uniqlo.com.hk/zh_HK/c/sale-women.html");
const F = await uniqloFetch(tab, RULES.fetch);
const codes = E.candidates(F, RULES, TODAY, SEEN, ${all ? 30 : 40});
const S = codes.length ? await uniqloStock(tab, codes, RULES.fetch.sizeCode) : {};
await tab.close();
const D = E.digest(F, RULES, { today: TODAY, stock: S, seen: SEEN });
console.log("=====MESSAGE=====");
console.log(E.message(D, RULES));
if (D.errors.length || S._stoppedAt != null) console.log("(problems: " + D.errors.concat(S._stoppedAt != null ? ["stock check stopped after " + S._stoppedAt + " items"] : []).join("; ") + ")");
console.log("=====COUNTS===== " + JSON.stringify(D.counts));
console.log("MARKS " + JSON.stringify(D.marks));`);
} else if (cmd === "mark") {
  const file = pos[0];
  const seen = E.mergeSeen(read(file, {}), JSON.parse(pos[1] || "{}"), today);
  fs.writeFileSync(file, JSON.stringify(seen, null, 1));
  console.log("Recorded " + Object.keys(JSON.parse(pos[1] || "{}")).length + "; " + Object.keys(seen).length + " in " + file);
} else if (cmd === "digest" || cmd === "why") {
  const file = pos[0] && pos[0].endsWith(".json") ? pos[0] : null;
  const fetched = E.unpack(read(file, null) || require("../data/sample_fetched.json"));
  const stock = read(opt("stock"), null);
  if (cmd === "digest") {
    const dg = E.digest(fetched, rules, { today, stock, seen: read(opt("seen"), {}) });
    console.log(E.message(dg, rules));
    console.log(JSON.stringify({ counts: dg.counts, need: dg.need, sent: dg.send.map((m) => m.productCode) }));
  } else {
    const id = pos.find((p) => !p.endsWith(".json"));
    const item = fetched.items.find((i) => i.productCode === id || i.code === id);
    if (!item) { console.log("Not in this fetch: it isn't on offer online in her size."); process.exit(0); }
    console.log(JSON.stringify(E.assess(item, { rules, need: E.hkNeed(fetched.weather, rules, today), stock, today }), null, 1));
  }
} else {
  console.log(fs.readFileSync(__filename, "utf8").split("*/")[0]);
}
