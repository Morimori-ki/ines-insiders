#!/usr/bin/env node
// Code checks for agent 01 (card rebate). Run: node evals/checks/card_rebate.js
// Scores: best-card accuracy, value accuracy (±HK$0.05), warnings shown, seasonal-offer progress.
const path = require("path");
const root = path.join(__dirname, "..", "..");
const E = require(path.join(root, "agents/01-card-rebate/src/engine.js"));
const rules = require(path.join(root, "agents/01-card-rebate/data/rules.json"));
const promos = require(path.join(root, "agents/01-card-rebate/data/promos.json"));
const set = require(path.join(root, "evals/test_sets/01-card-rebate/cases.json"));
const P = require(path.join(root, "agents/01-card-rebate/src/parse.js"));
const parseSet = require(path.join(root, "evals/test_sets/01-card-rebate/parse_cases.json"));

const TOL = 0.05;
let checks = 0, passed = 0, bestOk = 0, bestTotal = 0;
const failures = [];
function check(caseId, label, ok, detail) {
  checks++;
  if (ok) passed++;
  else failures.push(caseId + " · " + label + (detail ? " · " + detail : ""));
  return ok;
}

for (const c of set.cases) {
  const settings = Object.assign({ mileValue: 0.1 }, c.settings || {});
  const res = E.recommend(rules, c.purchase, c.wallet || set.wallet, c.history || [], settings);
  const by = Object.fromEntries(res.map((r) => [r.card, r]));
  const x = c.expect;
  if (x.best) {
    bestTotal++;
    if (check(c.id, "best card", res[0].card === x.best, "got " + res[0].card + " (" + res[0].net + ")")) bestOk++;
  }
  if (x.bestNet !== undefined) {
    bestTotal++;
    if (check(c.id, "best net", Math.abs(res[0].net - x.bestNet) <= TOL, "got " + res[0].net)) bestOk++;
  }
  for (const [card, v] of Object.entries(x.net || {})) {
    check(c.id, "net " + card, by[card] && Math.abs(by[card].net - v) <= TOL, "want " + v + " got " + (by[card] && by[card].net));
  }
  for (const [card, text] of Object.entries(x.warning || {})) {
    check(c.id, "warning " + card, by[card] && by[card].warnings.some((w) => w.includes(text)), JSON.stringify(by[card] && by[card].warnings));
  }
  for (const card of x.absent || []) check(c.id, "absent " + card, !by[card]);
  if (x.settlement) {
    const sc = E.settlementChoice(rules, c.purchase, c.wallet || set.wallet, c.history || [], settings);
    check(c.id, "settlement better", sc && sc.better === x.settlement.better, JSON.stringify(sc));
    check(c.id, "settlement saving", sc && Math.abs(sc.saving - x.settlement.saving) <= TOL, JSON.stringify(sc));
  }
}

for (const c of set.promoCases) {
  const st = E.promoStatus(promos, c.history, set.wallet, c.registrations, c.date);
  const by = Object.fromEntries(st.map((p) => [p.id, p]));
  for (const [pid, reqs] of Object.entries(c.expect)) {
    if (pid === "alert") continue;
    for (const [rid, want] of Object.entries(reqs)) {
      const r = by[pid] && by[pid].requirements.find((q) => q.id === rid);
      for (const [k, v] of Object.entries(want)) check(c.id, pid + "." + rid + "." + k, r && Math.abs(r[k] - v) <= TOL, "want " + v + " got " + (r && r[k]));
    }
  }
  for (const [pid, text] of Object.entries(c.expect.alert || {})) {
    check(c.id, "alert " + pid, by[pid] && by[pid].alerts.some((a) => a.text.includes(text)));
  }
}

let moBest = 0, moBestTotal = 0;
for (const c of set.merchantCases || []) {
  const settings = { mileValue: 0.1, promos, registrations: c.registrations || {} };
  const res = E.recommend(rules, c.purchase, set.wallet, c.history || [], settings);
  const by = Object.fromEntries(res.map((r) => [r.card, r]));
  const x = c.expect;
  if (x.best) { moBestTotal++; if (check(c.id, "best card", res[0].card === x.best, "got " + res[0].card + " (" + res[0].net + ")")) moBest++; }
  if (x.bestNet !== undefined) { moBestTotal++; if (check(c.id, "best net", Math.abs(res[0].net - x.bestNet) <= TOL, "got " + res[0].net)) moBest++; }
  for (const [card, v] of Object.entries(x.net || {})) check(c.id, "net " + card, by[card] && Math.abs(by[card].net - v) <= TOL, "want " + v + " got " + (by[card] && by[card].net));
  for (const [card, v] of Object.entries(x.offerIfRegistered || {})) { const o = (by[card].merchantOffers || [])[0]; check(c.id, "if registered " + card, o && !o.registered && o.units === v, JSON.stringify(o)); }
}

let credOk = 0, credTotal = 0;
for (const c of set.creditCases || []) {
  const r = E.predictCredited(rules, c.history, { mileValue: 0.1 }, c.card, c.from, c.to);
  for (const [k, v] of Object.entries(c.expect)) {
    credTotal++;
    const got = k === "items" ? JSON.stringify(r.items.map((i) => i.credited)) : r[k];
    const ok = k === "items" ? got === JSON.stringify(v) : Math.abs(got - v) <= 0.01;
    if (check("credit: " + c.id, k, ok, "want " + JSON.stringify(v) + " got " + got)) credOk++;
  }
}

let fieldsOk = 0, fieldsTotal = 0;
for (const c of parseSet.cases) {
  const r = P.quickParse(c.text);
  for (const [k, v] of Object.entries(c.expect)) {
    fieldsTotal++;
    if (check("parse: " + c.text, k, r[k] === v, "want " + v + " got " + r[k])) fieldsOk++;
  }
}

const summary = {
  agent: "01-card-rebate",
  rulesVersion: rules.version,
  cases: set.cases.length + set.promoCases.length,
  bestCardAccuracy: bestOk + "/" + bestTotal,
  merchantOfferBest: moBest + "/" + moBestTotal,
  creditingChecks: credOk + "/" + credTotal,
  descriptionFieldsRead: fieldsOk + "/" + fieldsTotal,
  checksPassed: passed + "/" + checks,
  failures,
};
console.log(JSON.stringify(summary, null, 2));
process.exit(failures.length ? 1 : 0);
