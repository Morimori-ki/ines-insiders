/*
 * Uniqlo HK offers engine. Pure functions: no network, no files. Same input → same answer.
 *
 * Input shapes
 *   fetched = { fetchedAt, weather: { now: {tempC, at}, forecast: [{date, minC, maxC, text}] }, items: [item], errors: [] }
 *   item    = { productCode, code, name, nameZh, gender, sections: ["limited"|"sale"], label, price, was,
 *               offerEnds: "YYYY-MM-DD"|null, season, categories: ["all-women-…"] }
 *   stock   = { "<productCode>": { colours: ["09 黑色"], stock: 12 } | { error } }   (optional; from uniqloStock)
 *   seen    = { "<productCode>": { price, name, at } }   items already told about, and at what price
 *   rules   = data/rules.json
 *
 * Rules, in order (each is a check in evals/checks/uniqlo_offers.js):
 *   1. Offer: the item is in a section listed in rules.offers.sections, its discount is at least
 *      minDiscountPct, and its label is not in excludeLabels.
 *   2. Her size: the listing was already filtered to her size in online stock. If a stock check ran,
 *      0 units in her size = not a match; units ≤ lowStockAt are flagged.
 *   3. Warmth: first rule in rules.warmth.rules whose regex matches (on the English name, the category
 *      codes, or both, as the rule's "on" says).
 *   4. Hong Kong: the coldest forecast minimum over the next hkWeather.days days picks a band; the item
 *      suits Hong Kong when its warmth level is one of that band's levels.
 *   5. UK winter: warmth level in ukWinter.levels, or the name/category matches ukWinter.alwaysInclude,
 *      unless it matches ukWinter.never (short sleeves, AIRism, UV pieces).
 *   6. Exclusions: rules.exclude.match regexes; a match is never notified.
 *   7. Notify: a match that is new, or cheaper than the price last recorded. Colourways of one style at
 *      one price are one line. Sorted: limited offers ending within endingSoonDays first, then biggest
 *      discount, then lowest price. At most notify.max lines; the rest are counted, and all are recorded
 *      as seen so the next run sends only what is really new.
 */

const DAY = 86400e3;

// The browser prints items as arrays (uniqloPack) to keep the output small; turn them back into objects
function unpack(fetched) {
  if (!fetched.itemKeys) return fetched;
  const K = fetched.itemKeys;
  return { ...fetched, itemKeys: undefined, items: fetched.items.map((a) => Object.fromEntries(K.map((k, i) => [k, a[i]]))) };
}

function rx(s) { return new RegExp(s, "i"); }
function textOf(item, on) {
  if (on === "name") return item.name || "";
  if (on === "categories") return (item.categories || []).join(" | ");
  return [item.name || "", ...(item.categories || [])].join(" | ");
}

function warmth(item, rules) {
  for (const r of rules.warmth.rules) if (rx(r.match).test(textOf(item, r.on))) return { level: r.level, label: r.label };
  const d = rules.warmth.default;
  const lbl = (rules.warmth.rules.find((r) => r.level === d) || {}).label || "mild";
  return { level: d, label: lbl };
}

function daysBetween(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY); }

// Hong Kong weather for the coming days → which warmth levels suit
function hkNeed(weather, rules, today) {
  const cfg = rules.hkWeather;
  if (!weather || !weather.forecast || !weather.forecast.length) return null;
  const window = weather.forecast.filter((f) => f.date > today && daysBetween(today, f.date) <= cfg.days);
  const days = window.length ? window : weather.forecast.slice(0, cfg.days);
  let minC = Math.min(...days.map((f) => f.minC));
  if (weather.now && typeof weather.now.tempC === "number") minC = Math.min(minC, weather.now.tempC);
  const maxC = Math.max(...days.map((f) => f.maxC));
  const band = cfg.bands.find((b) => minC <= b.minAtMost) || cfg.bands[cfg.bands.length - 1];
  return { minC, maxC, days: days.length, from: days[0].date, to: days[days.length - 1].date, levels: band.levels, say: band.say, nowC: weather.now ? weather.now.tempC : null };
}

function offerOf(item, rules) {
  const s = (item.sections || []).filter((x) => rules.offers.sections.includes(x));
  if (!s.length) return null;
  return s.includes("limited") ? "limited" : s[0];
}

function discount(item) {
  if (!item.was || !(item.was > item.price)) return { pct: 0, saving: 0 };
  return { pct: Math.round(((item.was - item.price) / item.was) * 100), saving: +(item.was - item.price).toFixed(2) };
}

