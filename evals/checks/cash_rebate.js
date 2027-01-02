#!/usr/bin/env node
// Code checks for the cash-rebate playbook. Run: node evals/checks/cash_rebate.js
// Scores: best-card accuracy, value accuracy (±HK$0.05), warnings shown, seasonal-offer progress.
const path = require("path");
const root = path.join(__dirname, "..", "..");
const E = require(path.join(root, "playbooks/cash-rebate/src/engine.js"));
const rules = require(path.join(root, "playbooks/cash-rebate/data/rules.json"));
const promos = require(path.join(root, "playbooks/cash-rebate/data/promos.json"));
const set = require(path.join(root, "evals/test_sets/cash-rebate/cases.json"));
const P = require(path.join(root, "playbooks/cash-rebate/src/parse.js"));
const parseSet = require(path.join(root, "evals/test_sets/cash-rebate/parse_cases.json"));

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
  const settings = Object.assign({}, c.settings || {});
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
  for (const [card, v] of Object.entries(x.units || {})) check(c.id, "units " + card, by[card] && Math.abs(by[card].units - v) <= TOL, "want " + v + " got " + (by[card] && by[card].units));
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

// Each card keeps its own bank's rates (Ines, 26 Dec 2026: "do not mix it up"). Typed here from the bank and Cathay pages, never read from rules.json:
// card: [reward unit, units that make HK$1 in cash (0 = no cash rate), units that make 1,000 miles (0 = can't be converted)]
const RATES = {
  "hsbc-red": ["RC", 1, 100], "hsbc-vs": ["RC", 1, 100], "hsbc-premier": ["RC", 1, 100], // $1 = 10 miles
  "hsbc-everymile": ["RCE", 1, 50], // $1 = 20 miles, on this card only
  "amex-explorer": ["AEP", 300, 18000], // 3,000 points = HK$10, 18,000 points = 1,000 miles
  "hs-cuhk": ["FUN", 1, 0],
  "hs-enjoy": ["YUU", 200, 0], // 200 yuu Points = HK$1, no miles
  "aeon-purple": ["ABP", 250, 31250], // 100,000 points = HK$400, 25,000 points = 800 miles
  "citi-pm": ["MILE", 205 / 12, 1000], // counted in miles: 12 points = 1 mile, 205 points = HK$1
  "citi-rewards": ["CPT", 270, 15000], // 15 points = 1 mile, 270 points = HK$1
  "dbs-black": ["DBSB", 1, 48], "dbs-eminent-vs": ["DBSE", 1, 72], "dbs-eminent-pt": ["DBSE", 1, 72],
  "sc-cathay": ["CXM", 0, 1000], "sc-simply": ["SCC", 1, 0],
};
for (const c of rules.cards) {
  const want = RATES[c.id], u = rules.units[c.unit] || {};
  if (!check("rates", c.id + " is pinned", !!want)) continue;
  check("rates", c.id + " reward", c.unit === want[0], c.unit);
  check("rates", c.id + " cash", want[1] ? Math.abs(1 / u.cash - want[1]) < 0.001 : !u.cash, String(u.cash));
  check("rates", c.id + " miles", want[2] ? Math.abs(1000 / u.miles - want[2]) < 0.001 : !u.miles, String(u.miles));
  check("rates", c.id + " HK$ value", Math.abs(E.unitValue(rules, c.unit) - (want[1] ? 1 / want[1] : 0)) < 1e-6);
}

