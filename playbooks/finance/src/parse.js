/*
 * Reads one typed spending line into a Finance entry, instantly and offline, e.g.
 *   "lunch 85 octopus"   "taxi 68 cash yesterday"   "£12.50 Pret card"   "FPS 15000 rent 1 Dec"
 *   "top up octopus 500 red"   "refund Uniqlo 199"   "ATM 2000"
 * Amount, currency and shop come from the Cash rebate reader (QuickParse); this adds the date,
 * how it was paid, the Finance category and the kind (spend, refund, top-up, transfer).
 * Returns only what it found in `found`; the page fills the rest with defaults.
 */
(function (root) {
  const Q = typeof module !== "undefined" && module.exports ? require("../../cash-rebate/src/parse.js") : root.QuickParse;
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (y, m, d) => y + "-" + pad(m) + "-" + pad(d);
  function addDays(day, n) { const [y, m, d] = day.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); }
  function valid(y, m, d) { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d; }

  // Finds a date and returns it with the text it came from, so the amount reader doesn't see "2026" or "3" as money.
  function dateIn(text, today) {
    const ty = Number(today.slice(0, 4));
    const back = (y, m, d) => { if (!valid(y, m, d)) return null; let s = iso(y, m, d); if (s > today) s = iso(y - 1, m, d); return valid(Number(s.slice(0, 4)), m, d) ? s : null; };
    let m = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if (m && valid(+m[1], +m[2], +m[3])) return { date: iso(+m[1], +m[2], +m[3]), cut: m[0] };
    m = text.match(/\b(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\b/i);
    if (m) { const d = back(ty, MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]); if (d) return { date: d, cut: m[0] }; }
    m = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{1,2})(?:st|nd|rd|th)?\b/i);
    if (m) { const d = back(ty, MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]); if (d) return { date: d, cut: m[0] }; }
    m = text.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?=\s|$)/); // Hong Kong and UK order: day/month
    if (m) { const d = back(ty, +m[2], +m[1]); if (d) return { date: d, cut: m[0] }; }
    m = text.match(/(\d{1,2})月(\d{1,2})[日號号]/);
    if (m) { const d = back(ty, +m[1], +m[2]); if (d) return { date: d, cut: m[0] }; }
    if (/\b(day before yesterday)\b|前日|前天/i.test(text)) return { date: addDays(today, -2), cut: "" };
    if (/\byesterday\b|\byday\b|昨天|琴日|尋日|昨日/i.test(text)) return { date: addDays(today, -1), cut: "" };
    if (/\btoday\b|今日|今天/i.test(text)) return { date: today, cut: "" };
    return null;
  }

  const WALLETS = [[/octopus|八達通|\boct\b/i, "octopus"], [/\bpayme\b/i, "payme"], [/alipay|支付寶/i, "alipayhk"], [/wechat|微信/i, "wechatpay"]];

  function parse(text, cats, opts) {
    opts = opts || {};
    const today = opts.today || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    const fx = opts.fx || {};
    let t = String(text || "");
    const out = { found: [] };
    if (!t.trim()) return out;

    const dt = dateIn(t, today);
    if (dt) { out.date = dt.date; out.found.push("date"); if (dt.cut) t = t.replace(dt.cut, " "); }

    // How it was paid
    let card = null;
    for (const c of cats.cards || []) if (c.aliases.some((a) => new RegExp(a, "i").test(t))) { card = c.id; break; }
    let wallet = null;
    for (const [re, w] of WALLETS) if (re.test(t)) { wallet = w; break; }
    const isTopup = /top ?up|增值|充值|add ?value|入錢/i.test(t) && !!wallet;
    if (/\batm\b|withdraw|提款|攞錢/i.test(t)) { out.kind = "transfer"; out.wallet = "cash"; out.method = card ? "card" : "bank"; }
    else if (isTopup) { out.kind = "topup"; out.wallet = wallet; out.method = card || /card|碌卡|信用卡/i.test(t) ? "card" : /fps|轉數快/i.test(t) ? "fps" : "card"; }
    else {
      if (card) out.method = "card";
      else if (/\bcash\b|現金|cash ?only/i.test(t)) out.method = "cash";
      else if (wallet) out.method = wallet;
      else if (/\bfps\b|轉數快/i.test(t)) out.method = "fps";
      else if (/bank transfer|transfer|轉帳|過數/i.test(t)) out.method = "bank";
      else if (/\bcard\b|碌卡|信用卡|apple ?pay|google ?pay|credit/i.test(t)) out.method = "card";
      if (/refund|退款|退錢|reversal|returned/i.test(t)) out.kind = "refund";
    }
    if (card) out.card = card;
    if (out.method) out.found.push("method");
    if (!out.kind) out.kind = "spend";

    // Amount, currency and shop (Cash rebate reader)
    const q = Q.quickParse(t);
    if (q.merchant) { out.merchant = q.merchant; out.found.push("merchant"); }
    if (q.currency === "fx" && q.fxCurrency) {
      out.currency = q.fxCurrency;
      if (q.fxAmount != null) {
        out.amount = q.fxAmount;
        const rate = fx[q.fxCurrency] || Q.APPROX[q.fxCurrency];
        out.hkd = Math.round(q.fxAmount * rate * 100) / 100;
        out.approx = !fx[q.fxCurrency];
      }
      if (q.assumedCurrency) out.assumedCurrency = true;
    } else {
      out.currency = "HKD";
      if (q.amount != null) { out.amount = q.amount; out.hkd = q.amount; }
    }
    if (out.amount != null) out.found.push("amount");

    // Category: Finance words first, then the shop's category from the Cash rebate reader
    if (out.kind === "spend" || out.kind === "refund") {
      for (const [c, re] of cats.keywords) if (new RegExp(re, "i").test(t)) { out.category = c; break; }
      if (!out.category && q.category) out.category = (cats.fromCashRebate || {})[q.category] || "other";
      if (out.category) out.found.push("category");
    }

    // A short note: the words left once amount, currency, date and payment words are gone
    const note = t.replace(/(hk\$|us\$|£|€|¥|\$)?\s*\d[\d,]*(\.\d+)?\s*(k\b|萬)?/gi, " ")
      .replace(/\b(hkd|gbp|usd|jpy|eur|cny|rmb|cash|card|fps|octopus|payme|alipay|wechat ?pay|top ?up|refund|today|yesterday|on|at|for|with|by|paid|via)\b/gi, " ")
      .replace(/現金|八達通|轉數快|增值|退款|琴日|今日/g, " ")
      .replace(/\b(hsbc|red|citi|premier ?miles|visa signature|cuhk|hang seng)\b|恒生/gi, " ").replace(/\s+/g, " ").trim();
    if (note) out.note = note.slice(0, 80);
    return out;
  }

  const api = { parse, dateIn, addDays };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FinanceParse = api;
})(typeof window !== "undefined" ? window : globalThis);
