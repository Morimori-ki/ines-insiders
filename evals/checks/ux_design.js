#!/usr/bin/env node
// Checks for the UX design playbook. Run: node evals/checks/ux_design.js
// 1. The guide: every rule has a unique id, a severity, and at least one known source (or an Ines tag);
//    every tag it cites exists; every source is used; every type file is routed from CLAUDE.md.
// 2. The audit: finds every planted problem in fixtures/bad.html, nothing Must/Should in fixtures/good.html,
//    and flags fake precision without flagging real numbers.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const PB = path.join(root, "playbooks/ux-design");
const set = require(path.join(root, "evals/test_sets/ux-design/cases.json"));

let checks = 0, passed = 0;
const failures = [], score = {};
function check(area, id, label, ok, detail) {
  checks++; score[area] = score[area] || [0, 0]; score[area][1]++;
  if (ok) { passed++; score[area][0]++; } else failures.push(area + " · " + id + " · " + label + (detail ? " · " + detail : ""));
  return ok;
}

// ---- 1. Guide integrity
const sourcesMd = fs.readFileSync(path.join(PB, "guide/sources.md"), "utf8");
const sourceTags = new Set([...sourcesMd.matchAll(/^\| `([A-Z0-9-]+)` \|/gm)].map((m) => m[1]));
check("guide", "sources", "sources.md lists sources", sourceTags.size >= 15, sourceTags.size + " found");
for (const line of sourcesMd.split("\n").filter((l) => /^\| `[A-Z0-9-]+` \|/.test(l))) {
  const tag = line.match(/`([A-Z0-9-]+)`/)[1];
  check("guide", tag, "source has an https link", /\]\(https:\/\/[^)]+\)/.test(line));
}

const guideFiles = ["guide/core.md", ...fs.readdirSync(path.join(PB, "guide/types")).map((f) => "guide/types/" + f)];
const rules = new Map();
const cited = new Set();
const refs = [];
for (const f of guideFiles) {
  const md = fs.readFileSync(path.join(PB, f), "utf8");
  const ruleLines = md.split("\n").filter((l) => /^- \*\*[A-Z]+-\d{2} · /.test(l));
  check("guide", f, "has rules", ruleLines.length >= 5, ruleLines.length + " rules");
  for (const l of ruleLines) {
    const id = l.match(/^- \*\*([A-Z]+-\d{2})/)[1];
    check("guide", id, "unique id", !rules.has(id), "also in " + rules.get(id));
    rules.set(id, f);
    check("guide", id, "has a severity", /\*(Must|Should|Could)\b/.test(l));
    const tags = [...l.matchAll(/`\[([A-Z0-9-]+)\]`/g)].map((m) => m[1]);
    const ines = /\*\*Ines\*\*/.test(l);
    const srcTags = tags.filter((t) => sourceTags.has(t));
    check("guide", id, "cites a published source or Ines", srcTags.length > 0 || ines, "tags: " + tags.join(", "));
    srcTags.forEach((t) => cited.add(t));
    tags.filter((t) => !sourceTags.has(t)).forEach((t) => refs.push([id, t]));
  }
}
for (const [id, t] of refs) check("guide", id, "cross-reference " + t + " is a rule id", rules.has(t));
for (const t of sourceTags) check("guide", t, "source is cited by at least one rule", cited.has(t));
check("guide", "count", "at least 70 rules", rules.size >= 70, rules.size + " rules");

const claudeMd = fs.readFileSync(path.join(PB, "CLAUDE.md"), "utf8");
for (const f of guideFiles.filter((f) => f.startsWith("guide/types/"))) check("guide", f, "routed from CLAUDE.md", claudeMd.includes("`" + f + "`"));
const rootMd = fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8");
check("guide", "root", "root CLAUDE.md routes to the playbook", rootMd.includes("playbooks/ux-design/CLAUDE.md"));
const coreCount = guideFiles.includes("guide/core.md") ? [...rules.values()].filter((f) => f === "guide/core.md").length : 0;
check("guide", "core-count", "CLAUDE.md states the core rule count", claudeMd.includes(coreCount + " rules for every app"), coreCount + " core rules");

// ---- 2. Audit
async function auditChecks() {
  let audit;
  try { audit = require(path.join(PB, "src/audit.js")).audit; require("playwright"); }
  catch (e) { check("audit", "setup", "Playwright available", false, e.message); return; }
  const opts = { wait: 200, executablePath: process.env.UX_AUDIT_CHROMIUM || undefined };
  const bad = await audit(path.join(PB, "fixtures/bad.html"), opts);
  for (const c of set.bad) {
    const hit = bad.findings.find((f) => f.rule === c.rule && f.severity === c.severity && (f.what + " " + (f.detail || "")).includes(c.match));
    check("audit", c.id, c.rule + " " + c.severity + " found", !!hit, JSON.stringify(bad.findings.filter((f) => f.rule === c.rule).map((f) => f.severity + ": " + f.what)));
  }
  const good = await audit(path.join(PB, "fixtures/good.html"), opts);
  check("audit", "good", "good.html has no Must or Should", good.counts.Must === 0 && good.counts.Should === 0, JSON.stringify(good.findings.map((f) => f.rule + " " + f.what)));

  // Fake precision text: flag vs allow, on generated pages
  const os = require("os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-eval-"));
  const page = (lines) => '<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' + lines.map((t) => "<p>" + t + "</p>").join("") + "</body></html>";
  for (const kind of ["flag", "allow"]) {
    for (const t of set.fakePrecisionText[kind]) {
      const f = path.join(tmp, kind + "-" + set.fakePrecisionText[kind].indexOf(t) + ".html");
      fs.writeFileSync(f, page([t]));
      const r = await audit(f, { wait: 0, executablePath: opts.executablePath });
      const flagged = r.findings.some((x) => x.rule === "CORE-09");
      check("precision", kind + ": " + t, kind === "flag" ? "flagged" : "not flagged", kind === "flag" ? flagged : !flagged);
    }
  }
}

auditChecks().then(() => {
  for (const [a, [p, t]] of Object.entries(score)) console.log(a.padEnd(10) + p + "/" + t);
  console.log((passed === checks ? "PASS " : "FAIL ") + passed + "/" + checks);
  if (failures.length) { console.log("\nFailures:"); failures.forEach((f) => console.log(" - " + f)); }
  process.exit(passed === checks ? 0 : 1);
});
