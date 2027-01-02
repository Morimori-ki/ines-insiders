#!/usr/bin/env node
// Checks a GTM evidence file: every fact has a source, research is fresh, and claims are only usable with proof.
// Run: node playbooks/gtm/src/check.js <evidence.json> [YYYY-MM-DD]
const fs = require("fs");
const DAY = 86400000;
const STATUS = ["proven", "conditional", "testing", "blocked"];
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

function check(e, today) {
  const problems = [];
  const add = (where, what) => problems.push(where + ": " + what);
  const list = (k) => { if (Array.isArray(e[k]) && e[k].length) return e[k]; add(k, "missing or empty"); return []; };
  const maxAge = e.maxAgeDays || 35;
  for (const c of list("competitors")) {
    const name = c.name || "unnamed competitor";
    if (!["direct", "indirect"].includes(c.tier)) add(name, "tier must be direct or indirect");
    if (!isDate(c.checked)) add(name, "no valid checked date");
    else {
      const age = Math.round((Date.parse(today) - Date.parse(c.checked)) / DAY);
      if (age < 0) add(name, "checked date is in the future");
      if (age > maxAge) add(name, "last checked " + age + " days ago (limit " + maxAge + ")");
    }
    if (!(c.facts || []).length) add(name, "no facts");
    for (const f of c.facts || []) if (!/^https:\/\//.test(f.source || "")) add(name, "fact without a source: " + f.text);
  }
  const claims = list("claims");
  for (const c of claims) {
    if (!STATUS.includes(c.status)) add(c.text, "unknown status " + c.status);
    if (["proven", "conditional"].includes(c.status) && !c.proof) add(c.text, "marked " + c.status + " without proof");
    if (c.status === "conditional" && !c.condition) add(c.text, "no condition given");
    if (["testing", "blocked"].includes(c.status) && !c.needs) add(c.text, "doesn't say what would prove it");
  }
  const by = (s) => claims.filter((c) => c.status === s).map((c) => c.text);
  return { problems, canSay: by("proven"), canSayIf: claims.filter((c) => c.status === "conditional").map((c) => c.text + " (" + c.condition + ")"), cannotSay: by("testing").concat(by("blocked")) };
}

module.exports = { check };
if (require.main === module) {
  const [file, today] = process.argv.slice(2);
  if (!file || (today && !isDate(today))) { console.error("Usage: check.js <evidence.json> [YYYY-MM-DD]"); process.exit(2); }
  const r = check(JSON.parse(fs.readFileSync(file, "utf8")), today || new Date().toISOString().slice(0, 10));
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.problems.length ? 1 : 0);
}
