/*
 * Finance engine: where the money went, budgets, and anything unusual. Pure functions, no I/O,
 * shared by the page (window.FinanceEngine) and the command line (require).
 *
 * An entry (me/profile/tx/<id> in the Finance page's database):
 *   { id, date "YYYY-MM-DD", amount (in `currency`), currency "HKD"|"GBP"|…, hkd (HK$ value),
 *     kind "spend"|"refund"|"topup"|"transfer", category, merchant, note,
 *     method "card"|"cash"|"octopus"|"fps"|"payme"|"alipayhk"|"wechatpay"|"bank", card, wallet,
 *     source "page"|"chat"|"receipt"|"statement"|"cash-rebate"|"repeat", srcId }
 *
 * Money rules
 *   - Spending = spends minus refunds. Top-ups (card → Octopus/PayMe…) and transfers (ATM cash) are
 *     moves between your own pots, so they are left out; the spending paid from the pot counts instead.
 *   - Both currencies: HK$ is the stored `hkd`. £ is the entry's own amount when it was paid in GBP,
 *     otherwise hkd ÷ settings.fx.GBP (HK$ per £1).
 *   - Repeating payments (settings.repeats) are added on their day each month, unless a logged entry
 *     already covers them (same month, amount within 5%, and the same name or category).
 */
