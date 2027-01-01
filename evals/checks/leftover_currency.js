// Checks for the leftover money counter. Run: node evals/checks/leftover_currency.js
// readings.json holds real photos read by eye, written as Claude would reply, with totals worked out by hand.
const assert = require("assert"), path = require("path");
const app = path.join(__dirname, "../../playbooks/leftover-currency/app");
const C = require(path.join(app, "count.js")), live = require(path.join(app, "rates.json"));
const sets = require("../test_sets/leftover-currency/readings.json");
let n = 0, bad = 0;
const test = (name, fn) => { n++; try { fn(); } catch (e) { bad++; console.log("FAIL " + name + "\n  " + e.message); } };
const near = (a, b, m) => assert(Math.abs(a - b) < 0.005, `${m || ""} got ${a}, want ${b}`);
const rowsOf = ps => { const m = new Map(); for (const p of ps) { const k = C.keyOf(p); m.has(k) ? m.get(k).n++ : m.set(k, { ...p, n: 1 }); } return [...m.values()]; };
const R = { per: { USD: 1, HKD: 8, GBP: 0.8, JPY: 160, EUR: 0.9 } }; // round numbers, easy to check by hand

for (const s of sets) test(s.name, () => {
  const got = C.clean(s.reply), t = C.total(rowsOf(got.pieces), "HKD", R);
  assert.equal(got.pieces.length, s.pieces);
  for (const [c, v] of Object.entries(s.own)) near(t.groups.find(g => g.c === c).own, v, c);
  near(t.all, s.hkd, "HKD");
  assert.deepEqual(t.noRate, s.noRate || []);
  assert.equal(got.pieces.filter(p => !p.sure).length, s.unsure || 0);
});
const one = p => C.clean({ pieces: [p] }).pieces[0];
test("50 for a 50p coin is read as £0.50 and marked to check", () => { const p = one({ c: "GBP", k: "coin", v: 50 }); near(p.v, 0.5); assert.equal(p.sure, false); });
test("a ¥3,000 note is kept but marked to check", () => assert.equal(one({ c: "JPY", k: "note", v: 3000, sure: true }).sure, false));
test("a ¥100 coin needs no check", () => assert.equal(one({ c: "jpy", k: "coin", v: 100 }).sure, true));
test("zero, negative, text and missing values are dropped", () => assert.equal(C.clean({ pieces: [{ c: "USD", v: 0 }, { c: "USD", v: -5 }, { c: "USD", v: "x" }, { c: "dollars", v: 1 }, null, 3] }).pieces.length, 0));
test("a broken reply gives an empty count", () => { for (const r of [null, 3, "x", [], {}, { pieces: "x" }]) assert.equal(C.clean(r).pieces.length, 0); });
test("positions stay on the photo", () => { const p = one({ c: "USD", k: "note", v: 1, x: 1.4, y: -1 }); assert.deepEqual([p.x, p.y], [1, 0]); assert.equal(one({ c: "USD", k: "note", v: 1, x: "a" }).x, null); });
test("ten 10p coins make exactly £1", () => assert.equal(C.total([{ c: "GBP", k: "coin", v: 0.1, n: 10 }], "GBP", R).groups[0].own, 1));
test("notes and coins split: £10 + 50p = HK$100 + HK$5", () => { const t = C.total([{ c: "GBP", k: "note", v: 10, n: 1 }, { c: "GBP", k: "coin", v: 0.5, n: 1 }], "HKD", R); near(t.notes, 100); near(t.coins, 5); });
test("an HK$10 note and an HK$10 coin stay apart", () => assert.notEqual(C.keyOf({ c: "HKD", k: "note", v: 10 }), C.keyOf({ c: "HKD", k: "coin", v: 10 })));
test("amounts are written the usual way", () => assert.deepEqual([C.amount("JPY", 1320), C.amount("GBP", 3.2), C.face("GBP", 0.5), C.face("USD", 0.25), C.face("HKD", 20), C.face("CNY", 0.5)], ["¥1,320", "£3.20", "50p", "25¢", "HK$20", "CN¥0.50"]));
test("home currency follows the time zone, or HKD", () => assert.deepEqual(["Asia/Hong_Kong", "Europe/London", "Mars/Base", undefined].map(C.homeFor), ["HKD", "GBP", "HKD", "HKD"]));
test("every listed currency has a live rate", () => { for (const c of Object.keys(C.MONEY)) assert(live.per[c] > 0, c); });
test("live rates: HKD inside its band, date is real", () => { assert(live.per.HKD > 7.7 && live.per.HKD < 7.9); assert(!isNaN(new Date(live.date))); });
console.log(`${n - bad} of ${n} checks passed`);
process.exit(bad ? 1 : 0);