// One item against every rule
function assess(item, ctx) {
  const { rules, need, stock, today } = ctx;
  const why = [];
  const offer = offerOf(item, rules);
  const d = discount(item);
  const w = warmth(item, rules);
  const t = textOf(item);
  const excluded = (rules.exclude.match || []).some((m) => rx(m).test(t));
  const labelOut = (rules.offers.excludeLabels || []).includes(item.label);

  const st = stock && stock[item.productCode];
  let size = { ok: true, checked: false, colours: null, units: null, low: false };
  if (st && !st.error) {
    size = { ok: st.stock > 0, checked: true, colours: st.colours, units: st.stock, low: st.stock > 0 && st.stock <= rules.notify.lowStockAt };
  }

  const fitsHk = !!need && need.levels.includes(w.level);
  const fitsUk = !rx(rules.ukWinter.never).test(t) && (rules.ukWinter.levels.includes(w.level) || rx(rules.ukWinter.alwaysInclude).test(t));
  const endsInDays = item.offerEnds ? daysBetween(today, item.offerEnds) : null;
  const endingSoon = offer === "limited" && endsInDays !== null && endsInDays <= rules.notify.endingSoonDays;

  if (!offer) why.push("not on offer");
  if (offer && d.pct < rules.offers.minDiscountPct) why.push("discount below " + rules.offers.minDiscountPct + "%");
  if (labelOut) why.push("label " + item.label + " excluded");
  if (excluded) why.push("excluded by rule");
  if (!size.ok) why.push("sold out in her size");
  if (!(rules.notify.includeHk && fitsHk) && !(rules.notify.includeUk && fitsUk)) why.push("suits neither Hong Kong now nor a UK winter");
  if (endsInDays !== null && endsInDays < 0) why.push("offer ended");

  const flags = [];
  if (rules.offers.flagLabels[item.label]) flags.push(rules.offers.flagLabels[item.label]);
  if (size.low) flags.push("only " + size.units + " left in " + rules.profile.size);
  if (endingSoon && endsInDays >= 0) flags.push(endsInDays <= 0 ? "ends today" : endsInDays === 1 ? "ends tomorrow" : "ends in " + endsInDays + " days");

  return {
    productCode: item.productCode, code: item.code, name: item.name, price: item.price, was: item.was,
    offer, discountPct: d.pct, saving: d.saving, offerEnds: item.offerEnds, endsInDays, endingSoon,
    warmth: w, fitsHk, fitsUk, size, flags, match: why.length === 0, why,
  };
}

function rank(a, b) {
  if (a.endingSoon !== b.endingSoon) return a.endingSoon ? -1 : 1;
  if (b.discountPct !== a.discountPct) return b.discountPct - a.discountPct;
  if (a.price !== b.price) return a.price - b.price;
  return a.productCode < b.productCode ? -1 : 1;
}

// What changed since the item was last notified
function change(a, seen) {
  const s = seen[a.productCode];
  if (!s || s.price == null) return "new";
  if (a.price < s.price) return "cheaper";
  return null;
}

// Uniqlo lists each colourway of a style as its own product. Same style, price and offer → one line.
function group(list) {
  const out = [];
  const byKey = new Map();
  for (const m of list) {
    const key = [title(m.name), m.price, m.was, m.offer, m.offerEnds].join("|");
    const g = byKey.get(key);
    if (!g) { const n = { ...m, productCodes: [m.productCode], size: { ...m.size, colours: m.size.colours ? [...m.size.colours] : null } }; byKey.set(key, n); out.push(n); continue; }
    g.productCodes.push(m.productCode);
    if (m.size.colours) g.size.colours = (g.size.colours || []).concat(m.size.colours);
    if (m.size.units != null) g.size.units = (g.size.units || 0) + m.size.units;
    if (m.change === "cheaper") g.change = "cheaper";
  }
  for (const g of out) if (g.productCodes.length > 1) {
    g.flags = g.flags.filter((f) => !/^only \d+ left/.test(f));
    g.size.low = false;
  }
  return out;
}

// Before the stock check: new or cheaper matches by listing data only, best first → product codes to check
function candidates(fetched, rules, today, seen, limit) {
  const need = hkNeed(fetched.weather, rules, today);
  return fetched.items.map((i) => assess(i, { rules, need, stock: null, today })).filter((a) => a.match && change(a, seen || {})).sort(rank).slice(0, limit || 40).map((a) => a.productCode);
}

function digest(fetched, rules, opts) {
  const { today, stock = null, seen = {} } = opts;
  const need = hkNeed(fetched.weather, rules, today);
  const all = fetched.items.map((i) => assess(i, { rules, need, stock, today }));
  const matches = all.filter((a) => a.match).sort(rank);
  for (const m of matches) m.change = change(m, seen);
  const fresh = group(matches.filter((m) => m.change));
  const send = fresh.slice(0, rules.notify.max);

  // What to record once the message is sent (see cli.js "mark"): every new or cheaper match, including
  // the ones past the cap, so tomorrow's message holds only what is really new. "more" are listed on request.
  const marks = {};
  for (const g of fresh) for (const c of g.productCodes) marks[c] = { price: g.price, name: g.name, at: today };

  return {
    today, need,
    counts: { listed: fetched.items.length, matches: matches.length, fresh: fresh.length, sent: send.length, sentItems: Object.keys(marks).length, hk: matches.filter((m) => m.fitsHk).length, uk: matches.filter((m) => m.fitsUk).length },
    send, more: fresh.length - send.length, matches, errors: fetched.errors || [], marks,
  };
}