(function (root) {
  const r2 = (x) => Math.round(x * 100) / 100;
  const monthOf = (d) => String(d).slice(0, 7);
  const dayNum = (d) => Number(String(d).slice(8, 10));
  const daysIn = (month) => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  const prevMonth = (month) => { const [y, m] = month.split("-").map(Number); return m === 1 ? (y - 1) + "-12" : y + "-" + String(m - 1).padStart(2, "0"); };
  const ms = (d) => Date.parse(d + "T00:00:00Z");
  const addDays = (d, n) => new Date(ms(d) + n * 86400000).toISOString().slice(0, 10);
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9一-鿿]+/g, "");
  const nice = (d) => { const [, m, dd] = String(d).split("-").map(Number); return dd + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]; };
  const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };

  /** HK$ and £ of one entry, signed: spend +, refund −, top-up/transfer 0. */
  function value(tx, settings) {
    const sign = tx.kind === "refund" ? -1 : tx.kind === "topup" || tx.kind === "transfer" ? 0 : 1;
    const hkd = Math.abs(Number(tx.hkd != null ? tx.hkd : tx.amount) || 0);
    const rate = ((settings || {}).fx || {}).GBP;
    const gbp = tx.currency === "GBP" ? Math.abs(Number(tx.amount) || 0) : rate ? hkd / rate : null;
    return { hkd: sign * hkd, gbp: gbp == null ? null : sign * gbp };
  }

  /** Repeating payments due in `month` up to `today`, as entries, skipping any a logged entry covers. */
  function repeatsFor(repeats, txs, month, today, settings) {
    const out = [];
    const lastDay = monthOf(today) === month ? dayNum(today) : month < monthOf(today) ? 31 : 0;
    for (const r of repeats || []) {
      if (!r || !r.id || !(r.amount > 0)) continue;
      if (r.from && month < r.from) continue;
      if (r.until && month > r.until) continue;
      const day = Math.min(Number(r.day) || 1, daysIn(month));
      if (day > lastDay) continue;
      const hkd = r.currency === "GBP" ? r2(r.amount * (((settings || {}).fx || {}).GBP || 0)) : r.hkd || r.amount;
      const covered = txs.some((t) => t.kind !== "topup" && t.kind !== "transfer" && monthOf(t.date) === month &&
        Math.abs((t.hkd != null ? t.hkd : t.amount) - hkd) <= hkd * 0.05 &&
        (norm(t.merchant || t.note).includes(norm(r.name)) || norm(r.name).includes(norm(t.merchant)) && norm(t.merchant) || t.category === r.category));
      if (covered) continue;
      out.push({ id: "repeat-" + r.id + "-" + month, date: month + "-" + String(day).padStart(2, "0"), amount: r.amount, currency: r.currency || "HKD", hkd,
        kind: "spend", category: r.category || "home", merchant: r.name, method: r.method || "bank", card: r.card, source: "repeat" });
    }
    return out;
  }

  /** Every entry that counts, with repeating payments filled in for each month the entries touch, up to today. */
  function withRepeats(txs, settings, today) {
    const months = new Set(txs.map((t) => monthOf(t.date)));
    months.add(monthOf(today));
    const extra = [];
    for (const m of months) if (m <= monthOf(today)) extra.push(...repeatsFor((settings || {}).repeats, txs, m, today, settings));
    return txs.concat(extra);
  }

  function sum(list, settings) {
    let hkd = 0, gbp = 0, gbpOk = true;
    for (const t of list) { const v = value(t, settings); hkd += v.hkd; if (v.gbp == null) gbpOk = false; else gbp += v.gbp; }
    return { hkd: r2(hkd), gbp: gbpOk ? r2(gbp) : null, count: list.filter((t) => t.kind === "spend" || t.kind === "refund" || !t.kind).length };
  }

  /** Totals for a month: overall, by category and by how it was paid, each with last month beside it. */
  function monthTotals(txsIn, month, settings, today) {
    const upTo = today || month + "-" + daysIn(month);
    const txs = withRepeats(txsIn.filter((t) => t.date <= upTo), settings, upTo); // nothing dated after today counts yet
    const counted = (t) => t.kind !== "topup" && t.kind !== "transfer";
    const cur = txs.filter((t) => monthOf(t.date) === month && counted(t));
    const prev = txs.filter((t) => monthOf(t.date) === prevMonth(month) && counted(t));
    const group = (list, key) => { const g = {}; for (const t of list) (g[key(t)] = g[key(t)] || []).push(t); return g; };
    const catKey = (t) => t.category || "other";
    const methKey = (t) => t.method || "card";
    const cg = group(cur, catKey), pg = group(prev, catKey);
    const byCategory = Object.keys(Object.assign({}, cg, pg)).map((c) => {
      const a = sum(cg[c] || [], settings), b = sum(pg[c] || [], settings);
      return { category: c, hkd: a.hkd, gbp: a.gbp, count: a.count, prevHkd: b.hkd, change: r2(a.hkd - b.hkd) };
    }).filter((x) => x.hkd !== 0 || x.prevHkd !== 0).sort((x, y) => y.hkd - x.hkd);
    const mg = group(cur, methKey);
    const byMethod = Object.keys(mg).map((m) => Object.assign({ method: m }, sum(mg[m], settings))).sort((x, y) => y.hkd - x.hkd);
    const total = sum(cur, settings), last = sum(prev, settings);
    return { month, hkd: total.hkd, gbp: total.gbp, count: total.count, prev: { month: prevMonth(month), hkd: last.hkd, gbp: last.gbp }, byCategory, byMethod, entries: cur.sort((a, b) => (a.date < b.date ? 1 : -1)) };
  }

  /** Shops that charged about a month apart (25–35 days) at least twice in the last 100 days: treated as fixed monthly charges. */
  function monthlyShops(txs, today) {
    const by = {};
    for (const t of txs) if ((t.kind || "spend") === "spend" && norm(t.merchant) && t.date <= today && t.date >= addDays(today, -100)) (by[norm(t.merchant)] = by[norm(t.merchant)] || []).push(t.date);
    const out = new Set();
    for (const [k, ds] of Object.entries(by)) {
      const s = [...new Set(ds)].sort();
      if (s.length > 4) continue; // weekly or daily habits are not monthly charges
      for (let i = 1; i < s.length; i++) { const g = (ms(s[i]) - ms(s[i - 1])) / 86400000; if (g >= 25 && g <= 35) { out.add(k); break; } }
    }
    return out;
  }

  /**
   * Budget status for today's month. budgets = { total?: HK$, <category>: HK$ } a month.
   * level: "over" (spent > budget), "near" (≥ 80%), "pace" (on track to pass it: from day 7, the month-end
   * projection is over 105%), else "ok". The projection counts fixed monthly charges once and extrapolates the rest.
   */
  function budgetStatus(txs, budgets, today, settings) {
    const month = monthOf(today);
    const mt = monthTotals(txs, month, settings, today);
    const day = dayNum(today), dim = daysIn(month);
    const rate = ((settings || {}).fx || {}).GBP;
    // Month-end projection: fixed monthly charges (repeating payments, and shops that charge about once a month)
    // count once at their full amount, due or not; only the rest is extrapolated at today's daily rate.
    const fixedShops = monthlyShops(txs, today);
    const allRepeats = repeatsFor((settings || {}).repeats, txs, month, month + "-" + dim, settings);
    const isFixed = (t) => t.source === "repeat" || fixedShops.has(norm(t.merchant));
    const lastMonth = txs.filter((t) => monthOf(t.date) === prevMonth(month) && (t.kind || "spend") === "spend" && fixedShops.has(norm(t.merchant)));
    const expectedFixed = allRepeats.filter((r) => !mt.entries.some((e) => e.id === r.id))
      .concat(lastMonth.filter((t) => !mt.entries.some((e) => norm(e.merchant) === norm(t.merchant))));
    const out = [];
    for (const [key, budget] of Object.entries(budgets || {})) {
      if (!(budget > 0)) continue;
      const inCat = (t) => key === "total" || (t.category || "other") === key;
      const spent = key === "total" ? mt.hkd : ((mt.byCategory.find((c) => c.category === key) || {}).hkd || 0);
      const pct = r2((spent / budget) * 100);
      const fixed = mt.entries.filter((t) => inCat(t) && isFixed(t)).reduce((a, t) => a + value(t, settings).hkd, 0)
        + expectedFixed.filter(inCat).reduce((a, t) => a + value(t, settings).hkd, 0);
      const variable = mt.entries.filter((t) => inCat(t) && !isFixed(t)).reduce((a, t) => a + value(t, settings).hkd, 0);
      const projected = r2(fixed + (variable / day) * dim);
      const level = spent > budget ? "over" : spent >= budget * 0.8 ? "near" : day >= 7 && projected > budget * 1.05 ? "pace" : "ok";
      const left = r2(budget - spent);
      out.push({ category: key, budget, spent: r2(spent), left, pct, pace: r2((budget * day) / dim), projected, level,
        leftGbp: rate ? r2(left / rate) : null, perDayLeft: day < dim && left > 0 ? r2(left / (dim - day)) : 0 });
    }
    const order = { over: 0, near: 1, pace: 2, ok: 3 };
    return out.sort((a, b) => order[a.level] - order[b.level] || b.pct - a.pct);
  }

  /** Alerts for budgets that need a look, as short sentences. */
  function budgetAlerts(status, names) {
    const nm = (c) => (c === "total" ? "Total spending" : (names && names[c]) || c);
    const f = (x) => "HK$" + Math.round(x).toLocaleString("en-GB");
    return status.filter((s) => s.level !== "ok").map((s) => ({
      category: s.category, level: s.level,
      text: s.level === "over" ? nm(s.category) + " is " + f(-s.left) + " over its " + f(s.budget) + " budget."
        : s.level === "near" ? nm(s.category) + " has used " + Math.round(s.pct) + "% of its " + f(s.budget) + " budget; " + f(s.left) + " left."
        : nm(s.category) + " is on course for " + f(s.projected) + " this month against a " + f(s.budget) + " budget.",
    }));
  }

  /**
   * Things worth a look (each { type, who, text, ids }):
   *   duplicate     same amount and shop on the same day, logged from two sources (e.g. by hand and imported) or HK$200+
   *   repeating     a charge from the same shop about once a month, 3+ times: a subscription you may not have listed
   *   price_change  a repeating charge whose latest amount moved by more than 2%
   *   large         a spend in the last 30 days at least 3× the usual for its category and 1.5× its previous largest (HK$500+)
   *   pot_gap       a month's top-ups to Octopus/PayMe/… or cash taken out are well above the spending logged from it,
   *                 so part of that money isn't in your totals
   */
  function unusual(txs, today, settings) {
    const out = [];
    const f = (x) => { const a = Math.round(x * 100) / 100, w = Number.isInteger(a); return "HK$" + a.toLocaleString("en-GB", { minimumFractionDigits: w ? 0 : 2, maximumFractionDigits: w ? 0 : 2 }); };
    const spends = txs.filter((t) => (t.kind || "spend") === "spend" && t.date <= today);
    const hk = (t) => Number(t.hkd != null ? t.hkd : t.amount) || 0;

    // Duplicates in the last 60 days
    const recent = spends.filter((t) => t.date >= addDays(today, -60)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const seen = new Set();
    for (let i = 0; i < recent.length; i++) for (let j = i + 1; j < recent.length; j++) {
      const a = recent[i], b = recent[j];
      if (b.date !== a.date) break;
      if (Math.abs(hk(a) - hk(b)) > 0.01 || !norm(a.merchant) || norm(a.merchant) !== norm(b.merchant)) continue;
      // Two MTR rides or two coffees on one day are normal: only flag a pair from different sources, or HK$200+.
      if ((a.source || "page") === (b.source || "page") && hk(a) < 200) continue;
      const key = [a.id, b.id].sort().join("|");
      if (seen.has(key)) continue; seen.add(key);
      out.push({ type: "duplicate", who: "you", ids: [a.id, b.id], text: a.merchant + " " + f(hk(a)) + " appears twice on " + nice(a.date) + ". Delete one if it's the same purchase." });
    }

    // Repeating charges and price changes (by shop)
    const listed = ((settings || {}).repeats || []).map((r) => norm(r.name));
    const byShop = {};
    for (const t of spends) if (norm(t.merchant)) (byShop[norm(t.merchant)] = byShop[norm(t.merchant)] || []).push(t);
    for (const list of Object.values(byShop)) {
      const s = [...list].sort((a, b) => (a.date < b.date ? -1 : 1));
      // the longest run of charges about a month apart (25–35 days)
      let run = [s[0]], best = [s[0]];
      for (let i = 1; i < s.length; i++) {
        const gap = (ms(s[i].date) - ms(run[run.length - 1].date)) / 86400000;
        if (gap >= 25 && gap <= 35) run.push(s[i]); else if (gap >= 25) run = [s[i]];
        if (run.length > best.length) best = [...run];
      }
      if (best.length < 3) continue;
      // Only a shop that charges about monthly and not in between (a café you visit weekly isn't a subscription),
      // with steady amounts (each within 15% of the usual).
      const since = s.filter((t) => t.date >= best[0].date).length;
      const amts = best.map(hk), med = median(amts.slice(0, -1));
      if (since > best.length + 1 || amts.some((a) => Math.abs(a - med) > med * 0.15)) continue;
      const last = best[best.length - 1], prev = best[best.length - 2];
      const active = (ms(today) - ms(last.date)) / 86400000 <= 40;
      const name = last.merchant;
      if (!active) continue;
      if (!listed.some((n) => n && (n.includes(norm(name)) || norm(name).includes(n))))
        out.push({ type: "repeating", who: "tip", ids: best.map((t) => t.id), text: name + " charges about " + f(med) + " a month (" + best.length + " times since " + nice(best[0].date) + "). Add it to Repeating payments if it's a subscription." });
      if (Math.abs(hk(last) - hk(prev)) > hk(prev) * 0.02)
        out.push({ type: "price_change", who: "you", ids: [prev.id, last.id], text: name + " went from " + f(hk(prev)) + " to " + f(hk(last)) + " on " + nice(last.date) + "." });
    }

    // Large for its category (last 30 days vs the 90 days before each spend)
    for (const t of spends.filter((x) => x.date >= addDays(today, -30))) {
      if (hk(t) < 500) continue;
      const before = spends.filter((x) => x.id !== t.id && (x.category || "other") === (t.category || "other") && x.date < t.date && x.date >= addDays(t.date, -90)).map(hk);
      if (before.length < 5) continue;
      const usual = median(before), top = Math.max(...before);
      if (hk(t) >= usual * 3 && hk(t) >= top * 1.5) out.push({ type: "large", who: "tip", ids: [t.id], text: (t.merchant || t.note || "A " + (t.category || "other") + " spend") + " " + f(hk(t)) + " on " + nice(t.date) + " is your largest " + (t.category || "other") + " spend in 90 days (usual " + f(usual) + ", previous largest " + f(top) + ")." });
    }

    // Money moved into a pot (Octopus, PayMe, cash…) but little logged as spent from it, this month
    const month = monthOf(today);
    const NAMES = { octopus: "Octopus", payme: "PayMe", alipayhk: "AlipayHK", wechatpay: "WeChat Pay", cash: "cash" };
    for (const w of Object.keys(NAMES)) {
      const inn = txs.filter((t) => monthOf(t.date) === month && (t.kind === "topup" || t.kind === "transfer") && (t.wallet || (t.kind === "transfer" ? "cash" : "")) === w).reduce((a, t) => a + hk(t), 0);
      if (inn <= 0) continue;
      const outSp = txs.filter((t) => monthOf(t.date) === month && (t.kind || "spend") === "spend" && t.method === w).reduce((a, t) => a + hk(t), 0);
      if (outSp < inn * 0.5) out.push({ type: "pot_gap", who: "you", ids: [], text: (w === "cash" ? "You took out " + f(inn) + " in cash" : f(inn) + " went into " + NAMES[w]) + " this month, but only " + f(outSp) + " of " + NAMES[w] + " spending is logged. The rest isn't in your totals." });
    }
    return out;
  }

  /** The weekly summary: last full week (Mon–Sun before `today`, or this week so far with thisWeek), month so far, budgets and alerts. */
  function weekly(txsIn, today, settings, names, opts) {
    const dow = (new Date(ms(today)).getUTCDay() + 6) % 7; // Mon = 0
    const from = (opts || {}).thisWeek ? addDays(today, -dow) : addDays(today, -dow - 7);
    const to = (opts || {}).thisWeek ? today : addDays(from, 6);
    const txs = withRepeats(txsIn, settings, today);
    const counted = (t) => t.kind !== "topup" && t.kind !== "transfer";
    const wk = txs.filter((t) => t.date >= from && t.date <= to && counted(t));
    const pw = txs.filter((t) => t.date >= addDays(from, -7) && t.date <= addDays(to, -7) && counted(t));
    const cats = {};
    for (const t of wk) cats[t.category || "other"] = r2((cats[t.category || "other"] || 0) + value(t, settings).hkd);
    const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([category, hkd]) => ({ category, hkd }));
    const budgets = budgetStatus(txsIn, (settings || {}).budgets, today, settings);
    return {
      from, to,
      week: Object.assign(sum(wk, settings), { top }),
      prevWeek: sum(pw, settings),
      month: (({ month, hkd, gbp, count, prev }) => ({ month, hkd, gbp, count, prev }))(monthTotals(txsIn, monthOf(today), settings, today)),
      budgets,
      alerts: budgetAlerts(budgets, names),
      unusual: unusual(txsIn, today, settings),
    };
  }

  /** A Cash rebate purchase (me/profile/tx in the Cash Rebate page) as a Finance entry. Same id each time, so copying again never doubles it. */
  function fromCashRebate(t, cats) {
    const map = (cats && cats.fromCashRebate) || {};
    let category = map[t.category] || "other";
    if (/uber|taxi|的士|mtr|citybus|kmb/i.test(t.merchant || "")) category = "transport";
    if (/netflix|spotify|disney|icloud|youtube/i.test(t.merchant || "")) category = "subscriptions";
    const e = { id: "cr-" + t.id, srcId: t.id, source: "cash-rebate", date: String(t.date).slice(0, 10), hkd: r2(Number(t.amount) || 0), merchant: t.merchant || "", category, method: "card", card: t.card };
    if (t.currency === "fx" && t.fxCurrency && t.fxAmount) { e.currency = t.fxCurrency; e.amount = Number(t.fxAmount); } else { e.currency = "HKD"; e.amount = e.hkd; }
    if (e.hkd < 0) { e.kind = "refund"; e.hkd = -e.hkd; e.amount = Math.abs(e.amount); }
    else if (t.payment === "octopus") { e.kind = "topup"; e.wallet = "octopus"; e.category = undefined; }
    else if (t.payment === "ewallet_topup") { e.kind = "topup"; e.wallet = /alipay/i.test(t.merchant || "") ? "alipayhk" : /wechat/i.test(t.merchant || "") ? "wechatpay" : "payme"; e.category = undefined; }
    else e.kind = "spend";
    if (e.category === undefined) delete e.category;
    return e;
  }

  /**
   * Lines read from a card statement against what's logged: each line is "matched" to a logged entry on the same
   * card (or with no card given) for the same HK$ amount (±HK$1 or 1%) within 3 days, each entry used once; the rest are "new".
   */
  function matchStatement(lines, txs, card) {
    const pool = txs.filter((t) => t.kind !== "transfer" && (t.method === "card" || !t.method) && (!card || !t.card || t.card === card));
    const used = new Set();
    return lines.map((l) => {
      const amt = Math.abs(Number(l.hkd != null ? l.hkd : l.amount) || 0);
      const m = pool.find((t) => !used.has(t.id) && Math.abs((t.hkd != null ? t.hkd : t.amount) - amt) <= Math.max(1, amt * 0.01) && Math.abs(ms(t.date) - ms(l.date)) <= 3 * 86400000);
      if (m) used.add(m.id);
      return { line: l, status: m ? "matched" : "new", match: m ? m.id : null };
    });
  }

  const api = { value, repeatsFor, withRepeats, monthTotals, budgetStatus, budgetAlerts, unusual, weekly, fromCashRebate, matchStatement, util: { monthOf, prevMonth, daysIn, addDays } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FinanceEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
