#!/usr/bin/env node
// Email digest command line, for chat and scheduled runs (the page does the same in the browser).
//   node playbooks/email-digest/src/cli.js query                         Gmail search for the last 24 hours
//   node playbooks/email-digest/src/cli.js prompt <pages.json> [rules]   Claude prompt(s) for the threads
//   node playbooks/email-digest/src/cli.js digest <pages.json> <verdicts.json>   digest as text
// <pages.json>: {"pages":[<search_threads payload>, …]} or one payload. <verdicts.json>: Claude's JSON array.
const fs = require("fs");
const path = require("path");
const D = require("./engine.js");
const RULES = require(path.join(__dirname, "..", "data", "rules.json"));
const [cmd, a, b] = process.argv.slice(2);
const load = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const pagesOf = (x) => (Array.isArray(x.pages) ? x.pages : [x]);
const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Hong_Kong" });

if (cmd === "query") console.log(D.buildQuery(RULES, Date.now()));
else if (cmd === "prompt") {
  const pre = D.preSort(D.collect(pagesOf(load(a)), RULES), RULES);
  D.batches(pre.forClaude, RULES.limits.batch).forEach((g, i) => console.log((i ? "\n=====BATCH=====\n" : "") + D.buildPrompt(g, RULES, today)));
} else if (cmd === "digest") {
  const pre = D.preSort(D.collect(pagesOf(load(a)), RULES), RULES);
  const pv = D.parseVerdicts(load(b), pre.forClaude, RULES);
  const d = D.assemble(pre.forClaude, pv.verdicts, pre.skipped, { rules: RULES, problems: pv.problems });
  console.log(D.digestText(d));
  if (pv.problems.length) console.log("\n(problems: " + pv.problems.join("; ") + ")");
} else {
  console.log("Usage: cli.js query | prompt <pages.json> | digest <pages.json> <verdicts.json>");
  process.exit(1);
}