// Record what was sent; forget items not told about for 60 days (so a returning offer is news again)
function mergeSeen(seen, marks, today, keepDays) {
  const out = { ...seen, ...marks };
  const cutoff = new Date(Date.parse(today + "T00:00:00Z") - (keepDays || 60) * DAY).toISOString().slice(0, 10);
  for (const [k, v] of Object.entries(out)) if (!v.at || v.at < cutoff) delete out[k];
  return out;
}

const COLOURS = { 黑色: "black", 白色: "white", 米白色: "off white", 灰色: "grey", 淺灰色: "light grey", 深灰色: "dark grey", 藍色: "blue", 淺藍色: "light blue", 靛藍色: "navy", 紅色: "red", 酒紅色: "wine", 粉紅色: "pink", 啡色: "brown", 深啡色: "dark brown", 淺啡色: "light brown", 淺膚色: "natural", 米色: "beige", 綠色: "green", 深綠色: "dark green", 淺綠色: "light green", 深紫色: "dark purple", 奶油色: "cream", 深藍色: "dark blue", 卡其色: "khaki", 銀色: "silver", 金色: "gold", 酒紅: "wine", 橄欖色: "olive", 黃色: "yellow", 橘色: "orange", 橙色: "orange", 紫色: "purple" };
function colourName(s) {
  const zh = String(s).split("/").pop().trim().replace(/^\d+\s*/, "");
  return COLOURS[zh] || zh || String(s);
}
function hkd(n) { return "HK$" + (Number.isInteger(n) ? n : n.toFixed(2)); }
function shortDate(d) { const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; return +d.slice(8) + " " + m[+d.slice(5, 7) - 1]; }
function title(s) { return s.toLowerCase().replace(/\s+\d{6}.*$/, "").replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase()).replace(/\b(heattech|airism|pufftech|ezy|uv|ut|smart|3d|supima)\b/gi, (w) => w.toUpperCase()); }

function line(m, rules) {
  const bits = [hkd(m.price) + (m.discountPct ? " (was " + hkd(m.was) + ", −" + m.discountPct + "%)" : "")];
  bits.push(m.offer === "limited" ? "limited offer" + (m.offerEnds ? " to " + shortDate(m.offerEnds) : "") : "sale");
  if (m.change === "cheaper") bits.push("price dropped");
  if (m.size.colours && m.size.colours.length) bits.push(rules.profile.size + ": " + [...new Set(m.size.colours.map(colourName))].join(", "));
  bits.push(...m.flags);
  const n = m.productCodes && m.productCodes.length > 1 ? " (" + m.productCodes.length + " colourways)" : "";
  return "• [" + title(m.name) + n + "](https://www.uniqlo.com.hk/zh_HK/product-detail.html?productCode=" + m.productCode + ") · " + bits.join(" · ");
}

function message(dg, rules) {
  const out = [];
  if (dg.need) out.push("Hong Kong: " + dg.need.minC + "–" + dg.need.maxC + "°C over the next " + dg.need.days + " days (" + dg.need.say + ").");
  else out.push("Hong Kong weather unavailable, so only UK-winter picks are judged.");
  if (!dg.send.length) { out.push("Nothing new in " + rules.profile.size + " since last time (" + dg.counts.matches + " matching offers still on)."); return out.join("\n"); }
  const both = dg.send.filter((m) => m.fitsHk && m.fitsUk);
  const hk = dg.send.filter((m) => m.fitsHk && !m.fitsUk);
  const uk = dg.send.filter((m) => !m.fitsHk && m.fitsUk);
  if (both.length) out.push("", "**Wear now and take to the UK**", ...both.map((m) => line(m, rules)));
  if (hk.length) out.push("", "**For Hong Kong now**", ...hk.map((m) => line(m, rules)));
  if (uk.length) out.push("", "**For the UK winter**", ...uk.map((m) => line(m, rules)));
  if (dg.more > 0) out.push("", "+" + dg.more + " more new matches in " + rules.profile.size + " (ask \"more Uniqlo\" to see them).");
  return out.join("\n");
}

module.exports = { unpack, group, mergeSeen, warmth, hkNeed, offerOf, discount, assess, rank, change, candidates, digest, message, colourName, title };
