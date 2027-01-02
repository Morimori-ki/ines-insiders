#!/usr/bin/env node
// Tests for the GTM evidence check. Run: node evals/checks/gtm.js
const path = require("path");
const { check } = require(path.join(__dirname, "../../playbooks/gtm/src/check.js"));
const good = () => ({
  competitors: [{ name: "Rival", tier: "direct", checked: "2027-01-01", facts: [{ text: "Free", source: "https://example.com" }] }],
  claims: [{ text: "A", status: "proven", proof: "test" }, { text: "B", status: "blocked", needs: "a test" }, { text: "C", status: "conditional", proof: "test", condition: "when on" }, { text: "D", status: "testing", needs: "friends" }],
});
// [name, change to a good file, date, text expected in the one problem ("" = no problem)]
const cases = [
  ["good file", () => {}, "2027-01-02", ""],
  ["35 days is fresh", () => {}, "2027-02-05", ""],
  ["36 days is stale", () => {}, "2027-02-06", "36 days ago"],
  ["future date", (e) => { e.competitors[0].checked = "2027-02-01"; }, "2027-01-02", "future"],
  ["impossible date", (e) => { e.competitors[0].checked = "2027-02-30"; }, "2027-03-02", "no valid checked date"],
  ["fact without a source", (e) => { delete e.competitors[0].facts[0].source; }, "2027-01-02", "without a source"],
  ["no facts", (e) => { e.competitors[0].facts = []; }, "2027-01-02", "no facts"],
  ["bad tier", (e) => { e.competitors[0].tier = "big"; }, "2027-01-02", "tier"],
  ["proven without proof", (e) => { delete e.claims[0].proof; }, "2027-01-02", "without proof"],
  ["blocked without a way out", (e) => { delete e.claims[1].needs; }, "2027-01-02", "what would prove it"],
  ["conditional without a condition", (e) => { delete e.claims[2].condition; }, "2027-01-02", "no condition"],
  ["unknown status", (e) => { e.claims[0].status = "maybe"; }, "2027-01-02", "unknown status"],
  ["no claims", (e) => { e.claims = []; }, "2027-01-02", "missing or empty"],
];
let passed = 0;
const failures = [];
const test = (name, ok, got) => (ok ? passed++ : failures.push(name + " · got " + JSON.stringify(got)));
for (const [name, change, today, want] of cases) {
  const e = good(); change(e);
  const p = check(e, today).problems;
  test(name, want ? p.length === 1 && p[0].includes(want) : p.length === 0, p);
}
const r = check(good(), "2027-01-02");
test("only proven claims can be said", r.canSay.join() === "A", r.canSay);
test("testing and blocked can't be said", r.cannotSay.join() === "D,B", r.cannotSay);
test("a condition is shown with its claim", r.canSayIf.join() === "C (when on)", r.canSayIf);
console.log(JSON.stringify({ checksPassed: passed + "/" + (cases.length + 3), failures }, null, 2));
process.exit(failures.length ? 1 : 0);