// Tax offers pay by tier and need other spending too; a reached rate keeps paying (found by the independent review, 26 Dec 2026)
{
  const T = (card, regs, hist, p) => E.targetsFor(promos, hist, [card], regs, Object.assign({ date: "2026-12-26" }, p), rules);
  const h = (amount, category) => ({ date: "2026-12-05", card: "hsbc-red", amount, category }), hs = { "hs-visa-tax-2026": "2026-11-25" }, hk = { "hsbc-tax-2026": "2026-11-25" };
  for (const [amount, want] of [[10000, 80], [50000, 150], [100000, 250], [200000, 350], [300000, 700]]) {
    const g = T("hs-cuhk", hs, [], { amount, category: "tax" })[0].gain;
    check("tax-tiers", "Hang Seng " + amount, g.units === want && g.needs.left === 5000 && g.kind === "share", JSON.stringify(g));
  }
  for (const [amount, want] of [[30000, 50], [50000, 100], [75000, 150], [100000, 300], [200000, 400]]) {
    const g = T("hsbc-red", hk, [h(15000, "shopping")], { amount, category: "tax" })[0].gain;
    check("tax-tiers", "HSBC " + amount + ", other spending met", g.units === want && !g.needs && g.kind === "complete", JSON.stringify(g));
  }
  // 50,000 paid earlier ($100) + 50,000 now = the 100,000 tier ($300): this payment adds $200
  const add = T("hsbc-red", hk, [h(15000, "shopping"), h(50000, "tax")], { amount: 50000, category: "tax" }).find((t) => t.req === "tax30k");
  check("tax-tiers", "second payment adds the difference", add && add.gain.units === 200, JSON.stringify(add && add.gain));
  // HK$16,000 logged: the 3% is certain (1,000 x 3% = 30), the 5% still depends on HK$30,000
  const w = T("hsbc-red", { "hsbc-winter-2026": "2026-12-01" }, [h(16000, "shopping")], { amount: 1000, category: "dining" });
  const g3 = w.find((t) => t.req === "t15k"), g5 = w.find((t) => t.req === "t30k");
  check("reached-rate", "3% certain", g3 && g3.gain.units === 30 && g3.gain.reached, JSON.stringify(g3));
  check("reached-rate", "5% still open", g5 && g5.gain.units === 50 && !g5.gain.reached, JSON.stringify(g5));
  const n = E.recommend(rules, { date: "2026-12-26", amount: 500, category: "dining" }, ["dbs-eminent-vs"], [], { registrations: { "dbs-eminent-2026": "2026-12-01" } })[0];
  check("registered", "no 'needs registration' note once registered", !n.notes.some((x) => /needs registration/.test(x)), n.notes.join(" "));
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

// Starting amounts: spending from before the log began (Agnes, 26 Dec 2026). Every number is worked out by hand.
{
  const W = "hsbc-winter-2026", H = "hs-winter-2026", regs = { [W]: "2026-12-01", [H]: "2026-12-02" }, all = ["hsbc-red", "hsbc-vs", "hs-cuhk"];
  const h = (id, date, amount, card, more) => Object.assign({ id, date, amount, card, category: "shopping" }, more);
  const at = (hist, starts, date, regs1) => (pid, rid) => E.promoStatus(promos, hist, all, regs1 || regs, date || "2026-12-26", starts).find((p) => p.id === pid).requirements.find((r) => r.id === rid);
  const is = (label, got, want) => check("starting amount", label, got === want, "want " + want + " got " + got);
  const st = { [W]: { on: "2026-12-20", amounts: { t15k: 8000, t30k: 8000, "t15k:bonus": 4000, "t30k:bonus": 4000 } } };
  const hist = [h("a", "2026-12-10", 1000, "hsbc-red"), h("b", "2026-12-20", 300, "hsbc-red"), h("c", "2026-12-21", 500, "hsbc-vs")];
  is("no starting amount: every purchase counts", at(hist)(W, "t15k").spent, 1800);
  is("earlier and same-day purchases are inside it, later ones on top", at(hist, st)(W, "t15k").spent, 8500);
  is("a requirement with no amount still counts the log", at(hist, st)(W, "visa58k").spent, 500);
  const today = { [W]: { on: "2026-12-26", amounts: { t15k: 8000 }, seen: ["d"] } }, same = [h("d", "2026-12-26", 200, "hsbc-red"), h("e", "2026-12-26", 70, "hsbc-red")];
  is("same day: logged before is inside, logged after is added", at(same, today)(W, "t15k").spent, 8070);
  is("zero is an amount too", at(hist, { [W]: { on: "2026-12-20", amounts: { t15k: 0 } } })(W, "t15k").spent, 500);
  is("not registered: ignored", at(hist, st, null, {})(W, "t15k").spent, 0);
  is("entered for a day before registration: ignored", at(hist, st, null, { [W]: "2026-12-21" })(W, "t15k").spent, 500);
  // Hang Seng counts Reward 1 by month and Reward 3 over the whole offer
  const hs = { [H]: { on: "2026-12-26", amounts: { "r1-6k": 7000, "r1-12k": 7000, "r3-60k": 7000 } } }, jan = [h("j", "2027-01-03", 900, "hs-cuhk")];
  is("this month's reward is reached", at([], hs)(H, "r1-6k").done, true);
  is("a new month starts again", at(jan, hs, "2027-01-05")(H, "r1-6k").spent, 900);
  is("the whole-offer total carries on", at(jan, hs, "2027-01-05")(H, "r3-60k").spent, 7900);
  // Choosing a card: HK$14,500 so far, dining HK$1,000 reaches HK$15,000; 3% is $30, but HK$4,000 of dining leaves only $150 - $120 = $30
  const T = (starts, amount, date) => E.targetsFor(promos, [], ["hsbc-red"], { [W]: "2026-12-01" }, { date: date || "2026-12-26", amount, category: "dining" }, rules, starts);
  const s2 = (dine) => ({ [W]: { on: "2026-12-20", amounts: { t15k: 14500, t30k: 14500, "t15k:bonus": dine, "t30k:bonus": dine } } });
  const t1 = T(s2(4000), 1000).find((t) => t.req === "t15k");
  check("starting amount", "the purchase that reaches the target", t1 && t1.left === 500 && t1.gain.reached && t1.gain.units === 30, JSON.stringify(t1));
  is("part of the 3% limit is already used", T(s2(4500), 1000).find((t) => t.req === "t15k").gain.units, 15);
  is("an old purchase is in the amount already", T(s2(4000), 1000, "2026-12-15").length, 0);
  // The form asks once for requirements that count the same purchases
  const F = (pid, date, wallet) => E.startFields(promos.promos.find((p) => p.id === pid), wallet || all, date).map((f) => f.keys.join("+")).join(" | ");
  is("HSBC boxes", F(W, "2026-12-26"), "t15k+t30k | t15k:bonus+t30k:bonus | visa58k");
  is("HSBC boxes with only a Visa", F(W, "2026-12-26", ["hsbc-vs"]), "t15k+t30k+visa58k | t15k:bonus+t30k:bonus");
  is("Hang Seng boxes in December", F(H, "2026-12-26"), "r1-6k+r1-12k+r3-60k | r2-visa");
  is("Hang Seng boxes in January", F(H, "2027-01-05"), "r1-6k+r1-12k | r2-visa | r3-60k");
  is("one single purchase: nothing to ask", F("dbs-winter-2026", "2026-12-26", ["dbs-black"]), "");
}

let moBest = 0, moBestTotal = 0;
for (const c of set.merchantCases || []) {
  const settings = { promos, registrations: c.registrations || {} };
  const res = E.recommend(rules, c.purchase, set.wallet, c.history || [], settings);
  const by = Object.fromEntries(res.map((r) => [r.card, r]));
  const x = c.expect;
  if (x.best) { moBestTotal++; if (check(c.id, "best card", res[0].card === x.best, "got " + res[0].card + " (" + res[0].net + ")")) moBest++; }
  if (x.bestNet !== undefined) { moBestTotal++; if (check(c.id, "best net", Math.abs(res[0].net - x.bestNet) <= TOL, "got " + res[0].net)) moBest++; }
  for (const [card, v] of Object.entries(x.net || {})) check(c.id, "net " + card, by[card] && Math.abs(by[card].net - v) <= TOL, "want " + v + " got " + (by[card] && by[card].net));
  for (const [card, v] of Object.entries(x.offerUnits || {})) { const o = (by[card].merchantOffers || [])[0]; check(c.id, "offer units " + card, o && o.registered && o.units === v, JSON.stringify(o)); }
  for (const [card, v] of Object.entries(x.offerIfRegistered || {})) { const o = (by[card].merchantOffers || [])[0]; check(c.id, "if registered " + card, o && !o.registered && o.units === v, JSON.stringify(o)); }
}

let credOk = 0, credTotal = 0;
for (const c of set.creditCases || []) {
  const r = E.predictCredited(rules, c.history, {}, c.card, c.from, c.to);
  for (const [k, v] of Object.entries(c.expect)) {
    credTotal++;
    const got = k === "items" ? JSON.stringify(r.items.map((i) => i.credited)) : r[k];
    const ok = k === "items" ? got === JSON.stringify(v) : Math.abs(got - v) <= 0.01;
    if (check("credit: " + c.id, k, ok, "want " + JSON.stringify(v) + " got " + got)) credOk++;
  }
}

// Registered spend targets: which cards a purchase counts toward (hand-worked from the offer terms).
for (const c of set.targetCases || []) {
  const got = E.targetsFor(promos, c.history || [], c.wallet || set.wallet, c.registrations || {}, c.purchase, rules, 0.1);
  for (const [promo, want] of Object.entries(c.expect)) {
    const matches = got.filter((t) => t.promo === promo);
    if (want === null) { check(c.id, promo + " absent", !matches.length, matches.length ? "got " + JSON.stringify(matches.map((t) => t.cards)) : ""); continue; }
    const t = want.req ? matches.find((x) => x.req === want.req) : matches[0];
    check(c.id, promo + " present", !!t, "missing (got " + JSON.stringify(matches.map((x) => x.req)) + ")");
    if (!t) continue;
    if (want.req) check(c.id, promo + " req", t.req === want.req, "got " + t.req);
    if (want.spent !== undefined) check(c.id, promo + " spent", Math.abs(t.spent - want.spent) < 0.01, "got " + t.spent);
    if (want.gain) check(c.id, promo + " gain", t.gain && t.gain.kind === want.gain.kind && Math.abs(t.gain.units - want.gain.units) < 0.01, "got " + JSON.stringify(t.gain));
    if (want.cards) check(c.id, promo + " cards", JSON.stringify([...t.cards].sort()) === JSON.stringify([...want.cards].sort()), "got " + JSON.stringify(t.cards));
  }
}

// The Hang Seng tuition target counts exactly what the card's own tuition rates pay on.
{
  const earn = rules.cards.find((c) => c.id === "hs-cuhk").earn, when = (id) => earn.find((e) => e.id === id).when;
  const got = promos.promos.find((p) => p.id === "hs-tuition-2026").requirements[0].onlyWhen;
  check("hs-tuition-2026", "target matches the rates", JSON.stringify(got) === JSON.stringify({ any: [when("cuhk-tuition-ebanking"), when("cuhk-tuition")] }), "onlyWhen differs from rules.json");
}

// Every spend target must say where spend counts (onlyWhen, or anyRegion: true once the terms are read)
// and leave out tax, unless it is marked "unchecked" with what isn't confirmed. Added 26 Dec 2026 after the
// HSBC tax target counted HKD charged by overseas merchants (Agoda) that its terms leave out.
for (const p of promos.promos) for (const r of p.requirements || []) {
  if (r.onlyCategory) continue;
  const where = !!r.onlyWhen || r.anyRegion === true;
  const tax = (r.excludeCategory || []).includes("tax");
  check("lint: " + p.id + "." + r.id, "where spend counts and tax excluded, or marked unchecked", (where && tax) || typeof r.unchecked === "string",
    "onlyWhen/anyRegion " + where + ", tax excluded " + tax);
}

let fieldsOk = 0, fieldsTotal = 0;
for (const c of parseSet.cases) {
  const r = P.quickParse(c.text);
  for (const [k, v] of Object.entries(c.expect)) {
    fieldsTotal++;
    if (check("parse: " + c.text, k, r[k] === v, "want " + v + " got " + r[k])) fieldsOk++;
  }
}

// Miles and cash rates: the amounts the banks publish, typed out by hand (read 25 Dec 2026), and a source for every rate.
const PUBLISHED = { RC: [10, 1], RCE: [20, 1], AEP: [1000, 18000], MILE: [1500, 1500], CPT: [1200, 18000], DBSB: [1000, 48], DBSE: [1000, 72], CXM: [1, 1], FUN: [0, 1], YUU: [0, 200], ABP: [800, 25000], SCC: [0, 1], KD: [0, 1] }; // [miles, units]
for (const [id, u] of Object.entries(rules.units)) {
  const [miles, units] = PUBLISHED[id] || [];
  check("unit " + id, "miles rate", units > 0 && Math.abs(u.miles * units - miles) < 0.001, "got " + u.miles);
  check("unit " + id, "says where each rate comes from", ["bank", "absent"].includes(u.milesBasis) && ["bank", "app", "example", "blog", "absent"].includes(u.cashBasis) && !!u.checked && (id === "KD" || (u.sources || []).length > 0));
}

// Standard Chartered's terms are unclear on paying by AlipayHK or WeChat Pay: the answer must say so, and only then.
for (const id of ["sc-cathay", "sc-simply"]) for (const payment of ["ewallet", "card", "ewallet_topup"]) {
  const r = E.recommend(rules, { date: "2026-12-26", amount: 500, payment }, [id], [], {})[0];
  check(id + " " + payment, "unclear-terms warning", (r.unsure.length > 0) === (payment === "ewallet"));
}

// CUHK tuition by card: point to e-Banking, whichever card wins; no tip once it is paid that way, at a listed college, or after the offer ends.
for (const [label, p, want] of [["by card", { merchant: "CUHK" }, 1], ["no school named", {}, 1], ["by e-Banking", { merchant: "CUHK", payment: "billpay" }, 0], ["listed college", { merchant: "HKCC" }, 0], ["exam body without the word exam", { merchant: "HKICPA" }, 1], ["exam fee", { merchant: "HKICPA exam" }, 0], ["a school's bill that may be tuition", { merchant: "HKU library fee", payment: "billpay", category: undefined }, 1], ["school not recognised", { merchant: "LU" }, 1], ["bare Hong Kong name", { merchant: "City University", payment: "billpay" }, 0], ["2027", { date: "2027-01-05" }, 0]]) {
  const r = E.recommend(rules, Object.assign({ date: "2026-12-26", amount: 5000, category: "tuition" }, p), ["hs-cuhk", "citi-pm"], [], {});
  check("tuition tip " + label, "tips", r.flatMap((x) => x.tips).length === want);
}

// From typed words to HK$ on the Hang Seng CUHK card: only the places in clause 6 of the tuition offer earn 2.4%, paid the right way.
for (const [text, want] of [
  ["CUHK tuition 5000 e-banking", 120], ["The University of Hong Kong tuition 5000 online banking", 120], ["Hong Kong Baptist University tuition 5000 e-banking", 120], ["嶺南大學學費 5000 網上理財", 120], ["香港珠海學院學費 5000 網上理財", 120], ["VTC tuition 5000 e-banking", 120],
  ["HKUST tuition 5000", 20], ["CUHK tuition 5000", 20], ["VTC tuition 5000 PPS", 20],
  ["HKU SPACE course fee 5000 e-banking", 0], ["香港大學專業進修學院學費 5000 網上理財", 0], ["Harrow tuition 5000 e-banking", 0], ["ACCA exam fee 3000 e-banking", 0], ["CUHK Shenzhen tuition 5000 hkd online banking", -50], ["tuition 5000 e-banking", 0],
  ["Hong Kong Community College tuition 5000", 120], ["School of Continuing and Professional Studies CUHK tuition 5000", 120], ["中大專業進修學院學費 5000", 120], ["HKBU College of International Education tuition 5000", 120], ["Lingnan Institute of Further Education tuition 5000", 120],
  ["HKCC tuition 5000 e-banking", 100],
  ["CFA exam 8000", 192], ["HKICPA QP exam 3000", 72], ["Hong Kong Institute of Certified Public Accountants exam fee 3000", 72], ["香港會計師公會考試費 3000", 72], ["Hong Kong Management Association exam fee 1000", 24],
  ["特許公認會計師公會考試費 3000", 12], ["澳洲會計師公會考試費 3000", 12], ["CPA Australia exam fee 3000", 12], ["HKMA diploma course fee 5000", 20], ["Kaplan CFA course fee 8000", 32],
  ["Eslite 500", 12], ["Academic and Professional Book Centre 500", 12], ["HKCC canteen 100", 0.4], ["3 course dinner near HKU 500", 2], ["5000 Education University tuition e-banking", 120], ["tuition fee Baptist University 5000 e-banking", 120], ["HK$5000 Metropolitan University tuition e-banking", 120],
  ["交理工大學學費 5000 網上理財", 120], ["繳交科技大學學費 5000 網上理財", 120], ["港大李嘉誠醫學院學費 5000 網上理財", 120], ["Hong Kong University tuition 5000 e-banking", 120], ["City University tuition 5000 e-banking", 120],
  ["Poly U tuition 5000 e-banking", 120], ["恆生大學學費 5000 網上理財", 120], ["HKU semester fee 5000 e-banking", 120], ["CFA考試教材 1000", 4], ["CUHK fees 5000 e-banking", 120], ["幫囡囡交香港大學學費 5000元 網上理財", 120], ["City University school fee 5000 e-banking", 120], ["paid City University fee 5000 e-banking today", 120], ["Baptist University composition fee 5000 bank bill payment", 120], ["HKCC semester fee 5000", 120], ["香港專上學院學期費 5000", 120], ["HKU library fee 5000", 20], ["HKCC semester fee 5000 e-banking", 100], ["HKU fee 5000 bank bill payment", 120], ["paid HKU fee 5000 e-banking today", 120], ["HKU composition fee 5000 e-banking", 120], ["港大學期費 5000 網上理財", 120], ["The Chinese University of Hong Kong fee 5000 e-banking", 120], ["HKUST accommodation fee 8000 e-banking", 0], ["PolyU student halls fee 8000 e-banking", 0], ["CUHK medical centre fee 3000 e-banking", 0], ["Lingnan Garden management fee 2500 e-banking", 0],
  ["HKU School of Professional and Continuing Education tuition 5000 e-banking", 0], ["Hong Kong University School of Professional and Continuing Education tuition 5000 e-banking", 0], ["CityU School of Continuing and Professional Education tuition 5000 e-banking", 0], ["PolyU School of Professional Education and Executive Development tuition 5000 e-banking", 0], ["HKMU Li Ka Shing School of Professional and Continuing Education tuition 5000 e-banking", 0], ["CUHK School of Continuing and Professional Studies tuition 5000", 120], ["golf course green fee CUHK 1000", 4], ["中大醫院 身體檢查課程 1000", 4], ["台灣會計師公會考試費 3000 hkd", -105.38], ["Lingnan Hang Yee Memorial Secondary tuition 5000 e-banking", 0], ["CityU residence semester rent 7000", 28],
  ["CFA考試班 8000", 32], ["CFA exam books 800", 3.2], ["CFA exam tutorial 3000", 12], ["Lingnan tuition 5000 e-banking", 120], ["Chu Hai tuition 5000 e-banking", 120], ["Lingnan University tuition 5000 e-banking", 120],
  ["理工大學學費 5000 網上理財", 120], ["北京理工大學學費 5000 hkd 網上理財", -50], ["Manchester Metropolitan University tuition 5000 e-banking", 0], ["HKMU LiPACE tuition 5000 e-banking", 0], ["piano tuition 3000", 12],
]) {
  const q = P.quickParse(text), r = E.recommend(rules, Object.assign({ date: "2026-12-26" }, q), ["hs-cuhk"], [], {})[0];
  check("typed: " + text, "HK$", Math.abs(r.net - want) < 0.01, "want " + want + " got " + r.net + " (" + [q.merchant, q.category, q.payment, q.currency].join(", ") + ")");
}
// Whole words only. "54.9 Mannings toothbrush" was read as Thai baht ("tooTHBrush"), and "Americano 38" as US dollars (Ines, 26 Dec 2026).
for (const [text, cur, category] of [
  ["54.9 Mannings toothbrush", undefined, "shopping"], ["Americano 38", undefined, "dining"], ["American Express fee 200", undefined], ["Chromecast 400", undefined], ["Fleur 200", undefined], ["cayenne pepper 20", undefined], ["Paris Baguette 40", undefined],
  ["mop 80", undefined], ["CNY dinner 3000", undefined, "dining"], ["trainers 800", undefined, "shopping"], ["watermelon 40", undefined, undefined], ["cabbage 12", undefined, undefined], ["dinner tonight St Regis 2000", undefined, "hoteldining"], ["2000 hotel buffet dinner", undefined, "hoteldining"], ["hotel buffet 800", undefined, "hoteldining"], ["buffet 800", undefined, "dining"], ["3000 hotel", undefined, "travel"], ["hotel 2 nights breakfast 1200", undefined, "travel"], ["lunch 759", undefined, "dining"],
  ["500 thb massage", "THB"], ["THB500", "THB"], ["200 baht", "THB"], ["30 euros", "EUR"], ["1200yen", "JPY"], ["USD30", "USD"], ["80 mop", "MOP"], ["MOP 80", "MOP"], ["dinner 800 cny", "CNY"], ["dinner Rome 40", "EUR"],
]) {
  const q = P.quickParse(text);
  check("whole words: " + text, "currency and category", q.fxCurrency === cur && (cur || q.region === "hk" && q.category === category && q.amount > 0 && !q.payment), "got " + [q.fxCurrency, q.region, q.category, q.amount, q.payment].join(" "));
}
// When a cap starts again: the day after the statement, or the first day of the next month, half, year or April
for (const [d, per, day, want] of [["2026-12-26", "month", 0, "2027-01-01"], ["2026-12-26", "half", 0, "2027-01-01"], ["2026-06-30", "half", 0, "2026-07-01"], ["2026-12-26", "year", 0, "2027-01-01"], ["2026-12-26", "april", 0, "2027-04-01"], ["2027-02-01", "april", 0, "2027-04-01"], ["2026-12-20", "statement", 25, "2026-12-26"], ["2026-12-26", "statement", 25, "2027-01-26"], ["2027-02-10", "statement", 28, "2027-03-01"], ["2027-01-31", "statement", 30, "2027-03-01"], ["2026-12-26", "promo", 0, null]])
  check("resets: " + [d, per, day].join(" "), "date", E.nextReset(d, per, day) === want, "got " + E.nextReset(d, per, day));
for (const [card, settings, want, renew] of [["hsbc-red", {}, "2027-01-01"], ["hsbc-vs", { choices: { ryc: "dining" } }, "2027-01-01"], ["dbs-black", { registrations: { "dbs-black-2026": "2026-07-01" } }, "2027-01-01", true], ["dbs-black", { registrations: { "dbs-black-2026": "2026-07-01", "dbs-black-2027": "2026-12-20" } }, "2027-01-01", false], ["hs-cuhk", {}, "2027-01-01"]]) {
  const c = E.capStatus(rules, [card], [], settings, "2026-12-26")[0];
  check("cap of " + card, "resets", c.resets === want && (want || c.ends === "2026-12-31") && (renew === undefined || c.renew === renew), JSON.stringify(c));
}
// DBS Eminent's 5% in 2027 covers pet shops, food, supplies and vets, not pet services; none of them in 2026.
for (const [text, five] of [["pet shop 500", 1], ["pet supplies shop 500", 1], ["pet clothes 500", 1], ["cat litter 500", 1], ["veterinarian 500", 1], ["寵物超市 500", 1], ["宠物店 500", 1], ["兽医 500", 1], ["animal hospital 500", 1], ["dentist 500", 1], ["Clinic and Spa 500", 1],
  ["pet groomer 500", 0], ["Pet shop grooming 500", 0], ["寵物店美容 500", 0], ["pet food boarding 500", 0], ["pet care spa 500", 0], ["pet cremation 500", 0], ["pet training 500", 0], ["寵物火化 500", 0], ["寵物SPA 500", 0], ["pet insurance 500", null], ["Pet Shop Boys 500", 0], ["寵物小精靈 500", 0],
  ["pet doctor 500", 1], ["pet clinic 500", 1], ["pet shop Boardwalk 500", 1], ["动物医院 500", 1], ["PET-CT scan 500", 1], ["pet spa clinic 500", 0], ["pet grooming clinic 500", 0], ["pet gym 500", 0], ["宠物寄养 500", 0], ["宠物店训练 500", 0], ["寵物店沙龍 500", 0], ["pet shop day care 500", 0], ["pet food training 500", 0], ["pet burial 500", 0]]) {
  const r = E.recommend(rules, Object.assign(P.quickParse(text), { date: "2027-01-10" }), ["dbs-eminent-vs"], [], { registrations: { "dbs-eminent-2027": "2026-12-20" } })[0];
  check("pets 2027: " + text, "5% or 1%", r.units === (five === null ? 0 : five ? 25 : 5), "got " + r.units);
}
for (const [text, units] of [["vet 500", 5], ["pet hospital 500", 5], ["pet dentist 500", 5], ["pet gym 500", 5], ["pet spa clinic 500", 5], ["PET scan hospital 500", 25], ["獸醫診所 500", 5], ["牙醫診所 500", 25]]) {
  const r = E.recommend(rules, Object.assign(P.quickParse(text), { date: "2026-12-20" }), ["dbs-eminent-vs"], [], { registrations: { "dbs-eminent-2026": "2026-12-01" } })[0];
  check("pets 2026: " + text, "vets stay out of the 5%", r.units === units, "got " + r.units);
}
check("Citi Rewards pet shop", "pet shops are not on Citi's shopping list: basic points only", E.recommend(rules, Object.assign(P.quickParse("pet shop 500"), { date: "2027-01-10" }), ["citi-rewards"], [], {})[0].units === 500);
check("DBS terms ended", "one ended line per rate, for the latest terms", E.recommend(rules, { date: "2028-01-10", amount: 500, currency: "hkd", region: "hk", merchant: "Nike" }, ["dbs-eminent-vs"], [], {})[0].warnings.filter((x) => /5%.* ended on/.test(x)).length === 1);
// One clear line for each e-wallet limit, and none from last year's rule.
{
  const h = [{ card: "dbs-black", date: "2027-02-03", amount: 5000, payment: "octopus" }, { card: "dbs-black", date: "2027-02-04", amount: 20000 }];
  const w = E.recommend(rules, { date: "2027-02-20", amount: 5000, currency: "fx", fxCurrency: "JPY", region: "overseas", payment: "ewallet" }, ["dbs-black"], h, { registrations: { "dbs-black-2026": "2026-07-01", "dbs-black-2027": "2026-12-20" } })[0].warnings;
  check("Black e-wallet warnings", "basic and extra told apart", w.length === 2 && /HK\$0 of this purchase earns the basic rate/.test(w[0]) && /only HK\$3,000 of this purchase counts/.test(w[1]), JSON.stringify(w));
}
// HSBC pays Broadway's extra on the single highest-spend HSBC card only (Cl. 6, Y26-U8-CAMH0520), and Premier qualifies.
{
  const buy = (amount, history) => E.recommend(rules, { date: "2026-12-26", amount, merchant: "Broadway", category: "shopping" }, ["hsbc-premier"], history, { promos, registrations: { "hsbc-broadway-2026": "2026-12-01" } })[0].net;
  check("Broadway on Premier", "3% extra, capped at $120, plus 0.4%", Math.abs(buy(4000, []) - 136) < 0.01, "got " + buy(4000, []));
  const other = [{ date: "2026-12-10", card: "hsbc-red", amount: 6000, merchant: "Broadway", category: "shopping" }];
  check("Broadway on lower-spend 2nd HSBC card", "earns basic 0.4% only when Red leads", Math.abs(buy(4000, other) - 16) < 0.01, "got " + buy(4000, other));
  check("Broadway overtaking higher-spend HSBC card", "net lift when Premier overtakes Red", Math.abs(buy(7000, other) - (28 + (280 - 240))) < 0.01, "got " + buy(7000, other));
}

// Raw-PDF T&C audit regression checks (verified 26 Dec 2026)
{
  // 1. HSBC Red Cl. 5: 8% Designated Merchant strictly overrides 4% Online above HK$1,250
  const r = E.recommend(rules, { date: "2026-12-26", amount: 5000, channel: "online", merchant: "Decathlon HK", category: "shopping" }, ["hsbc-red"], [], {})[0];
  check("Red Cl.5 Decathlon online 5000", "8% on 1250 + 0.4% on 3750 = 115", Math.abs(r.net - 115) < 0.01, "got " + r.net);

  // 2. HSBC Red Cl. 4(a): Overseas 8% restricted to JP physical FamilyMart & KR physical OLIVE YOUNG
  const tw = E.recommend(rules, { date: "2026-12-26", amount: 500, currency: "fx", fxCurrency: "TWD", region: "overseas", channel: "instore", merchant: "全家 FamilyMart" }, ["hsbc-red"], [], {})[0];
  check("Red Cl.4(a) Taiwan FamilyMart", "no 8% in Taiwan (basic 0.4% minus FX fee)", tw.units === 2, "got units " + tw.units);
  const krStore = E.recommend(rules, { date: "2026-12-26", amount: 500, currency: "fx", fxCurrency: "KRW", region: "overseas", channel: "instore", merchant: "OLIVE YOUNG" }, ["hsbc-red"], [], {})[0];
  check("Red Cl.4(a) Korea physical OLIVE YOUNG", "8% = 40 RC", krStore.units === 40, "got units " + krStore.units);
  const krOnline = E.recommend(rules, { date: "2026-12-26", amount: 500, currency: "fx", fxCurrency: "KRW", region: "overseas", channel: "online", merchant: "OLIVE YOUNG Global" }, ["hsbc-red"], [], {})[0];
  check("Red Cl.4(a) OLIVE YOUNG Global online", "4% online = 20 RC (not 8%)", krOnline.units === 20, "got units " + krOnline.units);

  // 3. HSBC Travel Guru Cl. 15(c): Suica / Tmoney reloads excluded from Travel Guru
  const suica = E.recommend(rules, { date: "2026-12-26", amount: 1000, currency: "fx", fxCurrency: "JPY", region: "overseas", channel: "instore", merchant: "Suica" }, ["hsbc-red"], [], { choices: { tg: "guru" } })[0];
  check("Travel Guru Cl.15(c) Suica", "Red 8% only = 80 RC (no +6% TG)", suica.units === 80, "got units " + suica.units);

  // 4. HSBC RewardCash Cl. 7(d): Online bill payment HK$10,000 per statement cycle cap
  const bp = E.recommend(rules, { date: "2026-12-26", amount: 15000, payment: "billpay", category: "bills" }, ["hsbc-red"], [], {})[0];
  check("HSBC Cl.7(d) billpay cap", "first HK$10k earns 0.4% = 40 RC", bp.units === 40, "got units " + bp.units);

  // 5. HSBC Mannings Cl. 6: single highest-spend HSBC card + HK/HKD + regDate guards
  const red3k = [{ date: "2026-12-12", card: "hsbc-red", amount: 3000, merchant: "Mannings", category: "shopping" }];
  const manVs = E.recommend(rules, { date: "2026-12-26", amount: 1000, merchant: "Mannings", category: "shopping" }, ["hsbc-vs"], red3k, { promos, registrations: { "hsbc-mannings-2026": "2026-12-01" } })[0];
  check("Mannings Cl.6 2nd HSBC card", "VS earns basic $4 only when Red leads", Math.abs(manVs.net - 4) < 0.01, "got " + manVs.net);
  const manMacau = E.recommend(rules, { date: "2026-12-26", amount: 1000, currency: "fx", fxCurrency: "MOP", region: "overseas", merchant: "Mannings", category: "shopping" }, ["hsbc-red"], [], { promos, registrations: { "hsbc-mannings-2026": "2026-12-01" } })[0];
  check("Mannings Cl.24 Macau MOP", "no HK merchant promo in Macau", !(manMacau.merchantOffers || []).length, JSON.stringify(manMacau.merchantOffers));
  const sogoPre = E.recommend(rules, { date: "2026-12-01", amount: 2000, merchant: "SOGO", category: "shopping" }, ["hsbc-vs"], [], { promos, registrations: { "hsbc-sogo-2026": "2026-12-10" } })[0];
  check("SOGO Cl.26 pre-registration", "no promo reward before regDate", (sogoPre.merchantOffers[0] || {}).units === 0, JSON.stringify(sogoPre.merchantOffers));

  // 6. Hang Seng Fortress Gen Cl. 7: max 1 highest-reward purchase per day
  const f1 = [{ date: "2026-12-10", card: "hs-cuhk", amount: 4000, merchant: "Fortress", category: "shopping" }];
  const f2Same = E.recommend(rules, { date: "2026-12-10", amount: 4000, merchant: "Fortress", category: "shopping" }, ["hs-cuhk"], f1, { promos, registrations: { "hs-fortress-2026": "2026-12-01" } })[0];
  check("Fortress Gen Cl.7 2nd same-day txn", "no 2nd reward on same day", (f2Same.merchantOffers[0] || {}).units === 0, JSON.stringify(f2Same.merchantOffers));
  const f2Higher = E.recommend(rules, { date: "2026-12-10", amount: 12500, merchant: "Fortress", category: "shopping" }, ["hs-cuhk"], f1, { promos, registrations: { "hs-fortress-2026": "2026-12-01" } })[0];
  check("Fortress Gen Cl.7 higher same-day txn", "incremental upgrade 350 - 100 = 250", (f2Higher.merchantOffers[0] || {}).units === 250, JSON.stringify(f2Higher.merchantOffers));

  // 7. HSBC Winter Delight Cl. 35(b)(i) SOGO cutoff 3 Jan 2027 + pre-reg & same-day targetGain
  const sogoJan2 = E.targetsFor(promos, [], ["hsbc-vs"], { "hsbc-winter-2026": "2026-12-01" }, { date: "2027-01-02", amount: 2000, merchant: "SOGO", category: "shopping" }, rules, 0.1);
  check("Winter Delight SOGO 2 Jan 2027", "excluded through 3 Jan", !sogoJan2.some((t) => t.promo === "hsbc-winter-2026"));
  const sogoJan5 = E.targetsFor(promos, [], ["hsbc-vs"], { "hsbc-winter-2026": "2026-12-01" }, { date: "2027-01-05", amount: 2000, merchant: "SOGO", category: "shopping" }, rules, 0.1);
  check("Winter Delight SOGO 5 Jan 2027", "counts from 4 Jan", sogoJan5.some((t) => t.promo === "hsbc-winter-2026"));
  const sameDayHist = [
    { date: "2026-12-02", card: "hsbc-vs", amount: 5000, category: "dining" }, // before reg 12-05 -> must NOT eat cap
    { date: "2026-12-20", card: "hsbc-vs", amount: 4000, category: "dining" }, // same day -> MUST eat 120 of 150 cap
  ];
  const tgSame = E.targetsFor(promos, sameDayHist, ["hsbc-vs"], { "hsbc-winter-2026": "2026-12-05" }, { date: "2026-12-20", amount: 2000, category: "dining" }, rules, 0.1).find((t) => t.req === "t15k");
  check("Winter Delight pre-reg & same-day cap", "only 30 RC left of 150 cap", tgSame && tgSame.gain.units === 30, JSON.stringify(tgSame));

  // 8. Hang Seng CUHK block-carry: 5 x HK$50 TamJai = $1 credited
  const tamjai5 = Array.from({ length: 5 }, (_, i) => ({ date: "2026-12-0" + (i + 1), card: "hs-cuhk", amount: 50, merchant: "TamJai", category: "dining" }));
  const cuhk5 = E.predictCredited(rules, tamjai5, {}, "hs-cuhk", "2026-12-01", "2026-12-31");
  check("Hang Seng CUHK block-carry", "5 x HK$50 TamJai credits $1", cuhk5.credited === 1 && cuhk5.exact === 1, JSON.stringify(cuhk5));

  // 9. HSBC RYC 2026 missing merchants + 2027 GOURMET split
  const rycUniqlo = E.recommend(rules, { date: "2026-12-20", amount: 1000, merchant: "UNIQLO", category: "shopping" }, ["hsbc-vs"], [], { choices: { ryc: "shopping" } })[0];
  check("RYC 2026 Shopping UNIQLO", "0.4% + 2% RYC + 1.2% VS 3X = 36 RC", Math.abs(rycUniqlo.units - 36) < 0.01, "got " + rycUniqlo.units);
  const rycFresh = E.recommend(rules, { date: "2026-12-20", amount: 1000, merchant: "FRESH", category: "supermarket" }, ["hsbc-vs"], [], { choices: { ryc: "home" } })[0];
  check("RYC 2026 Home FRESH", "36 RC", Math.abs(rycFresh.units - 36) < 0.01, "got " + rycFresh.units);

  // 10. SC Cathay block-carry & SC Simply Cash floor-cent
  const sc2 = E.predictCredited(rules, [{ date: "2026-12-01", card: "sc-cathay", amount: 3 }, { date: "2026-12-02", card: "sc-cathay", amount: 3 }], {}, "sc-cathay", "2026-12-01", "2026-12-31");
  check("SC Cathay block-carry", "two HK$3 txns credit 1 mile", sc2.credited === 1, JSON.stringify(sc2));
  const scSimple = E.predictCredited(rules, [{ date: "2026-12-01", card: "sc-simply", amount: 1 }], {}, "sc-simply", "2026-12-01", "2026-12-31");
  check("SC Simply Cash floor-cent", "HK$1 x 1.5% rounds down to $0.01", Math.abs(scSimple.credited - 0.01) < 0.001, JSON.stringify(scSimple));

  // 11. Parser fixes: On Yasai, Sportshouse (運動家), 24/7 Fitness, 1010 bill, K11 MUSEA, upcoming 12/29
  check("parse On Yasai", "dining", P.quickParse("320 On Yasai").category === "dining");
  check("parse 運動家", "Sportshouse -> DBS Eminent 5%", E.recommend(rules, Object.assign(P.quickParse("1200 hkd 運動家"), { date: "2026-12-26" }), ["dbs-eminent-vs"], [], { registrations: { "dbs-eminent-2026": "2026-12-01" } })[0].units === 60);
  const p247 = P.quickParse("24/7 Fitness 500");
  check("parse 24/7 Fitness", "amount 500, no date", p247.amount === 500 && !p247.date, JSON.stringify(p247));
  const p1010 = P.quickParse("1010 bill 200");
  check("parse 1010 bill 200", "amount 200, merchant 1O1O", p1010.amount === 200 && p1010.merchant === "1O1O", JSON.stringify(p1010));
  check("parse K11 MUSEA", "K11 MUSEA preserved", P.quickParse("K11 MUSEA 5000").merchant === "K11 MUSEA");
  check("parse 2026-12-24", "the date is not the amount", P.quickParse("dinner 1000 2026-12-24").amount === 1000 && P.quickParse("dinner 1000 2026-12-24").date === "2026-12-24");
  check("parse upcoming 12/29", "stays 2026-12-29 on 2026-12-26", P.dateIn("5000 yen Japan l12/29 lunch", "2026-12-26").date === "2026-12-29");

  // 12. Everyday HK parser blind-spot regressions
  for (const [text, merchant, cat] of [["Claude lunch 300", undefined, "dining"], ["Claude subscription 160", "Claude", "shopping"], ["Manulife Place dinner 800", undefined, "dining"], ["manulife premium 2000", "Manulife", "insurance"], ["bupa clinic 500", "bupa clinic", undefined], ["bupa 500", "Bupa", "insurance"], ["AIA carnival 400", "AIA carnival", undefined], ["1010 noodles 80", undefined, "dining"], ["1010 bill 200", "1O1O", "bills"], ["永安旅遊 5000", "Wing On Travel", "travel"], ["Wing On 500", "Wing On", "shopping"], ["友邦 1000", "AIA", "insurance"]]) {
    const p = P.quickParse(text);
    check("shared names: " + text, "brand only when it is the brand", (merchant === undefined ? !["Claude", "Manulife", "1O1O"].includes(p.merchant) : p.merchant === merchant) && (cat === "bills" || p.category === cat), JSON.stringify(p));
  }
  const home = (text, date) => E.recommend(rules, Object.assign(P.quickParse(text), { date }), ["hsbc-vs"], [], { choices: { ryc: "home" } })[0].units;
  for (const text of ["fresh fish market 500", "International Christian school 500", "Marriott International 500"]) check("HSBC Home: " + text, "not the FRESH or INTERNATIONAL supermarket", Math.abs(home(text, "2026-12-26") - 2) < 0.01, "got " + home(text, "2026-12-26"));
  for (const text of ["Fresh 500", "INTERNATIONAL 500", "Taste x Fresh 500", "新鮮生活 500"]) check("HSBC Home: " + text, "on HSBC's supermarket list", Math.abs(home(text, "2026-12-26") - 18) < 0.01, "got " + home(text, "2026-12-26"));
  check("bupa clinic", "medical: 5% on DBS Eminent", E.recommend(rules, Object.assign(P.quickParse("bupa clinic 500"), { date: "2026-12-26" }), ["dbs-eminent-vs"], [], { registrations: { "dbs-eminent-2026": "2026-01-01" } })[0].units === 25);
  check("parse 3COINS 500", "HSBC Red 8% = 40 RC", E.recommend(rules, Object.assign(P.quickParse("3COINS 500"), { date: "2026-12-26" }), ["hsbc-red"], [], {})[0].units === 40);
  check("parse Log-On 500", "HSBC VS RYC Shopping = 18 RC", Math.abs(E.recommend(rules, Object.assign(P.quickParse("Log-On 500"), { date: "2026-12-26" }), ["hsbc-vs"], [], { choices: { ryc: "shopping" } })[0].units - 18) < 0.01);
  check("parse Wing On 500", "HSBC VS RYC Shopping = 18 RC", Math.abs(E.recommend(rules, Object.assign(P.quickParse("Wing On 500"), { date: "2026-12-26" }), ["hsbc-vs"], [], { choices: { ryc: "shopping" } })[0].units - 18) < 0.01);
  check("parse Go24 Fitness 600", "HSBC VS RYC Lifestyle = 21.6 RC", Math.abs(E.recommend(rules, Object.assign(P.quickParse("Go24 Fitness 600"), { date: "2026-12-26" }), ["hsbc-vs"], [], { choices: { ryc: "lifestyle" } })[0].units - 21.6) < 0.01);
  check("parse 3HK 250", "HSBC VS RYC Home = 9 RC", Math.abs(E.recommend(rules, Object.assign(P.quickParse("3HK 250"), { date: "2026-12-26" }), ["hsbc-vs"], [], { choices: { ryc: "home" } })[0].units - 9) < 0.01);
  check("parse Price.com 1500", "HSBC VS RYC Home = 54 RC", Math.abs(E.recommend(rules, Object.assign(P.quickParse("Price.com 1500"), { date: "2026-12-26" }), ["hsbc-vs"], [], { choices: { ryc: "home" } })[0].units - 54) < 0.01);
  const jhc = P.quickParse("Japan Home Centre 150");
  check("parse Japan Home Centre 150", "HKD 150 local (not JPY)", jhc.amount === 150 && jhc.currency === "hkd" && jhc.region === "hk", JSON.stringify(jhc));
  const bc = E.recommend(rules, Object.assign(P.quickParse("Broadway Cinema 240"), { date: "2026-12-26" }), ["hsbc-vs"], [], { promos, choices: { ryc: "home" }, registrations: { "hsbc-broadway-2026": "2026-12-01" } })[0];
  check("parse Broadway Cinema 240", "not Broadway electronics (basic 0.4% only)", Math.abs(bc.units - 0.96) < 0.01 && !(bc.merchantOffers || []).length, JSON.stringify({ units: bc.units, mo: bc.merchantOffers }));
  check("parse AIA 5000", "insurance -> Citi PM earns $0", E.recommend(rules, Object.assign(P.quickParse("AIA 5000"), { date: "2026-12-26" }), ["citi-pm"], [], {})[0].net === 0);
  check("parse Bowtie 1000 online", "insurance -> HSBC Red earns 0.4% ($4)", E.recommend(rules, Object.assign(P.quickParse("Bowtie 1000 online"), { date: "2026-12-26" }), ["hsbc-red"], [], {})[0].units === 4);
  check("parse Expedia 3000", "online -> HSBC Red earns 4% (120 RC)", E.recommend(rules, Object.assign(P.quickParse("Expedia 3000"), { date: "2026-12-26" }), ["hsbc-red"], [], {})[0].units === 120);
  check("parse ChatGPT 20 USD", "online USD -> HSBC Red 4%", P.quickParse("ChatGPT 20 USD").channel === "online");
  check("parse Hotels.com 3000", "merchant Hotels.com + overseas HKD", P.quickParse("Hotels.com 3000").merchant === "Hotels.com" && P.quickParse("Hotels.com 3000").region === "overseas");
  check("parse 馬拉松 800", "DBS Eminent 5% sportswear = 40", E.recommend(rules, Object.assign(P.quickParse("馬拉松 800"), { date: "2026-12-26" }), ["dbs-eminent-vs"], [], { registrations: { "dbs-eminent-2026": "2026-01-01" } })[0].units === 40);
  check("parse FPS 500", "0% on all cards", E.recommend(rules, Object.assign(P.quickParse("FPS 500"), { date: "2026-12-26" }), ["sc-simply", "hsbc-red", "citi-pm", "dbs-eminent-vs"], [], {}).every((r) => r.net === 0));
  check("parse Citi PayAll 50000", "category payall", P.quickParse("Citi PayAll 50000").category === "payall");
  check("parse 7-11 35", "merchant 7-Eleven, amount 35", P.quickParse("7-11 35").merchant === "7-Eleven" && P.quickParse("7-11 35").amount === 35);
}
// 元 is Hong Kong dollars here, and the local money in a named place
for (const [text, cur] of [["晚飯 500元", undefined], ["惠康 200元", undefined], ["元朗 晚飯 300元", undefined], ["深圳 晚飯 300元", "CNY"], ["淘寶 200元", "CNY"], ["台北 晚飯 800元", "TWD"], ["東京拉麵 1000元", "JPY"], ["晚飯 1000日元", "JPY"], ["晚飯 100美元", "USD"],
  ["日幣3000元 晚飯", "JPY"], ["Korean bbq 30000won", "KRW"], ["台灣餐廳 800 NTD", "TWD"], ["CA$100 dinner", "CAD"], ["澳洲牛扒 AU$50", "AUD"], ["新加坡餐廳 SG$80", "SGD"], ["澳門餐廳 500", "MOP"], ["日本超市 3000", "JPY"], ["參加元朗 晚飯 300", undefined], ["wonton 60", undefined], ["won ton 60", undefined], ["Korean bbq 30k won", "KRW"], ["3萬won 燒肉", "KRW"], ["新元朗中心 晚飯 300", undefined], ["生日蛋糕 2鎊 380", undefined], ["晚飯 80新元", "SGD"], ["晚飯 30英鎊", "GBP"], ["酒店 1000加元", "CAD"], ["日本料理 500元", undefined], ["日本菜 500", undefined], ["Japanese restaurant 500", undefined], ["Korean bbq 300", undefined], ["台灣牛肉麵 90", undefined], ["Tokyo flight 3000", undefined], ["Tokyo dinner 3000", "JPY"], ["日本 晚飯 3000", "JPY"], ["首爾 晚飯 30000", "KRW"]]) {
  const q = P.quickParse(text);
  check("元: " + text, "currency", q.fxCurrency === cur && (cur || q.region === "hk"), "got " + q.fxCurrency + " " + q.region);
}
{
  const r = E.recommend(rules, { date: "2026-12-26", amount: 5000, currency: "fx", fxCurrency: "TWD", region: "overseas", merchant: "Eslite" }, ["hs-cuhk"], [], {})[0];
  check("Eslite in Taipei", "basic rate only", r.units === 20, "got " + r.units);
}

// Your share (27 Dec 2026): the text says how much of a payment is her own. Cards, caps and offers keep the full amount.
for (const [text, share, rest] of [["dinner 800 split 3", { of: 3 }, "dinner 800"], ["dinner 800 split between 3 people", { of: 3 }, "dinner 800"], ["dinner 800 split with 2 friends", { of: 3 }, "dinner 800"], ["dinner 800 3-way split hsbc red", { of: 3 }, "dinner 800 hsbc red"], ["dinner 800 half mine", { of: 2 }, "dinner 800"],
  ["family dinner 7000 my share 2500", { amount: 2500 }, "family dinner 7000"], ["family dinner 7k mine 2.5k", { amount: 2500 }, "family dinner 7k"], ["family dinner 7,000 my share is HK$2,500", { amount: 2500, cur: "HKD" }, "family dinner 7,000"], ["concert 900 not mine", { none: true }, "concert 900"],
  ["晚飯 800 三個人夾", { of: 3 }, "晚飯 800"], ["晚飯 800 夾3份", { of: 3 }, "晚飯 800"], ["家庭晚飯 7000 我份2500", { amount: 2500 }, "家庭晚飯 7000"],
  ["banana split 45", null, "banana split 45"], ["shared taxi 45", null, "shared taxi 45"], ["mineral water 12", null, "mineral water 12"], ["分3期 9000", null, "分3期 9000"], ["三人晚飯 900", null, "三人晚飯 900"],
  ["dinner 800 split between me and 2 friends", { of: 3 }, "dinner 800"], ["dinner 800 split 50/50", { of: 2 }, "dinner 800"], ["dinner 800 my share is a third", { of: 3 }, "dinner 800"], ["dinner 800 my share 1/4", { part: 0.25 }, "dinner 800"], ["dinner 800 my share 50%", { part: 0.5 }, "dinner 800"], ["旅行 7萬 我份2萬", { amount: 20000 }, "旅行 7萬"], ["晚飯 800 同2個朋友夾", { of: 3 }, "晚飯 800"], ["晚飯 800 我出300", { amount: 300 }, "晚飯 800"], ["hotel usd 300 my share usd 100", { amount: 100, cur: "USD" }, "hotel usd 300"], ["hotel 30000 yen my share hk$500", { amount: 500, cur: "HKD" }, "hotel 30000 yen"],
  // ordinary words that only look like a share: nothing may be taken off her spending
  ...["lunch with a friend of mine 26 dec 800", "dinner 800 with friend of mine 26 dec", "iphone 9000 split 12 months", "iphone 9000 split into 12 instalments", "dinner 800 split 2 cards", "三個人分享餐 300", "3人分量火鍋 300", "banana split 2 60 cash", "half marathon my half 500", "split 3 way adaptor 80", "gold mine 1887 dinner 300"].map((t) => [t, null, t])]) {
  const r = P.shareIn(text, (end) => / hsbc red$/.test(end));
  check("share: " + text, "share and what's left", JSON.stringify(r.share) === JSON.stringify(share) && r.rest === rest, JSON.stringify(r));
}
// How many people isn't the price (27 Dec 2026): "buffet 1200 paid for 3 hsbc red" logged HK$3
for (const [text, want] of [["buffet 1200 paid for 3 hsbc red", 1200], ["dinner 1200 for 4", 1200], ["dinner for 4 1200", 1200], ["buffet 1200 for 3 people", 1200], ["buffet 1200 4 pax", 1200], ["自助餐 1200 3人", 1200], ["dinner $1200 for 4", 1200], ["lunch 88.5 for 2", 88.5],
  ["2 coffees for 9", 9], ["bus 970 for 12", 12], ["taxi for 45", 45], ["dinner for 4", 4], ["3 beers for 15", 15], ["7-11 23", 23], ["snacks 30 for $12", 12], ["2 tickets for 18 usd", 18], ["dinner -600", null], ["paid for 3", 3]])
  check("people: " + text, "the price, not the head count", ((P.itemAmount(text) || {}).amount || null) === want, JSON.stringify(P.itemAmount(text)));
check("share: totals", "her part, never more than the amount", P.myShare({ amount: 7000, share: 2500 }) === 2500 && P.myShare({ amount: 900, share: 0 }) === 0 && P.myShare({ amount: 420 }) === 420 && P.myShare({ amount: 100, share: 250 }) === 100 && P.myShare({ amount: -80 }) === -80 && P.myShare({ amount: -80, share: -40 }) === -40);
{
  const wallet = ["hsbc-red", "hsbc-vs", "citi-pm", "hs-cuhk"], regs = {}; for (const o of promos.promos) regs[o.id] = "2026-12-01";
  const full = [{ id: "a", date: "2026-12-10", amount: 7000, currency: "hkd", region: "hk", channel: "instore", category: "dining", payment: "card", card: "hsbc-red" }, { id: "b", date: "2026-12-12", amount: 800, currency: "hkd", region: "hk", channel: "online", category: "shopping", payment: "card", card: "hs-cuhk" }];
  const part = full.map((t) => Object.assign({}, t, { share: t.amount === 7000 ? 2500 : 0 })), next = { date: "2026-12-20", amount: 5000, currency: "hkd", region: "hk", channel: "online", category: "shopping", merchant: "", payment: "card" };
  const all = (h) => JSON.stringify([E.recommend(rules, next, wallet, h, { promos, registrations: regs }), E.capStatus(rules, wallet, h, {}, "2026-12-20"), E.promoStatus(promos, h, wallet, regs, "2026-12-20"), E.targetsFor(promos, h, wallet, regs, next, rules)]);
  const offers = E.promoStatus(promos, part, wallet, regs, "2026-12-20").flatMap((o) => o.requirements || o.reqs || []);
  check("share: cards", "ranking, caps and offers use the full HK$7,000", all(full) === all(part));
  check("share: cards", "an offer counts HK$7,000, not HK$2,500", offers.some((r) => r.spent === 7000 || r.spent === 7800) && !offers.some((r) => r.spent === 2500), JSON.stringify(offers.map((r) => r.spent)));
}
{
  const fs = require("fs"), path = require("path"), app = (d) => fs.readFileSync(path.join(__dirname, "..", "..", "docs", d, "index.html"), "utf8");
  check("share: apps", "on in both apps", ["cash-rebate", "friends"].every((d) => app(d).includes("const SHARE = true;")));
  check("own categories: apps", "in both apps", ["cash-rebate", "friends"].every((d) => app(d).includes("+ New category</button>") && app(d).includes("const ownCats = ")));
}
// Her own categories (2 Jan 2027): `own` only groups spending. Cards, caps and offers give the same answer with and without it.
{
  const wallet = ["hsbc-red", "hsbc-vs", "citi-pm", "hs-cuhk"], regs = {}; for (const o of promos.promos) regs[o.id] = "2026-12-01";
  const plain = [{ id: "a", date: "2026-12-10", amount: 900, currency: "hkd", region: "hk", channel: "instore", category: "dining", payment: "card", card: "hsbc-vs" }], next = { date: "2026-12-20", amount: 500, currency: "hkd", region: "hk", channel: "instore", category: "dining", merchant: "", payment: "card" };
  const named = (t) => Object.assign({}, t, { own: "my-1" });
  const all = (h, n) => JSON.stringify([E.recommend(rules, n, wallet, h, { promos, registrations: regs }), E.capStatus(rules, wallet, h, {}, "2026-12-20"), E.promoStatus(promos, h, wallet, regs, "2026-12-20"), E.targetsFor(promos, h, wallet, regs, n, rules)]);
  check("own categories: cards", "a dinner under Date night still counts as dining", all(plain, next) === all(plain.map(named), named(next)));

}

// "Did you mean Uniqlo?" (Agnes, 27 Dec 2026): a slip in a known name is offered, never applied; ordinary words and other shops are left alone
for (const [text, near] of [["600 Uniqlue in store", "Uniqlo"], ["300 unqilo", "Uniqlo"], ["120 Starbuck", "Starbucks"], ["300 Decathalon", "Decathlon"], ["60 Subwya", "Subway"], ["450 Sephra", "Sephora"], ["600 Uniqlo in store", ""], ["600 Unquiyte in store", ""],
  ["300 mango", ""], ["250 Maison", ""], ["100 Zaras", ""], ["88 Market", ""], ["200 Agnes b", ""], ["50 Circle K", ""], ["300 Cotton On", ""], ["400 Nike", ""], ["100 parking", ""]]) {
  const r = P.quickParse(text);
  check("near: " + text, near ? "asks about " + near : "asks nothing", (r.near || "") === near && (!near || (r.merchantGuess && r.merchant !== near)), JSON.stringify(r));
}

// Hang Seng enJoy (Agnes, 2 Jan 2027). Worked out by hand from the yuu Reward terms (08/2026) and the year-round discount terms (2026-2027).
{
  const EJ = "hs-enjoy", CU = "hs-cuhk", hkd = { region: "hk", currency: "hkd", channel: "instore" };
  const run = (p, o) => E.recommend(rules, Object.assign({ date: "2027-01-05" }, hkd, p), (o || {}).w || [EJ], (o || {}).hist || [], { promos, registrations: (o || {}).regs || {} })[0];
  const is = (label, got, want) => check("enJoy", label, Math.abs(got - want) < 0.006, "want " + want + " got " + got);
  const spend = (label, p, units, net) => { const x = run(p); is(label + " points", x.units, units); is(label + " net", x.net, net); };
  spend("other shops 1X", { merchant: "Uniqlo", category: "shopping", amount: 400 }, 400, 2);
  spend("Maxim's 4X", { merchant: "Maxim's", category: "dining", amount: 500 }, 2000, 10);
  spend("KFC online 4X", { merchant: "KFC", category: "dining", channel: "online", amount: 100 }, 400, 2);
  spend("Wellcome 3X", { merchant: "Wellcome", category: "supermarket", amount: 600 }, 1800, 9);
  spend("CENTRAL TABLE 4X", { merchant: "Central Table", category: "dining", amount: 300 }, 1200, 6);
  spend("Jade Garden at Plaza Inn is left out of 4X", { merchant: "Jade Garden Plaza Inn", category: "dining", amount: 300 }, 300, 1.5);
  spend("Genki Sushi 2X", { merchant: "Genki Sushi", category: "dining", amount: 300 }, 600, 3);
  spend("Shell 2X", { merchant: "Shell", amount: 500 }, 1000, 5);
  spend("overseas 1X less 1.95%", { merchant: "Starbucks", category: "dining", region: "overseas", currency: "fx", fxCurrency: "GBP", amount: 1000 }, 1000, -14.5); // 5 - 19.50; the 4X is Hong Kong only
  spend("HKD charged abroad less 1%", { region: "overseas", channel: "online", amount: 1000 }, 1000, -5);
  spend("Octopus auto top-up", { payment: "octopus", amount: 500 }, 500, 2.5);
  for (const [l, p] of [["e-Banking bill", { payment: "billpay", category: "bills" }], ["tax", { payment: "billpay", category: "tax" }], ["e-wallet top-up", { payment: "ewallet_topup" }]]) spend(l, Object.assign({ amount: 1000 }, p), 0, 0);
  check("enJoy", "AlipayHK is marked unclear", run({ payment: "ewallet", amount: 100 }).unsure.length === 1);
  check("enJoy", "yuu tip at Wellcome, none at Uniqlo", run({ merchant: "Wellcome", amount: 100 }).tips.length === 1 && run({ merchant: "Uniqlo", amount: 100 }).tips.length === 0);
  // Discount days: points are earned on what is left. Wellcome HK$500 on the 13th: 40 off, 460 x 3 = 1,380 points = 6.90
  const day = (label, date, p, net) => is(label, run(Object.assign({ date }, p)).net, net);
  const W = { merchant: "Wellcome", category: "supermarket" };
  day("Wellcome on the 13th", "2027-01-13", Object.assign({ amount: 500 }, W), 46.9);
  day("Wellcome on the 14th", "2027-01-14", Object.assign({ amount: 500 }, W), 7.5);
  day("Wellcome under HK$100 on the 3rd", "2027-02-03", Object.assign({ amount: 99 }, W), 1.49);
  day("Wellcome online HK$500 on the 23rd", "2027-01-23", Object.assign({ amount: 500, channel: "online" }, W), 7.5);
  day("Wellcome online HK$600 on the 23rd", "2027-01-23", Object.assign({ amount: 600, channel: "online" }, W), 56.28); // 48 + 552 x 0.015
  day("Mannings on the 20th", "2027-01-20", { merchant: "Mannings", category: "shopping", amount: 200 }, 14.82); // 12 + 188 x 0.015
  day("GNC on the 1st", "2027-02-01", { merchant: "GNC", category: "shopping", amount: 200 }, 14.82); // 12 + 188 x 0.015
  day("7-Eleven on the 8th", "2027-01-08", { merchant: "7-Eleven", amount: 100 }, 6.425); // 5 + 95 x 0.015
  day("7-Eleven online by Apple Pay on the 8th", "2027-01-08", { merchant: "7-Eleven", channel: "online", mobile: true, amount: 100 }, 1.5);
  const hint = (run(Object.assign({ amount: 500 }, W)).merchantOffers.find((o) => o.id === "hs-enjoy-wellcome-2027") || {}).hint;
  check("enJoy", "other days say when", hint === "8% off here on the 3rd, 13th and 23rd of each month.", hint);
  // Winter: enJoy and CUHK spending adds up (cl. 13); $1 +FUN = 200 yuu Points
  const win = { "hs-winter-2026": "2027-01-01" }, T = (w, hist, p, regs) => E.targetsFor(promos, hist, w, regs || win, Object.assign({ date: "2027-01-05" }, hkd, p), rules);
  const t1 = T([EJ], [], { amount: 6000, merchant: "Uniqlo" }).find((t) => t.req === "r1-6k");
  check("enJoy", "winter HK$6,000 pays 20,000 yuu", t1 && t1.gain.units === 20000 && t1.gain.unit === "YUU" && t1.gain.value === 100, JSON.stringify(t1));
  const prior = [{ date: "2027-01-02", card: CU, amount: 4000, region: "hk", currency: "hkd" }], t2 = T([CU, EJ], prior, { amount: 2000 }).find((t) => t.req === "r1-6k");
  check("enJoy", "winter adds up across both cards", t2 && t2.spent === 4000 && t2.cards.length === 2 && t2.gain.value === 100, JSON.stringify(t2));
  const tu = (c) => T([c], [], { amount: 1000, category: "tuition" }).some((t) => t.promo === "hs-winter-2026");
  check("enJoy", "tuition counts for winter on enJoy, not on CUHK", tu(EJ) && !tu(CU));
  // Tax HK$10,000 on CUHK ($80), then HK$40,000 on enJoy takes the total to HK$50,000 ($150): $70 more = 14,000 points
  const tr = { "hs-visa-tax-2026": "2026-12-01" }, tax = { category: "tax", payment: "billpay" };
  const t3 = T([CU, EJ], [Object.assign({ date: "2026-12-10", card: CU, amount: 10000 }, tax)], Object.assign({ amount: 40000 }, tax), tr).find((t) => t.cards[0] === EJ && t.req === "tax10k");
  check("enJoy", "tax across +FUN and yuu cards", t3 && t3.gain.units === 14000 && t3.gain.value === 70, JSON.stringify(t3));
  for (const [text, name] of [["simplylife dinner 300", "Simply Life"], ["Shanghai Garden dinner 800", "Shanghai Garden"], ["東海堂 200", "Arome Bakery"]]) { const q = P.quickParse(text); check("enJoy", text, q.merchant === name && q.region !== "overseas" && q.category === "dining", JSON.stringify(q)); }
}

// AEON Purple (Agnes, 2 Jan 2027). Every number is worked out by hand from AEON's terms: 250 points = HK$1.
{
  const AP = "aeon-purple", reg = { registrations: { "aeon-purple-2026": "2027-01-15" } };
  const run = (p, st, hist) => E.recommend(rules, Object.assign({ date: "2027-01-10", currency: "hkd", region: "hk", channel: "instore" }, p), [AP], hist || [], Object.assign({ promos }, st === undefined ? reg : st))[0];
  const u = (label, got, units) => check("AEON", label, Math.abs(got.units - units) < 0.01, "want " + units + " got " + got.units);
  const eat = { category: "dining", amount: 1000 }, ph = { mobile: true };
  u("dinner by phone 15X, registered later the same month", run(Object.assign({}, eat, ph)), 15000);
  u("dinner by card 5X", run(eat), 5000);
  u("dinner, not registered 1X", run(eat, {}), 1000);
  u("dinner the month before registering 1X", run(Object.assign({ }, eat, ph, { date: "2026-12-31" })), 1000);
  u("dinner after 28 Feb 1X", run(Object.assign({}, eat, ph, { date: "2027-03-01" })), 1000);
  u("AEON's own example, HK$1,250 by phone", run(Object.assign({}, eat, ph, { amount: 1250 })), 18750); // 15 x 1,250 a month; AEON's table misprints 15,000
  u("cap: HK$3,000 dinner by phone", run(Object.assign({}, eat, ph, { amount: 3000 })), 28000); // 3,000 + 25,000
  const h = [Object.assign({ card: AP, date: "2027-01-05", currency: "hkd", region: "hk", channel: "instore" }, eat, ph)]; // 14,000 extra used, 11,000 left
  u("cap shared by phone and card", run(Object.assign({}, eat, { amount: 5000 }), undefined, h), 16000); // 5,000 + 11,000
  u("transport has its own cap", run(Object.assign({ merchant: "MTR", amount: 100 }, ph), undefined, h), 1500);
  u("AEON by phone 15X", run(Object.assign({ merchant: "AEON", category: "supermarket", amount: 1000 }, ph)), 15000);
  u("AEON by card 5X", run({ merchant: "AEON", category: "supermarket", amount: 1000 }), 5000);
  u("AEON, not registered 2X", run({ merchant: "AEON", category: "supermarket", amount: 1000 }, {}), 2000);
  u("Daiso by card 5X", run({ merchant: "Daiso", amount: 100 }), 500);
  for (const [l, p] of [["Airport Express", { merchant: "Airport Express" }], ["Uber, not Uber Taxi", { merchant: "Uber", category: "travel", channel: "online" }], ["hotel dining", { category: "hoteldining" }], ["foodpanda", { merchant: "foodpanda", category: "dining", channel: "online" }], ["AlipayHK at a restaurant", { category: "dining", payment: "ewallet" }], ["Uniqlo", { merchant: "Uniqlo", category: "shopping" }]]) u(l + " 1X", run(Object.assign({ amount: 1000 }, p, ph)), 1000);
  u("Uber Taxi 15X", run(Object.assign({ merchant: "Uber Taxi", category: "travel", channel: "online", amount: 100 }, ph)), 1500);
  u("tax earns nothing", run({ category: "tax", payment: "billpay", amount: 1000 }), 0);
  u("bills stop at 10,000 points a month", run({ category: "bills", payment: "billpay", amount: 12000 }), 10000);
  check("AEON", "overseas HK$1,000: 4 less 19.50", Math.abs(run({ amount: 1000, region: "overseas", currency: "fx", fxCurrency: "GBP" }).net + 15.5) < 0.01);
  // The 20th: HK$500 at AEON, 25 off, 475 x 15 = 7,125 points = 28.50
  check("AEON", "5% off on the 20th", Math.abs(run(Object.assign({ merchant: "AEON", category: "supermarket", amount: 500, date: "2027-01-20" }, ph)).net - 53.5) < 0.01);
  // Discount and cap together (Gemini, PR 48): the cap counts what is paid, and the discount never shrinks it
  const on20 = (amount) => run(Object.assign({ merchant: "AEON", category: "supermarket", amount, date: "2027-01-20" }, ph));
  u("20th, HK$3,000: 2,850 x 2 + 25,000", on20(3000), 30700);
  u("20th, HK$2,000: 1,900 x 15, still under the cap", on20(2000), 28500);
  check("AEON", "20th, HK$3,000 in HK$", Math.abs(on20(3000).net - 272.8) < 0.01); // 150 off + 122.80
  check("AEON", "AEON days go on after the offer ends", Math.abs(run({ merchant: "AEON", amount: 100, date: "2027-03-02" }).net - 5.38) < 0.01); // 5 + 95 x 0.004
  const tips = (p, st, hh) => run(p, st, hh).tips.length;
  check("AEON", "phone tip only when it pays", tips(eat) === 1 && tips(Object.assign({}, eat, ph)) === 0 && tips(eat, {}) === 0 && tips({ merchant: "Uniqlo", amount: 100 }) === 0 && tips(eat, undefined, [Object.assign({}, h[0], { amount: 2000 })]) === 0);
  check("AEON", "Uber Taxi is read", P.quickParse("uber taxi 80").merchant === "Uber Taxi" && P.quickParse("uber 80").merchant === "Uber");
}

// HSBC EveryMile and Amex Explorer (Agnes, 27 Dec 2026). Every number is worked out by hand from the terms.
{
  const D = "2026-12-27", EM = "hsbc-everymile", AX = "amex-explorer", all = { "amex-local-2026": "2026-07-02", "amex-fx-2026": "2026-07-02", "amex-5x-2026": "2026-07-02" };
  const run = (card, p, st, hist) => E.recommend(rules, Object.assign({ date: D }, p), [card], hist || [], st || {})[0];
  const is = (label, got, want) => check("new cards", label, Math.abs(got - want) < 0.01, "want " + want + " got " + got);
  const fx = { currency: "fx", region: "overseas", fxCurrency: "JPY" };
  // EveryMile: 1% everywhere, 2.5% on the list, 0.4% at Hong Kong supermarkets, bills and Octopus, nothing on tax and e-wallets
  is("EM dinner 1,000 x 1%", run(EM, { amount: 1000, category: "dining" }).units, 10);
  is("EM Starbucks 1,000 x 2.5%", run(EM, { amount: 1000, category: "dining", merchant: "Starbucks" }).units, 25);
  is("EM Starbucks in Japan 1,000 x 1%, less 1.95%", run(EM, Object.assign({ amount: 1000, category: "dining", merchant: "Starbucks" }, fx)).net, -9.5);
  is("EM Klook online 1,000 x 2.5%", run(EM, { amount: 1000, category: "travel", merchant: "Klook", channel: "online" }).units, 25);
  is("EM HKeToll is not on the list", run(EM, { amount: 1000, merchant: "HKeToll tunnel" }).units, 10);
  is("EM Wellcome 1,000 x 0.4%", run(EM, { amount: 1000, category: "supermarket", merchant: "Wellcome" }).units, 4);
  is("EM supermarket in Japan 1,000 x 1%", run(EM, Object.assign({ amount: 1000, category: "supermarket" }, fx)).units, 10);
  is("EM insurance 1,000 x 0.4%", run(EM, { amount: 1000, category: "insurance" }).units, 4);
  is("EM bank bill payment stops at 10,000", run(EM, { amount: 12000, payment: "billpay", category: "bills" }).units, 40);
  for (const x of [{ category: "tax" }, { payment: "ewallet" }, { payment: "ewallet_topup", wallet: "payme" }]) is("EM earns nothing on " + JSON.stringify(x), run(EM, Object.assign({ amount: 1000 }, x)).net, 0);
  // Travel Guru: 1% + 6% on 10,000 = 700; the $2,200 limit is shared with Red (Red has used 36,000 of 36,666.67, so 666.67 x 6% = 40 is left)
  const guru = { choices: { tg: "guru" } }, trip = Object.assign({ amount: 10000 }, fx);
  is("EM with GURU 7%", run(EM, trip, guru).units, 700);
  is("EM with GO 4%", run(EM, trip, { choices: { tg: "go" } }).units, 400);
  is("EM shares the GURU limit with Red", run(EM, trip, guru, [Object.assign({ date: "2026-12-01", card: "hsbc-red" }, trip, { amount: 36000 })]).units, 140);
  is("EM online overseas gets no Travel Guru", run(EM, Object.assign({}, trip, { channel: "online" }), guru).units, 100);
  is("EM earns no Rewards of Your Choice extra", run(EM, trip, { choices: { ryc: "world" } }).units, 100);
  // Overseas offer: 11,000 before + 2,000 now reaches 12,000: 1.5% x 2,000 = 30. After 14,000, 1.5% x 14,000 = 210, so 15 of 225 is left. A new quarter starts again.
  const O = "hsbc-everymile-overseas-2026", T = (hist, p, regs, w) => E.targetsFor(promos, hist, w || [EM], regs || { [O]: "2026-10-01" }, Object.assign({ date: D }, p), rules);
  const before = (amount, date, more) => [Object.assign({ date: date || "2026-12-01", card: EM, amount }, fx, more)];
  const t1 = T(before(11000), Object.assign({}, trip, { amount: 2000 }))[0];
  check("new cards", "overseas offer reached by this purchase", t1 && t1.gain.reached && t1.gain.units === 30 && t1.gain.unit === "RCE", JSON.stringify(t1));
  is("overseas offer limit", T(before(14000), Object.assign({}, trip, { amount: 2000 }))[0].gain.units, 15);
  is("last quarter's spending doesn't carry over", T(before(11000, "2026-09-20"), Object.assign({}, trip, { amount: 2000 }), { [O]: "2026-07-01" })[0].spent, 0);
  is("spending in Hong Kong doesn't count", T([], { amount: 2000 }).length, 0);
  is("over on 1 January", T([], Object.assign({}, trip, { date: "2027-01-02" })).length, 0);
  // Winter Delight leaves EveryMile out, both as a card to use and as spending that counts
  const W = { "hsbc-winter-2026": "2026-12-01" }, w1 = T(before(9000), Object.assign({}, trip, { amount: 1000 }), W, [EM, "hsbc-red"])[0];
  check("new cards", "Winter Delight: Red only, EveryMile spending ignored", w1 && w1.cards.join() === "hsbc-red" && w1.spent === 0, JSON.stringify(w1));
  // Shop offers: same rates, lower limits. SOGO 10,000 x 6% = 600, limit 450. Broadway 12,000 x 6% = 720, limit 600. Mannings Sunday 5,000: 5% = 250, limit 200, + 5% = 250, limit 150
  const shop = (card, merchant, amount) => { const id = "hsbc-" + merchant.toLowerCase() + "-2026"; return run(card, { amount, merchant, category: "shopping" }, { promos, registrations: { [id]: "2026-12-01" } }).merchantOffers[0]; };
  is("SOGO on EveryMile", shop(EM, "SOGO", 10000).units, 450); is("SOGO on Red", shop("hsbc-red", "SOGO", 10000).units, 600);
  is("Broadway on EveryMile", shop(EM, "Broadway", 12000).units, 600); is("Broadway on Red", shop("hsbc-red", "Broadway", 12000).units, 720);
  is("Mannings on EveryMile", shop(EM, "Mannings", 5000).units, 350); is("Mannings on Red", shop("hsbc-red", "Mannings", 5000).units, 400);
  // Tax: HK$100,000 pays $240 on EveryMile, $300 on Red
  const TX = { "hsbc-tax-2026": "2026-11-25" }, tax = (card) => T([{ date: "2026-12-05", card, amount: 15000 }], { amount: 100000, category: "tax", payment: "billpay" }, TX, [card]).map((t) => t.gain.units).join();
  check("new cards", "tax on EveryMile", tax(EM) === "240", tax(EM)); check("new cards", "tax on Red", tax("hsbc-red") === "300", tax("hsbc-red"));
  // Tax on both cards adds up; the card with the most tax sets the amount. Red 30k ($50) + EveryMile 70k = 100k on EveryMile $240: +190. Red 120k ($300) + EveryMile 100k = 220k on Red $400: +100
  const mixed = (red, em) => T([{ date: "2026-12-05", card: "hsbc-red", amount: 15000 }, { date: "2026-12-06", card: "hsbc-red", amount: red, category: "tax", payment: "billpay" }], { amount: em, category: "tax", payment: "billpay" }, TX, ["hsbc-red", EM]).find((t) => t.cards.includes(EM)).gain.units;
  is("tax: Red 30k then EveryMile 70k", mixed(30000, 70000), 190); is("tax: Red 120k then EveryMile 100k", mixed(120000, 100000), 100);
  const row = (w) => E.promoStatus(promos, [], w, {}, D).find((o) => o.id === "hsbc-tax-2026").requirements.find((r) => r.id === "tax30k").rebate;
  check("new cards", "only EveryMile: its own tax amounts", /\$240 at 100k/.test(row([EM])) && /\$300 at 100k/.test(row([EM, "hsbc-red"])) && /\$300 at 100k/.test(row(["hsbc-red"])));
  // SOGO: all cards add up, and the card with the most spending sets the limit. EveryMile 10,000 is at $450: Red 3,000 adds 0. Red 10,000 = $600: EveryMile 3,000 takes it to the $700 limit, +100
  const sogo = (first, card, n) => run(card, { amount: n, merchant: "SOGO", category: "shopping" }, { promos, registrations: { "hsbc-sogo-2026": "2026-12-01" } }, [{ date: "2026-12-10", card: first, amount: 10000, merchant: "SOGO", category: "shopping" }]).merchantOffers[0].units;
  is("SOGO: EveryMile first, then Red", sogo(EM, "hsbc-red", 3000), 0); is("SOGO: Red first, then EveryMile", sogo("hsbc-red", EM, 3000), 100);
  // HSBC's list counts purchases in Hong Kong only, and MTR only at the gates
  is("EM Avis in Japan 1,000 x 1%", run(EM, Object.assign({ amount: 1000, merchant: "Avis" }, fx)).units, 10);
  is("EM MTR at the gate 2.5%", run(EM, { amount: 1000, merchant: "MTR" }).units, 25); is("EM Airport Express 1%", run(EM, { amount: 1000, merchant: "MTR Airport Express" }).units, 10);
  is("AX Watson's Wine online 8 points", run(AX, { amount: 1000, merchant: "Watson's Wine", channel: "online" }, { registrations: all }).units, 8000); is("AX Watson's Wine shop 6 points", run(AX, { amount: 1000, merchant: "Watson's Wine" }, { registrations: all }).units, 6000);
  // Explorer: 3 points; 6 registered; 8 at 5X shops; 10.75 in foreign currency. 300 points = HK$1, 2% fee.
  const reg = { registrations: all };
  is("AX dinner, not registered: 3,000 points = HK$10", run(AX, { amount: 1000, category: "dining" }).net, 10);
  is("AX dinner, registered: 6,000 points = HK$20", run(AX, { amount: 1000, category: "dining" }, reg).net, 20);
  is("AX Wellcome, registered: 8,000 points", run(AX, { amount: 1000, category: "supermarket", merchant: "Wellcome" }, reg).units, 8000);
  is("AX yen: 10,750 points = 35.83, less 20", run(AX, Object.assign({ amount: 1000 }, fx), reg).net, 15.83);
  is("AX HK$ limit: 14,000 used, so 1,000 of 2,000 gets the extra", run(AX, { amount: 2000 }, reg, [{ date: "2026-10-05", card: AX, amount: 14000 }]).units, 9000);
  is("AX limit starts again each quarter", run(AX, { amount: 2000 }, reg, [{ date: "2026-09-05", card: AX, amount: 14000 }]).units, 12000);
  is("AX foreign limit: 12,000 yen spend = 36,000 + 77,500", run(AX, Object.assign({ amount: 12000 }, fx), reg).units, 113500);
  is("AX in January: basic only", run(AX, { date: "2027-01-02", amount: 1000 }, reg).units, 3000);
  is("AX HKTVmall online counts, McDonald's in a shop doesn't", run(AX, { amount: 100, merchant: "HKTVmall", channel: "online" }, reg).units - run(AX, { amount: 100, merchant: "McDonald's", category: "dining" }, reg).units, 200);
  is("AX Octopus 1,000 x 0.5", run(AX, { amount: 1000, payment: "octopus" }, reg).units, 500);
  for (const x of [{ category: "tax" }, { category: "bills" }, { payment: "ewallet" }]) is("AX earns nothing on " + JSON.stringify(x), run(AX, Object.assign({ amount: 1000 }, x), reg).units, 0);
  is("AX DCC abroad earns the HK$ rate and no fee but the shop's markup: 20 - 29.13", run(AX, { amount: 1000, currency: "dcc", region: "overseas" }, reg).net, -9.13);
  check("new cards", "quarter resets", E.nextReset("2026-12-27", "quarter") === "2027-01-01" && E.nextReset("2026-02-10", "quarter") === "2026-04-01" && E.nextReset("2026-09-30", "quarter") === "2026-10-01");
}

// ---- Offers page (Agnes, 27 Dec 2026: "too clumsy now - add a tracker"): spending so far, and words for every offer ----
{
  const mo = (id) => promos.merchantOffers.find((o) => o.id === id), at = "2026-12-27";
  const buy = (merchant, amount, date, card) => ({ merchant, amount, date, card: card || "hsbc-red", currency: "hkd", region: "hk", channel: "instore", payment: "card", category: "shopping" });
  const spent = (id, tx, reg) => E.shopSpent(mo(id), tx, reg, at);
  const same = (name, got, want) => check("offers page", name, got === want, got + " vs " + want);
  same("Broadway: not registered counts nothing", spent("hsbc-broadway-2026", [buy("Broadway", 5000, "2026-12-04")], null), 0);
  same("Broadway: only from the registration date", spent("hsbc-broadway-2026", [buy("Broadway", 5000, "2026-12-01"), buy("Broadway", 700, "2026-12-04")], "2026-12-02"), 700);
  same("Broadway Cinema is not Broadway", spent("hsbc-broadway-2026", [buy("Broadway Cinema", 900, "2026-12-04")], "2026-12-01"), 0);
  same("Broadway: under HK$500 doesn't count", spent("hsbc-broadway-2026", [buy("Broadway", 400, "2026-12-04")], "2026-12-01"), 0);
  same("Mannings: the card with the most, not both added", spent("hsbc-mannings-2026", [buy("Mannings", 600, "2026-12-04"), buy("Mannings", 800, "2026-12-05", "hsbc-vs")], "2026-12-01"), 800);
  for (const o of [...promos.promos, ...promos.merchantOffers.filter((x) => !x.unconfirmed)]) check("offers page", o.id + " has a name for the page", !!(o.page && o.page.name), "no page.name");
  for (const o of promos.promos) for (const r of o.requirements.filter((x) => !x.inRates)) check("offers page", o.id + " " + r.id + " says its goal in plain words", !!(r.say && (r.say.goal || r.say.steps || r.say.of && r.tiers)), "no say.goal");
}

// Trips (2 Jan 2027): a purchase belongs to the trip its date is in, unless it says otherwise. Two trips to one place stay apart.
{
  const trips = [{ id: "tw1", name: "Taiwan", from: "2027-01-03", to: "2027-01-07" }, { id: "tw2", name: "Taiwan", from: "2027-01-22", to: "2027-01-25" }, { id: "jp", name: "Japan", from: "2027-01-07", to: "2027-01-10" }];
  const at = (t) => (P.tripOf(t, trips) || { id: "" }).id;
  for (const [name, t, want] of [["first day", { date: "2027-01-03" }, "tw1"], ["last day", { date: "2027-01-25" }, "tw2"], ["second Taiwan trip that month", { date: "2027-01-23" }, "tw2"], ["between trips", { date: "2027-01-15" }, ""],
    ["a day two trips share goes to the later one", { date: "2027-01-07" }, "jp"], ["flight paid before", { date: "2026-11-20", trip: "tw1" }, "tw1"], ["taken out", { date: "2027-01-04", trip: "none" }, ""],
    ["picked over its date", { date: "2027-01-07", trip: "tw1" }, "tw1"], ["its trip was deleted", { date: "2026-11-20", trip: "gone" }, ""], ["no date", {}, ""]])
    check("trips: " + name, "which trip", at(t) === want, at(t) + " vs " + want);
  check("trips: saved", "only what the date doesn't say", P.tripSaid("tw1", "2027-01-04", trips) === undefined && P.tripSaid("", "2027-01-04", trips) === "none" && P.tripSaid("tw1", "2026-11-20", trips) === "tw1" && P.tripSaid("", "2026-11-20", trips) === undefined);
  check("trips: none set up", "nothing changes", P.tripOf({ date: "2027-01-04" }, []) === null && P.tripOf({ date: "2027-01-04" }, undefined) === null);
}

const summary = {
  playbook: "cash-rebate",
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
