#!/usr/bin/env node
// Builds the single-file page: inlines the rules and the engine into template.html.
// Run: node playbooks/email-digest/page/build.js  →  playbooks/email-digest/page/dist/index.html
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(dir, p), "utf8");
const rules = JSON.stringify(JSON.parse(read("data/rules.json"))).replace(/</g, "\\u003c");
let html = read("page/template.html");
html = html.replace("/*RULES_JSON*/", () => "window.DIGEST_RULES = " + rules + ";");
html = html.replace("/*ENGINE*/", () => read("src/engine.js").replace(/<\/script/gi, "<\\/script"));
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "dist", "index.html"), html);
console.log("Built page/dist/index.html (" + html.length + " bytes)");
