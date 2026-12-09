#!/usr/bin/env node
// Code checks for the finance playbook. Run: node evals/checks/finance.js
// Expected values are hand-worked (evals/test_sets/finance/cases.json). Money is checked to ±HK$0.01.
const path = require("path");
const root = path.join(__dirname, "..", "..");
const E = require(path.join(root, "playbooks/finance/src/engine.js"));
const P = require(path.join(root, "playbooks/finance/src/parse.js"));
const cats = require(path.join(root, "playbooks/finance/data/categories.json"));
const set = require(path.join(root, "evals/test_sets/finance/cases.json"));

const TOL = 0.01;
let checks = 0, passed = 0;
const failures = [];
const score = {};
function check(area, id, label, ok, detail) {
  checks++; score[area] = score[area] || [0, 0]; score[area][1]++;
  if (ok) { passed++; score[area][0]++; } else failures.push(area + " · " + id + " · " + label + (detail ? " · " + detail : ""));
  return ok;
}
const eq = (a, b) => (typeof b === "number" ? typeof a === "number" && Math.abs(a - b) <= TOL : a === b);

// 1. Reading a typed line
for (const c of set.parse.cases) {
  const r = P.parse(c.text, cats, { today: set.parse.today, fx: set.parse.fx });
  for (const [k, v] of Object.entries(c.expect)) check("parse", c.text, k, eq(r[k], v), "want " + v + " got " + r[k]);
}

// 2. Month totals, both currencies, refunds, top-ups and transfers, weekly window
{
  const T = set.totals, x = T.expect;
  const m = E.monthTotals(T.tx, "2026-12", T.settings, T.today);
  check("totals", "month", "HK$", eq(m.hkd, x.month.hkd), "got " + m.hkd);
  check("totals", "month", "£", eq(m.gbp, x.month.gbp), "got " + m.gbp);
  check("totals", "month", "count", m.count === x.month.count, "got " + m.count);
  check("totals", "month", "last month HK$", eq(m.prev.hkd, x.month.prevHkd), "got " + m.prev.hkd);
  check("totals", "month", "last month £", eq(m.prev.gbp, x.month.prevGbp), "got " + m.prev.gbp);
  for (const [cat, want] of Object.entries(x.byCategory)) {
    const got = m.byCategory.find((c) => c.category === cat) || {};
    for (const [k, v] of Object.entries(want)) check("totals", "category " + cat, k, eq(got[k], v), "got " + got[k]);
  }
  for (const [meth, v] of Object.entries(x.byMethod)) { const got = m.byMethod.find((b) => b.method === meth) || {}; check("totals", "method " + meth, "HK$", eq(got.hkd, v), "got " + got.hkd); }
  check("totals", "top-ups and transfers", "left out", !m.entries.some((e) => e.kind === "topup" || e.kind === "transfer"));
  const w = E.weekly(T.tx, T.today, T.settings, {});
  check("totals", "weekly", "from", w.from === x.weekly.from, "got " + w.from);
  check("totals", "weekly", "to", w.to === x.weekly.to, "got " + w.to);
  check("totals", "weekly", "HK$", eq(w.week.hkd, x.weekly.hkd), "got " + w.week.hkd);
  check("totals", "weekly", "week before", eq(w.prevWeek.hkd, x.weekly.prevHkd), "got " + w.prevWeek.hkd);
  check("totals", "weekly", "top categories", JSON.stringify(w.week.top.map((t) => t.category)) === JSON.stringify(x.weekly.top), JSON.stringify(w.week.top));
  const tw = E.weekly(T.tx, T.today, T.settings, {}, { thisWeek: true });
  check("totals", "this week", "from", tw.from === x.thisWeek.from, "got " + tw.from);
  check("totals", "this week", "to", tw.to === x.thisWeek.to, "got " + tw.to);
  check("totals", "this week", "HK$", eq(tw.week.hkd, x.thisWeek.hkd), "got " + tw.week.hkd);
}

