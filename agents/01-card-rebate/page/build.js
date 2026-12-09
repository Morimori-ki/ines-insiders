#!/usr/bin/env node
// Builds the single-file page: inlines the engine and the rules/offers data into template.html.
// Run: node agents/01-card-rebate/page/build.js  →  agents/01-card-rebate/page/dist/index.html
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(dir, p), "utf8");
const json = (p) => JSON.stringify(JSON.parse(read(p))).replace(/</g, "\\u003c");
let html = read("page/template.html");
html = html.replace("/*RULES*/", () => json("data/rules.json"));
html = html.replace("/*PROMOS*/", () => json("data/promos.json"));
html = html.replace("/*ENGINE*/", () => read("src/engine.js").replace(/<\/script/gi, "<\\/script"));
html = html.replace("/*PARSE*/", () => read("src/parse.js").replace(/<\/script/gi, "<\\/script"));
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "dist", "index.html"), html);
console.log("Built page/dist/index.html (" + html.length + " bytes)");
