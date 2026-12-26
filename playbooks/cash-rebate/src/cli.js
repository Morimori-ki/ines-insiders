#!/usr/bin/env node
/*
 * Card rebate from the command line, so the agent can answer in chat with the same engine the page uses.
 *
 *   node playbooks/cash-rebate/src/cli.js recommend "¥12,000 dinner in Osaka" [--state state.json] [--date 2026-12-09]
 *   node playbooks/cash-rebate/src/cli.js recommend '{"amount":800,"merchant":"Wellcome","category":"supermarket"}'
 *   node playbooks/cash-rebate/src/cli.js offers   [--state state.json]    seasonal offers: registration + progress
 *   node playbooks/cash-rebate/src/cli.js caps     [--state state.json]    caps left
 *   node playbooks/cash-rebate/src/cli.js predict  --card hsbc-red --from 2026-11-25 --to 2026-12-24 [--state state.json]
 *   node playbooks/cash-rebate/src/cli.js parse    "PayMe 增值 $2000"
 *
 * state.json = { "profile": <me/profile doc>, "tx": [<me/profile/tx docs>] } read from the Cash Rebate page's database.
 * Without --state, the sample wallet (rules.json defaultWallet, no history) is used.
 */
const fs = require("fs");
const path = require("path");
const E = require("./engine.js");
const Q = require("./parse.js");
const rules = require("../data/rules.json");
const promos = require("../data/promos.json");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k) => { const i = args.indexOf("--" + k); return i > -1 ? args[i + 1] : undefined; };
const positional = args.slice(1).filter((a, i, all) => !a.startsWith("--") && !(i > 0 && all[i - 1].startsWith("--")));

const date = opt("date") || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Hong Kong date
const state = opt("state") ? JSON.parse(fs.readFileSync(path.resolve(opt("state")), "utf8")) : {};
const profile = state.profile || {};
const wallet = profile.wallet || rules.defaultWallet;
const tx = state.tx || [];
const s0 = profile.settings || {};
const close = s0.citiStatementDate !== undefined ? s0.citiStatementDate : (s0.statementDay || {})["citi-pm"] > 1 ? s0.statementDay["citi-pm"] - 1 : 0;
const settings = Object.assign({}, s0, { statementDay: Object.assign({ "citi-pm": close }, s0.statementDates), promos, registrations: profile.registrations || {} });

function purchaseFrom(input) {
  if (!input) throw new Error("Give a purchase: a description in quotes, or JSON.");
  if (input.trim().startsWith("{")) return Object.assign({ date }, JSON.parse(input));
  const p = Q.quickParse(input);
  delete p.found;
  if (p.currency === "fx" && p.fxAmount && !p.amount) p.amount = p.fxAmount;
  return Object.assign({ date }, p);
}

const out = (x) => console.log(JSON.stringify(x, null, 2));

if (cmd === "parse") out(Q.quickParse(positional.join(" ")));
else if (cmd === "recommend") {
  const p = purchaseFrom(positional.join(" "));
  const res = E.recommend(rules, p, wallet, tx, settings);
  out({
    purchase: p,
    ranking: res.map((r) => ({ card: r.card, name: r.name, net: r.net, miles: Math.round(r.units * ((rules.units[r.unit] || {}).miles || 0)), rewardValue: r.value, fees: r.fee, units: r.units, unit: r.unit, credited: r.credited,
      lines: r.lines.map((l) => l.label + ": " + l.units + " " + r.unit + " on HK$" + l.spend), feeLines: (r.feeLines || []).map((l) => l.label + ": " + l.amount), warnings: r.warnings, notes: r.notes })),
    settlement: p.currency === "dcc" || p.currency === "fx" ? E.settlementChoice(rules, p, wallet, tx, settings) : undefined,
    targets: E.targetsFor(promos, tx, wallet, settings.registrations, p, rules, settings.offerStart),
  });
} else if (cmd === "offers") out(E.promoStatus(promos, tx, wallet, settings.registrations, date, settings.offerStart));
else if (cmd === "caps") out(E.capStatus(rules, wallet, tx, settings, date).filter((c) => c.active));
else if (cmd === "predict") out(E.predictCredited(rules, tx, settings, opt("card"), opt("from"), opt("to")));
else {
  console.error("Commands: recommend, offers, caps, predict, parse. See the comment at the top of this file.");
  process.exit(1);
}
