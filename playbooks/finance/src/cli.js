#!/usr/bin/env node
/*
 * Finance from the command line, so the agent answers in chat with the same engine the page uses.
 *
 *   node playbooks/finance/src/cli.js month   [2026-12]          [--state state.json] [--date 2026-12-09]
 *   node playbooks/finance/src/cli.js budgets                    [--state state.json]
 *   node playbooks/finance/src/cli.js unusual                    [--state state.json]
 *   node playbooks/finance/src/cli.js weekly  [--this-week]      [--state state.json]
 *   node playbooks/finance/src/cli.js parse   "lunch 85 octopus"  [--date 2026-12-09]
 *   node playbooks/finance/src/cli.js from-cash-rebate cash-rebate-state.json [--state state.json]
 *       → the Cash rebate purchases not yet in Finance, as Finance entries (ids cr-<id>), to write to the database
 *   node playbooks/finance/src/cli.js match lines.json --card hsbc-red [--state state.json]
 *       → each statement line [{date, hkd, merchant, refund}] as "matched" (already logged) or "new"
 *
 * state.json = { "profile": <me/profile doc>, "tx": [<me/profile/tx docs>] } read from the Finance page's database.
 * Without --state, the sample in data/sample_state.json is used.
 */
const fs = require("fs");
const path = require("path");
const E = require("./engine.js");
const P = require("./parse.js");
const cats = require("../data/categories.json");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k) => { const i = args.indexOf("--" + k); return i > -1 ? args[i + 1] : undefined; };
const flag = (k) => args.includes("--" + k);
const positional = args.slice(1).filter((a, i, all) => !a.startsWith("--") && !(i > 0 && all[i - 1].startsWith("--") && !["--this-week"].includes(all[i - 1])));

const today = opt("date") || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Hong Kong date
const statePath = opt("state") ? path.resolve(opt("state")) : path.join(__dirname, "../data/sample_state.json");
const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
const profile = state.profile || {};
const settings = Object.assign({ fx: {}, budgets: {}, repeats: [] }, profile.settings || {});
const tx = state.tx || [];
const names = Object.fromEntries(cats.categories.map((c) => [c.id, c.name]));
const out = (x) => console.log(JSON.stringify(x, null, 2));

switch (cmd) {
  case "month": { const m = E.monthTotals(tx, positional[0] || today.slice(0, 7), settings, today); delete m.entries; out(m); break; }
  case "budgets": { const s = E.budgetStatus(tx, settings.budgets, today, settings); out({ today, status: s, alerts: E.budgetAlerts(s, names) }); break; }
  case "unusual": out(E.unusual(tx, today, settings)); break;
  case "weekly": out(E.weekly(tx, today, settings, names, { thisWeek: flag("this-week") })); break;
  case "parse": out(P.parse(positional.join(" "), cats, { today, fx: settings.fx })); break;
  case "from-cash-rebate": {
    const cr = JSON.parse(fs.readFileSync(path.resolve(positional[0]), "utf8"));
    const have = new Set(tx.map((t) => t.id));
    out((cr.tx || []).map((t) => E.fromCashRebate(t, cats)).filter((e) => !have.has(e.id)));
    break;
  }
  case "match": out(E.matchStatement(JSON.parse(fs.readFileSync(path.resolve(positional[0]), "utf8")), tx, opt("card"))); break;
  default:
    console.error("Commands: month [YYYY-MM] · budgets · unusual · weekly [--this-week] · parse \"text\" · from-cash-rebate <file> · match <lines.json> --card <id>");
    process.exit(1);
}
