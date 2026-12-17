#!/usr/bin/env node
// Email digest command line, for chat and scheduled runs (the page does the same in the browser).
//   cli.js query                                    Gmail search for the last 24 hours
//   cli.js prompt <pages.json>                      sorting prompt(s), one row per sender
//   cli.js news <pages.json>                        ids of the news emails to read in full (get_thread)
//   cli.js news-prompt <bodies.json>                news prompt; bodies = [{id, subject, date, text}]; saves link tokens to /tmp/ed-links.json
//   cli.js digest <pages.json> <verdicts.json> [news.json]   the digest as text
// <pages.json>: {"pages":[<search_threads payload>, …]} or one payload.
const fs = require("fs");
const path = require("path");
const D = require("./engine.js");
const RULES = require(path.join(__dirname, "..", "data", "rules.json"));
const [cmd, a, b, c] = process.argv.slice(2);
const load = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const pagesOf = (x) => (Array.isArray(x.pages) ? x.pages : [x]);
const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Hong_Kong" });
const prep = (p) => { const items = D.collect(pagesOf(load(p)), RULES); const pre = D.preSort(items, RULES); return { items, pre, groups: D.groupBySender(pre.forClaude) }; };

if (cmd === "query") console.log(D.buildQuery(RULES, Date.now()));
else if (cmd === "prompt") D.batches(prep(a).groups, RULES.limits.batch).forEach((g, i) => console.log((i ? "\n=====BATCH=====\n" : "") + D.buildPrompt(g, RULES, today)));
else if (cmd === "news") console.log(prep(a).pre.news.slice(0, RULES.news.maxEmails).map((e) => e.id).join("\n"));
else if (cmd === "news-prompt") { const prep = D.prepareNews(load(a), RULES); fs.writeFileSync("/tmp/ed-links.json", JSON.stringify(prep.links)); console.log(D.buildNewsPrompt(prep, RULES)); }
else if (cmd === "digest") {
  const { items, pre, groups } = prep(a);
  const pv = D.parseVerdicts(load(b), groups, RULES);
  const links = fs.existsSync("/tmp/ed-links.json") ? load("/tmp/ed-links.json") : {};
  const nv = c ? D.parseNews(load(c), pre.news, RULES, links) : D.fallbackNews(pre.news);
  const news = { label: RULES.news.label, stories: nv.stories, emails: pre.news.length, promoEmails: pre.news.filter((e) => nv.promo.includes(e.id)) };
  const d = D.assemble(groups, pv.verdicts, pre.skipped, { rules: RULES, problems: pv.problems, news, total: items.length });
  console.log(D.digestText(d, RULES));
  if (pv.problems.length) console.log("\n(problems: " + pv.problems.join("; ") + ")");
} else {
  console.log("Usage: cli.js query | prompt <pages> | news <pages> | news-prompt <bodies> | digest <pages> <verdicts> [news]");
  process.exit(1);
}
