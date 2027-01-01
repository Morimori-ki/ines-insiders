/* Leftover money: the rules. No page code here, so the evals can run it in Node.
   Claude lists each note and coin it sees; this file checks that list and does all the maths. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.Count = make();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // code: [name, symbol, notes, coins, sign for the small unit]. Values are in the main unit (50p = 0.5).
  // Includes older values people still find in drawers, not only what banks issue today.
  const MONEY = {
    HKD: ["Hong Kong dollar", "HK$", [10, 20, 50, 100, 500, 1000], [0.1, 0.2, 0.5, 1, 2, 5, 10], "¢"],
    GBP: ["British pound", "£", [1, 5, 10, 20, 50, 100], [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5], "p"],
    JPY: ["Japanese yen", "¥", [1000, 2000, 5000, 10000], [1, 5, 10, 50, 100, 500]],
    EUR: ["Euro", "€", [5, 10, 20, 50, 100, 200, 500], [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2], "c"],
    USD: ["US dollar", "US$", [1, 2, 5, 10, 20, 50, 100], [0.01, 0.05, 0.1, 0.25, 0.5, 1], "¢"],
    CNY: ["Chinese yuan", "CN¥", [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100], [0.01, 0.02, 0.05, 0.1, 0.5, 1]],
    TWD: ["New Taiwan dollar", "NT$", [100, 200, 500, 1000, 2000], [0.5, 1, 5, 10, 20, 50]],
    KRW: ["South Korean won", "₩", [1000, 5000, 10000, 50000], [1, 5, 10, 50, 100, 500]],
    THB: ["Thai baht", "฿", [10, 20, 50, 100, 500, 1000], [0.25, 0.5, 1, 2, 5, 10]],
    SGD: ["Singapore dollar", "S$", [2, 5, 10, 20, 50, 100, 1000, 10000], [0.01, 0.05, 0.1, 0.2, 0.5, 1], "¢"],
    MYR: ["Malaysian ringgit", "RM", [1, 2, 5, 10, 20, 50, 100], [0.01, 0.05, 0.1, 0.2, 0.5], " sen"],
    MOP: ["Macau pataca", "MOP$", [10, 20, 50, 100, 500, 1000], [0.1, 0.2, 0.5, 1, 2, 5, 10]],
    VND: ["Vietnamese dong", "₫", [200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000], [200, 500, 1000, 2000, 5000]],
    IDR: ["Indonesian rupiah", "Rp", [1000, 2000, 5000, 10000, 20000, 50000, 75000, 100000], [25, 50, 100, 200, 500, 1000]],
    PHP: ["Philippine peso", "₱", [20, 50, 100, 200, 500, 1000], [0.01, 0.05, 0.1, 0.25, 1, 5, 10, 20]],
    INR: ["Indian rupee", "₹", [1, 2, 5, 10, 20, 50, 100, 200, 500, 2000], [0.5, 1, 2, 5, 10, 20]],
    AUD: ["Australian dollar", "A$", [5, 10, 20, 50, 100], [0.05, 0.1, 0.2, 0.5, 1, 2], "c"],
    NZD: ["New Zealand dollar", "NZ$", [5, 10, 20, 50, 100], [0.05, 0.1, 0.2, 0.5, 1, 2], "c"],
    CAD: ["Canadian dollar", "CA$", [5, 10, 20, 50, 100], [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2], "¢"],
    CHF: ["Swiss franc", "CHF ", [10, 20, 50, 100, 200, 1000], [0.05, 0.1, 0.2, 0.5, 1, 2, 5]],
    SEK: ["Swedish krona", "SEK ", [20, 50, 100, 200, 500, 1000], [1, 2, 5, 10]],
    NOK: ["Norwegian krone", "NOK ", [50, 100, 200, 500, 1000], [1, 5, 10, 20]],
    DKK: ["Danish krone", "DKK ", [50, 100, 200, 500, 1000], [0.5, 1, 2, 5, 10, 20]],
    CZK: ["Czech koruna", "Kč ", [100, 200, 500, 1000, 2000, 5000], [1, 2, 5, 10, 20, 50]],
    HUF: ["Hungarian forint", "Ft ", [500, 1000, 2000, 5000, 10000, 20000], [5, 10, 20, 50, 100, 200]],
    PLN: ["Polish zloty", "zł ", [10, 20, 50, 100, 200, 500], [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5]],
    TRY: ["Turkish lira", "₺", [5, 10, 20, 50, 100, 200], [0.01, 0.05, 0.1, 0.25, 0.5, 1, 5]],
    AED: ["UAE dirham", "AED ", [5, 10, 20, 50, 100, 200, 500, 1000], [0.25, 0.5, 1]],
  };
  const NO_CENTS = new Set(["JPY", "KRW", "VND", "IDR", "HUF", "TWD", "CLP", "ISK"]);

  const ZONES = { Hong_Kong: "HKD", London: "GBP", Tokyo: "JPY", Shanghai: "CNY", Taipei: "TWD", Seoul: "KRW", Bangkok: "THB",
    Singapore: "SGD", Kuala_Lumpur: "MYR", Macau: "MOP", Ho_Chi_Minh: "VND", Saigon: "VND", Jakarta: "IDR", Manila: "PHP",
    Kolkata: "INR", Calcutta: "INR", Sydney: "AUD", Melbourne: "AUD", Brisbane: "AUD", Perth: "AUD", Auckland: "NZD",
    Toronto: "CAD", Vancouver: "CAD", New_York: "USD", Chicago: "USD", Denver: "USD", Los_Angeles: "USD", Zurich: "CHF",
    Paris: "EUR", Berlin: "EUR", Madrid: "EUR", Rome: "EUR", Amsterdam: "EUR", Dublin: "EUR", Lisbon: "EUR", Vienna: "EUR",
    Brussels: "EUR", Athens: "EUR", Helsinki: "EUR" };
  const homeFor = zone => ZONES[String(zone || "").split("/").pop()] || "HKD";

  const name = c => {
    if (MONEY[c]) return MONEY[c][0];
    try { return new Intl.DisplayNames("en", { type: "currency" }).of(c); } catch (e) { return c; }
  };
  const num = (v, d) => v.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  // A total: "£3.20", "¥1,320"
  const amount = (c, v) => {
    const d = NO_CENTS.has(c) && Number.isInteger(round(v)) ? 0 : 2;
    return (MONEY[c] ? MONEY[c][1] : c + " ") + num(round(v), d);
  };
  // One piece: "50p", "¥100", "HK$20"
  const face = (c, v) => {
    const m = MONEY[c];
    if (m && m[4] && v < 1) return round(v * 100) + m[4];
    return (m ? m[1] : c + " ") + num(v, Number.isInteger(v) ? 0 : 2);
  };
  const round = v => Math.round((v + Number.EPSILON) * 1e6) / 1e6;
  const has = (list, v) => list.some(x => Math.abs(x - v) < 1e-9);
  const clamp01 = v => (typeof v === "number" && isFinite(v) ? Math.min(1, Math.max(0, v)) : null);

  const PROMPT = (crops) => `You are counting leftover cash from a photo. ${crops
    ? `Image 1 is the whole photo. Images 2 to 5 are closer views of the same photo: top left, top right, bottom left, bottom right. They overlap each other. Use them only to read details. Count and give positions from image 1 only, so that nothing is counted twice.`
    : "There is one image."}

List every banknote and coin one by one. Two identical coins are two entries. Work across the photo from top left to bottom right, so that none is skipped or repeated.

How to read each piece:
- Decide the country first, from words, script, emblem or portrait, then the value from the printed number, size, colour, shape and edge.
- A coin showing only its portrait or emblem side still counts if you can tell its value. If you are choosing between values, give the likeliest and set "sure" to false.
- Different countries share signs: ¥ is Japan or China, $ is many countries. Never decide from the sign alone.
- Notes that are fanned or partly covered count once each if you can see enough to know the value.
- Count only pieces that you can see. Never guess how many are hidden under a pile or in a stack: say so in "hidden" instead.
- Medals, game or car wash tokens, chocolate coins, plain discs and pictures of money on a screen or page are not money: put them in "other".

Reply with only this JSON:
{"pieces":[{"c":"GBP","k":"coin","v":0.5,"x":0.31,"y":0.52,"sure":true,"why":"","old":false}],"other":[{"what":"car wash token"}],"hidden":""}

c: ISO 4217 code. For money no longer used in any country, such as German marks, use its old code.
k: "note" or "coin".
v: value in the MAIN unit. 50p is 0.5, 2p is 0.02, 25 US cents is 0.25, 5 jiao is 0.5, 100 yen is 100.
x, y: centre of the piece in image 1, from 0 (left, top) to 1 (right, bottom).
sure: false if the country or the value could be something else.
why: only when sure is false, what it might be instead, in under 8 plain words. Otherwise "".
old: true only if this design has been withdrawn from use, such as paper £20 notes or round £1 coins.
hidden: one short sentence if some money is covered, cut off, stacked or too blurred to count. Otherwise "".
If there is no money, give an empty "pieces" list.`;

  // Turns Claude's reply into pieces the page can trust. Anything odd is kept but marked to check.
  function clean(reply) {
    const out = { pieces: [], other: [], hidden: "" };
    if (!reply || typeof reply !== "object") return out;
    for (const p of Array.isArray(reply.pieces) ? reply.pieces.slice(0, 400) : []) {
      if (!p || typeof p !== "object") continue;
      const c = String(p.c || "").trim().toUpperCase();
      let v = Number(p.v);
      if (!/^[A-Z]{3}$/.test(c) || !(v > 0) || !isFinite(v)) continue;
      const k = p.k === "note" ? "note" : "coin";
      let sure = p.sure !== false, why = sure ? "" : String(p.why || "").slice(0, 80);
      const m = MONEY[c];
      if (m) {
        const list = k === "note" ? m[2] : m[3];
        if (!has(list, v)) {
          // 50 for a 50p coin: the small unit was given instead of the main one
          if (k === "coin" && m[4] && has(list, round(v / 100))) v = round(v / 100);
          else why = why || "not a usual " + k + " value";
          sure = false;
        }
      } else if (sure) { sure = false; why = "check the value"; }
      out.pieces.push({ c, k, v: round(v), x: clamp01(p.x), y: clamp01(p.y), sure, why, old: p.old === true });
    }
    for (const o of Array.isArray(reply.other) ? reply.other.slice(0, 20) : []) {
      const what = String((o && o.what) || "").slice(0, 60);
      if (what) out.other.push(what);
    }
    out.hidden = typeof reply.hidden === "string" ? reply.hidden.slice(0, 160) : "";
    return out;
  }

  // rates.per = units of each currency for 1 US dollar
  const convert = (v, from, to, rates) => {
    if (from === to) return v;
    const a = rates.per[from], b = rates.per[to];
    return a > 0 && b > 0 ? (v / a) * b : null;
  };

  const keyOf = p => p.c + "|" + p.k + "|" + p.v;

  // rows: [{c,k,v,n,...}] -> totals by currency, notes, coins and overall, in the home currency
  function total(rows, home, rates) {
    const by = new Map(); let notes = 0, coins = 0; const noRate = [];
    for (const r of rows) {
      if (!by.has(r.c)) by.set(r.c, { c: r.c, own: 0, home: null, rows: [] });
      const g = by.get(r.c);
      g.own = round(g.own + r.v * r.n); g.rows.push(r);
      const h = convert(r.v * r.n, r.c, home, rates);
      if (h === null) { if (r.n && !noRate.includes(r.c)) noRate.push(r.c); }
      else if (r.k === "note") notes += h; else coins += h;
    }
    const groups = [...by.values()];
    for (const g of groups) {
      g.home = convert(g.own, g.c, home, rates);
      g.rows.sort((a, b) => (a.k === b.k ? b.v - a.v : a.k === "note" ? -1 : 1));
    }
    groups.sort((a, b) => (b.home ?? -1) - (a.home ?? -1));
    return { groups, notes, coins, all: notes + coins, noRate };
  }

  return { MONEY, PROMPT, clean, convert, total, name, amount, face, keyOf, homeFor, round };
});
