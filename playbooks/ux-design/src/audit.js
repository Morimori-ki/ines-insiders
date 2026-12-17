#!/usr/bin/env node
// Automatic UX audit for any page in this repo.
//   node playbooks/ux-design/src/audit.js <file-or-url> [--out dir] [--json] [--init stub.js]
// --init runs a script before the page loads, e.g. a stub of window.claude with sample data,
// so pages that need Claude's runtime can be audited in their filled-in state.
// Opens the page in Chromium at phone (390 px, light and dark) and desktop (1280 px) sizes,
// saves screenshots, and checks the rules a machine can check. Each finding cites a rule id
// from playbooks/ux-design/guide/. It cannot judge most rules: a person (or Claude) still
// reviews the screenshots against the guide.
"use strict";
const fs = require("fs");
const path = require("path");

const VIEWS = [
  { name: "phone-light", width: 390, height: 844, scheme: "light" },
  { name: "phone-dark", width: 390, height: 844, scheme: "dark" },
  { name: "desktop", width: 1280, height: 800, scheme: "light" },
];
const RANK = { Must: 0, Should: 1, Could: 2 };

// Runs inside the page. Returns raw findings for one view.
function inspect(view) {
  const out = [];
  const add = (rule, severity, what, detail) => out.push({ rule, severity, what, detail, view: view.name });
  const W = innerWidth, H = innerHeight;

  const parse = (c) => {
    const m = c && c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const blend = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1,
  });
  // Background behind an element: walk up, blending translucent layers; null if an image or gradient is in the way.
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let base = getComputedStyle(document.documentElement).colorScheme.includes("dark") && view.scheme === "dark"
      ? { r: 0, g: 0, b: 0, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) base = blend(layers[i], base);
    return base;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
  };
  const label = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    else if (el.classList.length) s += "." + [...el.classList].slice(0, 2).join(".");
    const t = (el.innerText || el.getAttribute("aria-label") || el.value || "").trim().replace(/\s+/g, " ");
    return t ? s + ' "' + t.slice(0, 40) + '"' : s;
  };

  // Page basics (once, on the first view)
  if (view.name === "phone-light") {
    if (!document.documentElement.lang) add("CORE-18", "Should", "<html> has no lang", "Screen readers need the page language (WCAG 3.1.1).");
    if (!document.querySelector('meta[name=viewport][content*="width=device-width"]')) add("CORE-06", "Must", "No mobile viewport meta tag", "Add <meta name=viewport content=\"width=device-width, initial-scale=1\">.");

    // CORE-09: fake precision in visible text
    const text = document.body.innerText || "";
    const pats = [
      /\b\d{1,3}(?:\.\d+)?\s?%\s*(?:personal(?:i[sz]ed)?|how well|feed that|match|fit|confidence|confident|sure|likely|likelihood|accuracy|accurate|hit rate|similar(?:ity)?|compatib\w*)/gi,
      /\b(?:knows? you|understands? you|match(?:es)?|confidence|certainty|similarity|hit rate|accuracy|fit|taste|score)\b[^\d\n]{0,12}\d{1,3}(?:\.\d+)?\s?%/gi,
      /\b(?:confidence|similarity|probability|score)\s*[:=]?\s*0\.\d{2,}/gi,
    ];
    const seen = new Set();
    for (const p of pats) for (const m of text.matchAll(p)) {
      const s = m[0].trim();
      if (seen.has(s.toLowerCase())) continue;
      seen.add(s.toLowerCase());
      add("CORE-09", "Must", 'Fake precision: "' + s + '"', "Replace with a plain reason (\"Because you liked …\") or rank order. [APPLE-ML] [PAIR]");
    }

    // CORE-18: images and fields without names
    for (const img of document.querySelectorAll("img")) {
      if (!img.hasAttribute("alt") && visible(img)) add("CORE-18", "Must", "Image without alt: " + (img.getAttribute("src") || "").slice(0, 60), "Add alt text, or alt=\"\" if decorative. (WCAG 1.1.1)");
    }
    for (const f of document.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea")) {
      if (!visible(f)) continue;
      const named = f.getAttribute("aria-label") || f.getAttribute("aria-labelledby") || f.title || (f.id && document.querySelector('label[for="' + CSS.escape(f.id) + '"]')) || f.closest("label");
      if (!named) add("CORE-18", "Must", "Field without a label: " + label(f), "Give it a visible <label> (placeholder text isn't a label). (WCAG 3.3.2)");
    }
    for (const b of document.querySelectorAll("button,[role=button],a[href]")) {
      if (!visible(b)) continue;
      const name = (b.innerText || "").trim() || b.getAttribute("aria-label") || b.title || (b.querySelector("img[alt]") || {}).alt;
      if (!name) add("CORE-18", "Must", "Control with no name: " + label(b), "Icon-only controls need an aria-label. (WCAG 4.1.2)");
    }

    // CORE-13: font families
    const fams = new Set();
    for (const el of document.querySelectorAll("body, body *")) {
      if (!el.childNodes.length || !visible(el)) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      fams.add(getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "").trim().toLowerCase());
    }
    const real = [...fams].filter((f) => !/mono|courier|menlo|consolas/.test(f));
    if (real.length > 2) add("CORE-13", "Could", "Uses " + real.length + " text font families: " + real.join(", "), "One family (two at most) reads cleaner.");
  }

  // CORE-06: sideways scrolling
  const sw = document.scrollingElement.scrollWidth;
  if (sw > W + 1) {
    let worst = null;
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.right > W + 1 && visible(el) && getComputedStyle(el).position !== "fixed") {
        let clipped = false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ox = getComputedStyle(p).overflowX;
          if (ox !== "visible") { clipped = true; break; }
        }
        if (!clipped && (!worst || r.right > worst.r)) worst = { el, r: r.right };
      }
    }
    add("CORE-06", "Must", "Page scrolls sideways: " + sw + " px wide in a " + W + " px window", worst ? "Widest: " + label(worst.el) : "");
  }

  // Text checks: size and contrast, one finding per distinct style
  const textSeen = new Map();
  for (const el of document.querySelectorAll("body, body *")) {
    if (!visible(el)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(" ");
    if (!own) continue;
    if (el.closest("[aria-hidden=true],svg,script,style,noscript")) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
    if (size < 12 && view.name !== "phone-dark") {
      const k = "size|" + size;
      if (!textSeen.has(k)) { textSeen.set(k, 1); add("CORE-13", size < 11 ? "Should" : "Could", "Text at " + size + " px: " + label(el), "Keep text at 12 px or more (iOS minimum 11 pt, default 17 pt). [APPLE-A11Y]"); }
    }
    const fg = parse(cs.color), bg = bgOf(el);
    if (!fg || !bg) continue;
    const c = ratio(fg.a < 1 ? blend(fg, bg) : fg, bg);
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;
    if (c + 0.005 < need) {
      const k = "c|" + cs.color + "|" + JSON.stringify(bg) + "|" + large;
      if (textSeen.has(k)) { textSeen.get(k).n++; continue; }
      const f = { rule: "CORE-14", severity: "Must", what: "Contrast " + c.toFixed(2) + ":1 (needs " + need + ":1): " + label(el),
        detail: "Text " + cs.color + " on rgb(" + [bg.r, bg.g, bg.b].map(Math.round).join(",") + "). [WCAG22 1.4.3]", view: view.name };
      textSeen.set(k, { n: 0, f });
      out.push(f);
    }
  }

  for (const v of textSeen.values()) if (v.f && v.n) v.f.detail += " Same colours on " + v.n + " more element" + (v.n > 1 ? "s" : "") + ".";

  // CORE-17: tap targets (phone views)
  if (view.width < 600) {
    const sel = "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=checkbox],[role=radio],[role=switch],[onclick]";
    const done = new Set();
    for (const el of document.querySelectorAll(sel)) {
      if (!visible(el) || done.has(el)) continue;
      done.add(el);
      // WCAG 2.5.8 exception: links inside a sentence
      if (el.tagName === "A" && getComputedStyle(el).display === "inline") {
        const p = el.parentElement;
        if (p && (p.innerText || "").trim().length > (el.innerText || "").trim().length + 20) continue;
      }
      // Checkbox/radio wrapped in a bigger label: measure the label
      let box = el;
      if ((el.type === "checkbox" || el.type === "radio") && el.closest("label")) box = el.closest("label");
      const r = box.getBoundingClientRect();
      const w = Math.round(r.width), h = Math.round(r.height);
      if (Math.min(w, h) < 24) add("CORE-17", "Must", "Tap target " + w + "×" + h + " px: " + label(el), "At least 24×24 px (WCAG 2.5.8), ideally 44×44. [APPLE-A11Y] [WCAG22]");
      else if (Math.min(w, h) < 44) add("CORE-17", "Should", "Tap target " + w + "×" + h + " px: " + label(el), "Aim for 44×44 px (Apple) / 48 dp (Android). Padding counts.");
    }
  }

  // CORE-06: text drawn on top of other text (layout collision)
  {
    const boxes = [];
    for (const el of document.querySelectorAll("body *")) {
      if (boxes.length > 600) break;
      if (!visible(el) || el.closest("[aria-hidden=true],svg")) continue;
      // Skip fixed and sticky bars: content scrolling underneath them is expected.
      let pinned = false;
      for (let e = el; e && e !== document.body; e = e.parentElement) { const pos = getComputedStyle(e).position; if (pos === "fixed" || pos === "sticky") { pinned = true; break; } }
      if (pinned) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H * 2) continue;
      // Clip to scrolling or clipping ancestors: text scrolled out of view can't collide.
      let clip = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 };
      for (let e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          const c = e.getBoundingClientRect();
          clip = { left: Math.max(clip.left, c.left), top: Math.max(clip.top, c.top), right: Math.min(clip.right, c.right), bottom: Math.min(clip.bottom, c.bottom) };
        }
      }
      const range = document.createRange();
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        range.selectNodeContents(n);
        for (const t of range.getClientRects()) {
          const b = { left: Math.max(t.left, clip.left), top: Math.max(t.top, clip.top), right: Math.min(t.right, clip.right), bottom: Math.min(t.bottom, clip.bottom) };
          if (b.right - b.left > 2 && b.bottom - b.top > 2) boxes.push({ el, b });
        }
      }
    }
    const hit = new Set();
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const A = boxes[i], B = boxes[j];
      if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
      const w = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left);
      const h = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
      if (w > 4 && h > 4) {
        const k = label(A.el) + " / " + label(B.el);
        if (!hit.has(k)) { hit.add(k); add("CORE-06", "Must", "Text overlaps other text: " + k, "Make room or let one wrap; check at 320 and 390 px."); }
      }
    }
  }

  // CORE-02: strong buttons in the first screen
  if (view.name === "phone-light") {
    const strong = [];
    for (const el of document.querySelectorAll("button,a[href],[role=button],input[type=submit]")) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.top > H || r.bottom < 0) continue;
      const bg = parse(getComputedStyle(el).backgroundColor);
      if (!bg || bg.a < 0.9) continue;
      const page = bgOf(el.parentElement || document.body);
      if (page && ratio(bg, page) >= 3) strong.push(label(el));
    }
    if (strong.length > 1) add("CORE-02", "Should", strong.length + " filled buttons on the first phone screen", strong.slice(0, 6).join("; ") + (strong.length > 6 ? "; …" : "") + ". Keep one primary; make the rest quiet.");
  }
  return out;
}

