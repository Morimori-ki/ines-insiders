#!/usr/bin/env node
// Code checks for the Uniqlo HK offers playbook. Run: node evals/checks/uniqlo_offers.js
// Expected values are hand-worked (evals/test_sets/uniqlo-offers/cases.json).
const path = require("path");
const root = path.join(__dirname, "..", "..");
const E = require(path.join(root, "playbooks/uniqlo-offers/src/engine.js"));
const RULES = require(path.join(root, "playbooks/uniqlo-offers/data/rules.json"));
const SAMPLE = require(path.join(root, "playbooks/uniqlo-offers/data/sample_fetched.json"));
const set = require(path.join(root, "evals/test_sets/uniqlo-offers/cases.json"));

let checks = 0, passed = 0;
const failures = [];
const score = {};
function check(area, id, label, ok, detail) {
  checks++; score[area] = score[area] || [0, 0]; score[area][1]++;
  if (ok) { passed++; score[area][0]++; } else failures.push(area + " · " + id + " · " + label + (detail ? " · " + detail : ""));
  return ok;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (x) => JSON.parse(JSON.stringify(x));
function merge(base, patch) {
  const out = clone(base);
  for (const [k, v] of Object.entries(patch)) out[k] = v && typeof v === "object" && !Array.isArray(v) ? { ...out[k], ...v } : v;
  return out;
}
function addDays(d, n) { return new Date(Date.parse(d + "T00:00:00Z") + n * 86400e3).toISOString().slice(0, 10); }
function weatherOf(c) {
  return { now: { tempC: c.now }, forecast: c.forecast.map(([minC, maxC], i) => ({ date: addDays(c.today, i + 1), minC, maxC })) };
}

// 1. Warmth levels
for (const c of set.warmth) {
  const w = E.warmth({ name: c.name, categories: c.categories }, RULES);
  check("warmth", c.name, "level", w.level === c.level, "want " + c.level + " got " + w.level);
}

// 2. Hong Kong weather → which warmth suits
for (const c of set.hkNeed) {
  const n = E.hkNeed(weatherOf(c), RULES, c.today);
  if (c.expect === null) { check("weather", c.id, "no forecast → null", n === null); continue; }
  for (const [k, v] of Object.entries(c.expect)) check("weather", c.id, k, same(n[k], v), "want " + JSON.stringify(v) + " got " + JSON.stringify(n[k]));
}

// 3. One item against every rule
{
  const A = set.assess;
  const need = E.hkNeed(weatherOf(set.hkNeed.find((h) => h.id === A.weather)), RULES, A.today);
  for (const c of A.cases) {
    const a = E.assess(c.item, { rules: RULES, need, stock: c.stock || null, today: A.today });
    for (const [k, v] of Object.entries(c.expect)) check("rules", c.id, k, same(a[k], v), "want " + JSON.stringify(v) + " got " + JSON.stringify(a[k]));
  }
}

// 4. Rules Ines adds later (patched copies of rules.json)
{
  const A = set.assess;
  const need = E.hkNeed(weatherOf(set.hkNeed.find((h) => h.id === A.weather)), RULES, A.today);
  for (const c of set.rulesChanges) {
    const a = E.assess(c.item, { rules: merge(RULES, c.patch), need, stock: null, today: A.today });
    for (const [k, v] of Object.entries(c.expect)) check("new rules", c.id, k, same(a[k], v), "want " + JSON.stringify(v) + " got " + JSON.stringify(a[k]));
  }
}

// 5. New or cheaper since last told
for (const c of set.change) {
  const got = E.change({ productCode: "x", price: c.price }, c.seen.price != null ? { x: c.seen } : {});
  check("change", c.id, "verdict", got === c.expect, "want " + c.expect + " got " + got);
}

// 6. Whole run on the sample, then a second run with what was sent recorded
{
  const D = set.digestSample, x = D.expect;
  const dg = E.digest(SAMPLE, RULES, { today: D.today, stock: null, seen: {} });
  check("digest", "sample", "listed", dg.counts.listed === x.listed, "got " + dg.counts.listed);
  check("digest", "sample", "matches", dg.counts.matches === x.matches, "got " + dg.counts.matches);
  check("digest", "sample", "sent", dg.counts.sent === x.sent, "got " + dg.counts.sent);
  check("digest", "sample", "order", same(dg.send.map((m) => m.productCode), x.order), JSON.stringify(dg.send.map((m) => m.productCode)));
  for (const p of x.notMatched) check("digest", "sample", "not matched " + p, !dg.matches.some((m) => m.productCode === p));
  const msg = E.message(dg, RULES);
  for (const s of x.messageHas) check("digest", "message", s, msg.includes(s), msg.split("\n")[0]);
  const seen = E.mergeSeen({}, dg.marks, D.today);
  const dg2 = E.digest(SAMPLE, RULES, { today: D.today, stock: null, seen });
  check("digest", "second run", "sends nothing", dg2.counts.sent === x.secondRunSends, "got " + dg2.counts.sent);
  check("digest", "second run", "message", E.message(dg2, RULES).includes(x.secondRunMessageHas), E.message(dg2, RULES));
  const cheaper = clone(SAMPLE); cheaper.items.find((i) => i.productCode === "u0000000056643").price = 349;
  const dg3 = E.digest(cheaper, RULES, { today: "2026-12-10", stock: null, seen });
  check("digest", "price drop", "only the cheaper item is sent", same(dg3.send.map((m) => m.productCode), ["u0000000056643"]), JSON.stringify(dg3.send.map((m) => m.productCode)));
  check("digest", "price drop", "says so", E.message(dg3, RULES).includes("price dropped"));
  const packed = { ...SAMPLE, itemKeys: Object.keys(SAMPLE.items[0]), items: SAMPLE.items.map((i) => Object.keys(SAMPLE.items[0]).map((k) => i[k])) };
  check("digest", "unpack", "same answer from the packed form", same(E.digest(E.unpack(packed), RULES, { today: D.today, seen: {} }).counts, dg.counts));
  const cand = E.candidates(SAMPLE, RULES, D.today, { u0000000054207: { price: 149, at: "2026-12-08" } }, 40);
  check("digest", "candidates", "skip items already told about", !cand.includes("u0000000054207") && cand.length === 9, JSON.stringify(cand));
  const noWeather = E.digest({ ...SAMPLE, weather: null }, RULES, { today: D.today, seen: {} });
  check("digest", "no weather", "UK picks only", noWeather.matches.every((m) => m.fitsUk && !m.fitsHk), "");
}

// 7. Colourways of one style collapse into one line
{
  const G = set.grouping, x = G.expect;
  const F = { weather: weatherOf(set.hkNeed[0]), items: G.items, errors: [] };
  const dg = E.digest(F, RULES, { today: "2026-12-09", stock: G.stock, seen: {} });
  check("grouping", "lines", "count", dg.send.length === x.lines, "got " + dg.send.length);
  check("grouping", "first", "products", same(dg.send[0].productCodes, x.first), JSON.stringify(dg.send[0].productCodes));
  const msg = E.message(dg, RULES);
  check("grouping", "first", "colours", msg.includes(x.firstColours), msg);
  check("grouping", "first", "colourways", msg.includes(x.firstHas), msg);
  check("grouping", "first", "no 'only N left' on a group", !dg.send[0].flags.some((f) => /left/.test(f)));
  check("grouping", "marks", "every product", same(Object.keys(dg.marks).sort(), x.marks), JSON.stringify(Object.keys(dg.marks)));
  const one = E.digest(F, merge(RULES, { notify: { max: 1 } }), { today: "2026-12-09", stock: G.stock, seen: {} });
  check("grouping", "max 1", "one more", one.more === x.maxOneMore && one.send.length === 1, "more " + one.more);
  check("grouping", "max 1", "the unsent line is recorded too", same(Object.keys(one.marks).sort(), x.maxOneMarks), JSON.stringify(Object.keys(one.marks)));
}

// 8. Seen list
{
  const M = set.mergeSeen;
  const s = E.mergeSeen(M.seen, M.marks, M.today);
  check("seen", "merge", "keys", same(Object.keys(s).sort(), M.expect.keys), JSON.stringify(Object.keys(s)));
  check("seen", "merge", "latest price wins", s.keep.price === M.expect.keepPrice);
}

console.log("Uniqlo HK offers: " + passed + "/" + checks + " checks pass");
for (const [a, [p, n]] of Object.entries(score)) console.log("  " + a.padEnd(10) + " " + p + "/" + n);
if (failures.length) { console.log("\nFailures:"); for (const f of failures) console.log("  ✗ " + f); process.exit(1); }