// 3. Repeating payments
for (const c of set.repeats.cases) {
  const tx = set.totals.tx.concat(c.extra);
  const dec = E.monthTotals(tx, "2026-12", set.repeats.settings, set.repeats.today);
  const nov = E.monthTotals(tx, "2026-11", set.repeats.settings, set.repeats.today);
  const cat = (m, k) => (m.byCategory.find((x) => x.category === k) || { hkd: 0 }).hkd;
  check("repeats", c.id, "December HK$", eq(dec.hkd, c.expect.dec), "got " + dec.hkd);
  check("repeats", c.id, "November HK$", eq(nov.hkd, c.expect.nov), "got " + nov.hkd);
  check("repeats", c.id, "December rent and bills", eq(cat(dec, "home"), c.expect.decHome), "got " + cat(dec, "home"));
  check("repeats", c.id, "December health (gym not due yet)", eq(cat(dec, "health"), c.expect.decHealth), "got " + cat(dec, "health"));
}

// 4. Budgets and alerts
for (const c of set.budgets.cases) {
  const st = E.budgetStatus(set.budgets.tx, set.budgets.settings.budgets, c.today, set.budgets.settings);
  for (const [cat, want] of Object.entries(c.expect)) {
    const got = st.find((s) => s.category === cat) || {};
    for (const [k, v] of Object.entries(want)) check("budgets", c.id + " " + cat, k, eq(got[k], v), "want " + v + " got " + got[k]);
  }
  if (c.alertOrder) {
    const al = E.budgetAlerts(st, {});
    check("budgets", c.id, "alert order", JSON.stringify(al.map((a) => a.category)) === JSON.stringify(c.alertOrder), JSON.stringify(al.map((a) => a.category)));
    check("budgets", c.id, "over alert wording", al[0] && al[0].text.includes("HK$50 over"), al[0] && al[0].text);
  }
}
{
  const M = set.budgets.monthlyShops;
  const got = E.budgetStatus(M.tx, M.budgets, M.today, { fx: {} })[0] || {};
  for (const [k, v] of Object.entries(M.expect)) check("budgets", "monthly charges counted once", k, eq(got[k], v), "want " + v + " got " + got[k]);
}

// 5. Things worth a look
{
  const U = set.unusual;
  const got = E.unusual(U.tx, U.today, U.settings);
  check("unusual", "all", "count", got.length === U.expect.length, "got " + got.length + ": " + got.map((g) => g.type + " " + g.ids.join(",")).join(" | "));
  for (const w of U.expect) {
    const hit = got.find((g) => g.type === w.type && (!w.ids || JSON.stringify([...g.ids].sort()) === JSON.stringify([...w.ids].sort())) && (!w.text || g.text.includes(w.text)));
    check("unusual", w.type + " " + (w.ids || []).join(","), "found", !!hit);
  }
}

// 6. Copying Cash rebate purchases
for (const c of set.fromCashRebate) {
  const r = E.fromCashRebate(c.in, cats);
  for (const [k, v] of Object.entries(c.expect)) check("cash-rebate copy", c.in.id, k, v === null ? r[k] === undefined : eq(r[k], v), "want " + v + " got " + r[k]);
}

// 7. Matching a card statement to what's logged
{
  const S = set.statement;
  const r = E.matchStatement(S.lines, S.tx, S.card);
  S.expect.forEach((v, i) => {
    check("statement", "line " + (i + 1), "status", r[i] && r[i].status === v, "got " + (r[i] && r[i].status));
    check("statement", "line " + (i + 1), "match", r[i] && r[i].match === S.matches[i], "got " + (r[i] && r[i].match));
  });
}

const summary = { playbook: "finance", checksPassed: passed + "/" + checks, byArea: Object.fromEntries(Object.entries(score).map(([k, v]) => [k, v[0] + "/" + v[1]])), failures };
console.log(JSON.stringify(summary, null, 2));
process.exit(failures.length ? 1 : 0);