// Runs inside the page: does anything animate or transition?
function moving() {
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.animationName && cs.animationName !== "none" && cs.animationDuration.split(",").some((d) => parseFloat(d) > 0)) return true;
    if (cs.transitionDuration && cs.transitionDuration.split(",").some((d) => parseFloat(d) > 0)) return true;
  }
  return false;
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
function serve(dir) {
  const http = require("http");
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = path.join(dir, path.normalize(rel).replace(/^([/\\])+/, ""));
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok(srv)));
}

async function audit(target, opts = {}) {
  const { chromium } = require("playwright");
  const outDir = opts.out || null;
  if (outDir) fs.mkdirSync(outDir, { recursive: true });
  // A local file is served over http from its own folder, so the page's fetch() of its data files works.
  let server = null, url = target;
  if (!/^https?:|^file:/.test(target)) {
    const file = path.resolve(target);
    // Serve from the repo root (or the file's folder) so relative links like ../starter/base.css resolve.
    let base = path.dirname(file);
    for (let d = base; d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, ".git"))) { base = d; break; }
    server = await serve(base);
    url = "http://127.0.0.1:" + server.address().port + "/" + path.relative(base, file).split(path.sep).map(encodeURIComponent).join("/");
  }
  const origin = /^https?:/.test(url) ? new URL(url).origin : null;
  const browser = await chromium.launch(opts.executablePath ? { executablePath: opts.executablePath } : {});
  const findings = [], shots = [];
  try {
    for (const view of VIEWS) {
      const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, colorScheme: view.scheme, deviceScaleFactor: 1 });
      if (opts.init) await ctx.addInitScript({ path: path.resolve(opts.init) });
      const page = await ctx.newPage();
      // Pages that call Claude or remote fonts shouldn't hang the audit.
      await page.route("**/*", (route) => {
        const u = route.request().url();
        return /^(file:|data:|about:|blob:)/.test(u) || (origin && u.startsWith(origin + "/")) ? route.continue() : route.abort();
      });
      await page.goto(url, { waitUntil: "load", timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(opts.wait == null ? 600 : opts.wait);
      findings.push(...(await page.evaluate(inspect, view)));
      // CORE-16: with Reduce Motion on, nothing should still animate
      if (view.name === "phone-light" && (await page.evaluate(moving))) {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.waitForTimeout(50);
        if (await page.evaluate(moving)) findings.push({ rule: "CORE-16", severity: "Should", what: "Animations or transitions still run with Reduce Motion on", detail: "Add @media (prefers-reduced-motion: reduce) that turns them off. [APPLE-A11Y]", view: view.name });
        await page.emulateMedia({ reducedMotion: "no-preference" });
      }
      if (outDir) {
        const file = path.join(outDir, view.name + ".png");
        await page.screenshot({ path: file, fullPage: true });
        shots.push(file);
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    if (server) server.close();
  }
  // Merge the same finding seen in several views
  const merged = new Map();
  for (const f of findings) {
    const k = f.rule + "|" + f.what;
    if (merged.has(k)) merged.get(k).views.push(f.view);
    else merged.set(k, { rule: f.rule, severity: f.severity, what: f.what, detail: f.detail, views: [f.view] });
  }
  const list = [...merged.values()].sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.rule.localeCompare(b.rule));
  const counts = { Must: 0, Should: 0, Could: 0 };
  for (const f of list) counts[f.severity]++;
  const result = { target, checked: new Date().toISOString(), counts, findings: list, screenshots: shots };
  if (outDir) {
    fs.writeFileSync(path.join(outDir, "audit.json"), JSON.stringify(result, null, 2));
    fs.writeFileSync(path.join(outDir, "audit.md"), toMarkdown(result));
  }
  return result;
}

