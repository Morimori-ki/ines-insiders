#!/usr/bin/env node
// Copies the current rules, offers, engine and text reader into page/dist/index.html, in place.
// Run after changing anything in data/ or src/: node playbooks/cash-rebate/page/embed.js
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const file = path.join(__dirname, "dist", "index.html");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
let html = fs.readFileSync(file, "utf8");

function put(open, body) {
  const at = html.indexOf(open);
  if (at < 0 || html.indexOf(open, at + 1) > -1) throw new Error("Expected one " + open.slice(0, 60));
  const from = html.indexOf(">", at) + 1;
  html = html.slice(0, from) + body.replace(/<\/script/gi, "<\\/script") + html.slice(html.indexOf("</script>", from));
}
put('<script type="application/json" id="rulesData">', JSON.stringify(JSON.parse(read("data/rules.json"))));
put('<script type="application/json" id="promosData">', JSON.stringify(JSON.parse(read("data/promos.json"))));
put("<script>/*\n * Card rebate engine", read("src/engine.js"));
put("<script>/*\n * Instant, offline reading", read("src/parse.js"));
fs.writeFileSync(file, html);
console.log("Embedded rules " + JSON.parse(read("data/rules.json")).version + " and offers " + JSON.parse(read("data/promos.json")).version);
