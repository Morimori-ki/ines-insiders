#!/usr/bin/env node
// Builds the single-file Finance page: inlines the Cash rebate reader, the Finance reader and engine, and the categories.
// Run: node playbooks/finance/page/build.js  →  playbooks/finance/page/dist/index.html
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(dir, p), "utf8");
const js = (p) => read(p).replace(/<\/script/gi, "<\\/script");
let html = read("page/template.html");
html = html.replace("/*QUICKPARSE*/", () => js("../cash-rebate/src/parse.js"));
html = html.replace("/*FPARSE*/", () => js("src/parse.js"));
html = html.replace("/*ENGINE*/", () => js("src/engine.js"));
html = html.replace("/*CATS*/", () => JSON.stringify(JSON.parse(read("data/categories.json"))).replace(/</g, "\\u003c"));
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "dist", "index.html"), html);
console.log("Built page/dist/index.html (" + html.length + " bytes)");