function toMarkdown(r) {
  const lines = ["# Automatic UX audit", "", "**Page:** " + r.target, "", "**Must:** " + r.counts.Must + " · **Should:** " + r.counts.Should + " · **Could:** " + r.counts.Could, "",
    "The audit checks only what a machine can. Review the screenshots against `guide/` for the rest.", ""];
  if (!r.findings.length) lines.push("No automatic findings.");
  else {
    lines.push("| Severity | Rule | Finding | Detail | Seen in |", "|---|---|---|---|---|");
    for (const f of r.findings) lines.push("| " + [f.severity, f.rule, f.what, f.detail || "", f.views.join(", ")].map((s) => String(s).replace(/\|/g, "\\|")).join(" | ") + " |");
  }
  if (r.screenshots.length) lines.push("", "Screenshots: " + r.screenshots.map((s) => path.basename(s)).join(", "));
  return lines.join("\n") + "\n";
}

module.exports = { audit, toMarkdown };

if (require.main === module) {
  const args = process.argv.slice(2);
  const target = args.find((a, i) => !a.startsWith("--") && !["--out", "--init"].includes(args[i - 1]));
  if (!target) { console.error("usage: node audit.js <file-or-url> [--out dir] [--json] [--init stub.js]"); process.exit(2); }
  const oi = args.indexOf("--out");
  const out = oi >= 0 ? args[oi + 1] : null;
  const ii = args.indexOf("--init");
  audit(target, { out, init: ii >= 0 ? args[ii + 1] : null, executablePath: process.env.UX_AUDIT_CHROMIUM || undefined })
    .then((r) => { process.stdout.write(args.includes("--json") ? JSON.stringify(r, null, 2) + "\n" : toMarkdown(r)); })
    .catch((e) => { console.error(e.message || e); process.exit(1); });
}
