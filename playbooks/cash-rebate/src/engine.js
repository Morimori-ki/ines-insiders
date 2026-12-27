/*
 * Card rebate engine: ranks the cards in a wallet for one purchase.
 *
 * A purchase:  { date:"2026-12-09", amount:800, currency:"hkd"|"fx", region:"hk"|"overseas",
 *                channel:"instore"|"online", category:"dining"|"supermarket"|"tuition"|..., merchant:"Wellcome",
 *                payment:"card"|"applepay"|"ewallet"|"ewallet_topup"|"octopus"|"billpay" }
 * History:     earlier purchases with a `card` field, used to work out how much of each cap is left.
 * Settings:    { statementDay: { "citi-pm": 25 } }  (statement date; 0 or unset = calendar month)
 *
 * Every result explains itself: which rules applied, how much of each cap was used and what is unknown.
 * Works in the browser (window.CardEngine) and in Node (module.exports).
 */
(function (root) {
  const DAY = (s) => s.slice(0, 10);

  function isActive(rule, date) {
    const v = rule.valid || {};
    if (v.from && date < v.from) return false;
    if (v.to && date > v.to) return false;
    return true;
  }

  function inList(list, value) {
    return !list || list.includes(value);
  }

  // "cosme" must not match "Cosmed": a key matches only when it is not glued to other letters.
  function merchantHit(merchant, keys) {
    const m = (merchant || "").toLowerCase();
    if (!m) return false;
    return keys.some((k) => {
      const key = k.toLowerCase();
      if (key[0] === "=") return m.trim().replace(/^the /, "") === key.slice(1); // "=city university": the whole name, so not "City University of New York"
      if (/[^\x00-\x7f]/.test(key)) return m.includes(key); // Chinese names: plain contains
      const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp("(^|[^a-z])" + esc + "([^a-z]|$)").test(m);
    });
  }

  function matches(when, p, ctx) {
    if (!when) return true;
    if (when.any && !when.any.some((w) => matches(w, p, ctx))) return false;
    if (when.not && matches(when.not, p, ctx)) return false;
    if (when.notPayment && when.notPayment.includes(p.payment)) return false;
    if (!inList(when.region, p.region)) return false;
    if (!inList(when.currency, p.currency)) return false;
    if (!inList(when.channel, p.channel)) return false;
    if (!inList(when.category, p.category)) return false;
    if (when.noMerchant && p.merchant) return false;
    if (when.merchant && !merchantHit(p.merchant, when.merchant)) return false;
    if (when.notMerchant && merchantHit(p.merchant, when.notMerchant)) return false;
    if (when.minAmount && p.amount < when.minAmount) return false;
    if (when.mobile && !p.mobile) return false; // paid with Apple Pay, Google Pay or Samsung Pay
    if (when.fxCurrency && !(p.currency === "fx" && when.fxCurrency.includes(p.fxCurrency))) return false;
    if (when.notFxCurrency && p.fxCurrency && when.notFxCurrency.includes(p.fxCurrency)) return false;
    if (when.payment && !when.payment.includes(p.payment)) return false;
    return true;
  }

  function periodKey(date, per, statementDay) {
    const d = DAY(date);
    if (per === "year") return d.slice(0, 4);
    if (per === "april") return "apr" + (Number(d.slice(0, 4)) - (d.slice(5, 7) < "04" ? 1 : 0)); // 1 April to 31 March
    if (per === "promo") return "promo";
    if (per === "quarter") return d.slice(0, 4) + "-Q" + Math.ceil(Number(d.slice(5, 7)) / 3);
    if (per === "half") return d.slice(0, 4) + (Number(d.slice(5, 7)) <= 6 ? "-H1" : "-H2");
    if (per === "statement") {
      // statementDay = the statement date (cycle closes on that day). Not set = calendar month.
      if (!statementDay || statementDay >= 31) return d.slice(0, 7);
      let [y, m, day] = d.split("-").map(Number);
      if (day > statementDay) { m += 1; if (m === 13) { m = 1; y += 1; } }
      return y + "-" + String(m).padStart(2, "0") + "@" + statementDay;
    }
    return d.slice(0, 7); // calendar month
  }

  // The first day of the next period: when a cap starts again. Null for a one-off offer.
  function nextReset(date, per, statementDay) {
    let [y, m, day] = DAY(date).split("-").map(Number);
    if (per === "promo") return null;
    if (per === "year") return y + 1 + "-01-01";
    if (per === "april") return (m < 4 ? y : y + 1) + "-04-01";
    if (per === "quarter") return m > 9 ? y + 1 + "-01-01" : y + "-" + String(Math.floor((m - 1) / 3) * 3 + 4).padStart(2, "0") + "-01";
    if (per === "half") return m <= 6 ? y + "-07-01" : y + 1 + "-01-01";
    const byStatement = per === "statement" && statementDay && statementDay < 31;
    if (byStatement && day <= statementDay) { // the day after this month's statement
      const next = new Date(Date.UTC(y, m, 0)).getUTCDate() <= statementDay ? [m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1] : [y, m, statementDay + 1];
      return next[0] + "-" + String(next[1]).padStart(2, "0") + "-" + String(next[2]).padStart(2, "0");
    }
    m += 1; if (m === 13) { m = 1; y += 1; }
    const first = y + "-" + String(m).padStart(2, "0") + "-01";
    return byStatement ? nextReset(first, per, statementDay) : first;
  }

  // HK$ one unit is worth: what the bank pays for it in cash (Ines, 26 Dec 2026). A reward with no cash rate, such as miles paid
  // straight to Cathay, is worth HK$0 here and shows as miles: never put an estimate in its place.
  function unitValue(rules, unit) {
    return (rules.units[unit] || { cash: 1 }).cash || 0;
  }

  function unitMiles(rules, unit) {
    return (rules && rules.units && rules.units[unit] && rules.units[unit].miles) || 0;
  }

  // HSBC tie-breaker order when two HSBC cards have the exact same spend (e.g. 2026/27 tax terms cl. 8).
  const HSBC_ORDER = ["hsbc-premier", "hsbc-vs", "hsbc-red", "hsbc-everymile"];
  const hsbcRank = (id) => { const i = HSBC_ORDER.indexOf(id); return i < 0 ? 99 : i; };

  // Some bonuses depend on a category the cardholder picked at the bank (rules.choices), e.g. HSBC's extra 5X.
  function chosen(rules, rule, settings) {
    if (!rule.choice) return true;
    const def = (rules.choices || {})[rule.choice.key];
    return (((settings || {}).choices || {})[rule.choice.key] ?? (def && def.default)) === rule.choice.value;
  }

  function findExclusion(card, p) {
    for (const ex of card.exclude || []) {
      if (ex.region && !ex.region.includes(p.region)) continue;
      if (ex.wallet && !ex.wallet.includes(p.wallet)) continue;
      if (ex.merchant && !merchantHit(p.merchant, ex.merchant)) continue;
      if (ex.notMerchant && merchantHit(p.merchant, ex.notMerchant)) continue;
      if (ex.exceptCategory && ex.exceptCategory.includes(p.category)) continue;
      if (ex.category && ex.category.includes(p.category)) return ex;
      if (ex.payment && ex.payment.includes(p.payment)) return ex;
      if (ex.regionCurrency === "overseas-hkd" && p.region === "overseas" && p.currency === "hkd") return ex;
    }
    return null;
  }

  // Fees for one card and purchase, line by line.
  //  currency "fx":  issuer FX fee + the network's rate spread for that currency (Visa vs Mastercard)
  //  currency "dcc": merchant charged HKD abroad: DCC markup + the card's cross-border HKD fee
  //  currency "hkd" at an overseas merchant (e.g. online, priced in HKD): cross-border HKD fee
  function feesFor(rules, card, p, settings) {
    const f = rules.fees || {};
    const lines = [];
    if (p.currency === "fx") {
      lines.push({ label: "Foreign currency fee " + pctTxt(card.fxFee || 0), amount: p.amount * (card.fxFee || 0) });
      const spreads = Object.assign({}, (f.networkSpread || {})[card.network] || {}, ((settings.networkSpread || {})[card.network]) || {});
      const s = spreads[p.fxCurrency] ?? spreads["*"] ?? 0;
      if (s) lines.push({ label: "Extra in " + card.network + "’s exchange rate " + pctTxt(s) + (p.fxCurrency ? " (" + p.fxCurrency + ")" : ""), amount: p.amount * s });
    } else if (p.currency === "dcc") {
      const m = settings.dccMarkup ?? f.dccMarkup ?? 0.03;
      // The HKD amount charged already includes the merchant's markup: cost vs paying in local currency.
      lines.push({ label: "Extra for paying in HKD abroad ~" + pctTxt(m), amount: p.amount - p.amount / (1 + m) });
      lines.push({ label: "Cross-border HKD fee " + pctTxt(card.hkdOverseasFee || 0), amount: p.amount * (card.hkdOverseasFee || 0) });
    } else if (p.region === "overseas") {
      lines.push({ label: "Cross-border HKD fee " + pctTxt(card.hkdOverseasFee || 0), amount: p.amount * (card.hkdOverseasFee || 0) });
    }
    // what the wallet itself charges to top up from a card, e.g. PayMe's 1.2% on cards that aren't HSBC's
    const w = p.payment === "ewallet_topup" && (f.walletTopup || {})[p.wallet];
    const wr = w ? (w.cardRates || {})[card.id] ?? w.rate : 0;
    if (w && !(w.free || []).includes(card.id)) lines.push({ label: w.label + " " + pctTxt(wr), amount: p.amount * wr });
    return lines.filter((l) => l.amount);
  }
  function pctTxt(x) { return (Math.round(x * 10000) / 100) + "%"; }

  const dayText = (d) => Number(d.slice(8)) + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.slice(5, 7) - 1] + " " + d.slice(0, 4);
  function settled(p) { return p.currency === "dcc" ? Object.assign({}, p, { currency: "hkd", region: "overseas" }) : p; }

  // ctx: { used: {poolKey: spend}, acc, goals: {goalKey: {spend, lift}}, settings }
  function evaluateCard(rules, card, p0, ctx) {
    const settings = ctx.settings || {};
    // DCC is an HKD transaction for earning purposes (overseas, HKD): no foreign-currency bonuses.
    const p = settled(p0);
    const date = DAY(p.date);
    const lines = [];
    const warnings = [], ended = [], assumedLabels = []; // rates that stopped, or are kept past the bank's published terms
    const notes = [];
    const allocations = []; // { poolKey, spend } for cap tracking
    let units = 0;

    const ex = findExclusion(card, p);
    // Some payment types earn on only the first HK$ of a period (DBS: e-wallets, HK$5,000 a month).
    // A limit with a rule holds back that bonus and its goal only; the rest still earns.
    let amt = p.amount;
    const ruleAmt = {}; // { ruleId: HK$ of this purchase that counts for it }
    const limits = ex && !ex.rate ? [] // spending that earns nothing anyway doesn't use the limit up
      : (card.spendLimits || []).filter((l) => l.payment.includes(p.payment) && isActive(l, date) && (!l.registration || registeredFor(l, date, settings)) &&
        (!l.rule || countsToGoal(card.earn.find((r) => r.id === l.rule), p)))
        .map((l) => { const key = l.pool + ":" + periodKey(date, l.per, (settings.statementDay || {})[card.id]); return { l, key, left: Math.max(0, l.spend - (ctx.used[key] || 0)) }; });
    let tightest = null;
    for (const x of limits) if (!x.l.rule && x.left < amt) { amt = x.left; tightest = x.l; }
    for (const x of limits) {
      const n = Math.min(x.l.rule ? p.amount : amt, x.left); // a goal has its own count, whatever the basic rate has left
      if (x.l.rule) ruleAmt[x.l.rule] = n;
      allocations.push({ poolKey: x.key, spend: n });
    }
    if (tightest) {
      const what = tightest.payment.includes("billpay") ? "online bill payments" : tightest.payment.includes("octopus") ? "e-wallets and Octopus top-ups" : "e-wallets";
      const period = tightest.per === "statement" ? " a statement cycle" : " a month";
      warnings.push("Only HK$" + round2(amt).toLocaleString("en-US") + " of this purchase earns" + (Object.keys(ruleAmt).length ? " the basic rate" : "") + ": " + what + " stop earning after HK$" + tightest.spend.toLocaleString("en-US") + period + ".");
    }

    if (ex) {
      const r = ex.rate || 0;
      units = amt * r;
      lines.push({ label: ex.label, rate: r, spend: amt, units });
    } else {
      // Rates kept past the bank's published end date (valid.published) are assumed: say so.
      const assumed = (r) => { if (r.valid && r.valid.published && date > r.valid.published) { assumedLabels.push(r.label); warnings.push(r.label + ": assumed to continue in " + date.slice(0, 4) + " (the bank has not published new terms)."); } };
      // Base: the best matching active base rule.
      const bases = card.earn.filter((r) => r.kind === "base" && isActive(r, date) && matches(r.when, p, ctx));
      const base = bases.sort((a, b) => b.rate - a.rate)[0];
      if (base) {
        assumed(base);
        const u = amt * base.rate;
        units += u;
        lines.push({ id: base.id, label: base.label, rate: base.rate, spend: amt, units: u });
      }

      // Bonuses, with caps and non-stacking groups.
      const groups = {};
      for (const r of card.earn) {
        if (r.kind !== "bonus" || !chosen(rules, r, settings)) continue;
        const hit = matches(r.when, p, ctx);
        const amtR = ruleAmt[r.id] ?? amt;
        // A spending goal (minStatementSpend) pays on all matching spend in the period once reached, so the purchase
        // that crosses it also lifts earlier matching spend, even when it doesn't match itself (HK$ spend counts too).
        const min = r.when && r.when.minStatementSpend;
        let lifted = 0;
        if (min) {
          const goal = (ctx.goals || {})[goalKey(card, r, date, settings)] || { spend: 0, lift: 0 };
          if (goal.spend + (countsToGoal(r, p) ? amtR : 0) < min) continue;
          if (goal.spend < min) lifted = goal.lift;
        }
        if (!hit && !lifted) continue;
        if (!isActive(r, date)) {
          if (r.valid && r.valid.to && date > r.valid.to && !card.earn.some((o) => o.cap && r.cap && o.cap.pool === r.cap.pool && o.valid && o.valid.to > r.valid.to) && !card.earn.some((o) => o !== r && o.kind === "bonus" && isActive(o, date) && o.cap && r.cap && o.cap.pool === r.cap.pool))
            { warnings.push(r.label + " ended on " + dayText(r.valid.to) + ": the next terms are not published yet."); if (!r.registration || (settings.registrations || {})[r.registration]) ended.push({ label: r.label, on: r.valid.to }); }
          continue; // not started yet, or replaced by a newer rule: nothing to say
        }
        if (r.registration) {
          if (!registeredFor(r, date, settings)) { notes.push(r.label + ": not counted — you haven't registered (" + (r.registerWhere || "with the bank") + ")."); continue; }
        }
        if (hit && r.id in ruleAmt && amtR < p.amount) warnings.push(r.label + ": only HK$" + round2(amtR).toLocaleString("en-US") + " of this purchase counts, because of the monthly e-wallet limit.");
        let eligible = (hit ? amtR : 0) + lifted;
        let poolKey = null;
        let capLeft = null;
        const weight = (r.cap && r.cap.weight) || 1; // cap used per HK$1, when bonuses with different rates share one cap
        if (r.cap) {
          poolKey = r.cap.pool + ":" + periodKey(date, r.cap.per, (settings.statementDay || {})[card.id]);
          const used = ctx.used[poolKey] || 0;
          capLeft = Math.max(0, r.cap.spend - used) / weight;
          eligible = Math.min(eligible, capLeft);
        }
        // Some banks credit bonuses per transaction in whole units, dropping the fraction.
        const u = r.roundDown ? Math.floor(eligible * r.rate) : eligible * r.rate;
        const cand = { id: r.id, label: r.label, rate: r.rate, spend: eligible, units: u, poolUse: (r.roundDown ? u / r.rate : eligible) * weight, poolKey, capLeft, cap: r.cap, priority: r.priority || 0, roundNearest: !!r.roundNearest, blockCarry: r.blockCarry || 0, blockPer: r.blockPer || (r.cap && r.cap.per) || "quarter" };
        assumed(r);
        if (r.capUnknown) warnings.push(r.label + ": HSBC does not publish a cap. Check your statement.");
        if (r.condition) notes.push(r.label + ": " + r.condition + ".");
        if (r.needsRegistration && !(r.registration && registeredFor(r, DAY(p.date), settings))) notes.push(r.label + " needs registration.");
        const g = r.group || r.id;
        const prev = groups[g];
        if (!prev || cand.priority > prev.priority || (cand.priority === prev.priority && cand.units > prev.units)) groups[g] = cand;
      }
      for (const c of Object.values(groups)) {
        units += c.units;
        lines.push(c);
        if (c.poolKey) allocations.push({ poolKey: c.poolKey, spend: c.poolUse });
        if (c.cap && c.spend < amt && !(card.earn.find((e) => e.id === c.id) || {}).when?.minStatementSpend) {
          warnings.push(c.label + ": only HK$" + round2(c.spend) + " of this purchase is under the cap; the rest earns " + (base && base.rate ? "the basic rate." : "nothing."));
        }
      }
    }

    // Payment types the bank's terms leave unclear (card.unsure): the full rate is shown, with this warning.
    const unsure = units ? (card.unsure || []).filter((u) => u.payment.includes(p.payment)).map((u) => u.text) : [];
    warnings.push(...unsure);
    // A better way to pay on this card (card.tips), shown whichever card comes first.
    const tips = (card.tips || []).filter((t) => matches(t.when, p, ctx) && !(t.to && date > t.to)).map((t) => ({ text: t.text, most: t.upTo ? Math.min(p.amount * t.upTo.rate, t.upTo.max) : 0 }));

    // Travel Guru Cl. 9(d): monthly extra RewardCash across all HSBC cards is credited to the single
    // HSBC card with the highest overseas in-store spend that calendar month (affecting 10 vs 20 miles/$1).
    let tgUpdate = null;
    let tgMilesAdj = 0;
    if (!ex) {
      const tgRule = card.earn.find((r) => r.kind === "bonus" && r.cap && r.cap.pool === "hsbc-tg" && chosen(rules, r, settings) && isActive(r, date) && matches(r.when, p, ctx));
      if (tgRule && amt > 0) {
        const tgLine = lines.find((l) => l.id === tgRule.id);
        tgUpdate = { ym: date.slice(0, 7), card: card.id, spend: amt, rc: tgLine ? tgLine.units : 0 };
        if (ctx.tg) {
          const cardsById = ctx.cards || Object.fromEntries(rules.cards.map((c) => [c.id, c]));
          const prev = ctx.tg[tgUpdate.ym] || { spend: {}, rc: 0 };
          const topOf = (sp) => Object.keys(sp).filter((k) => sp[k] > 0).sort((a, b) => sp[b] - sp[a] || hsbcRank(a) - hsbcRank(b))[0] || null;
          const leadBefore = topOf(prev.spend);
          const spendAfter = Object.assign({}, prev.spend, { [card.id]: (prev.spend[card.id] || 0) + tgUpdate.spend });
          const leadAfter = topOf(spendAfter);
          const rcAfter = prev.rc + tgUpdate.rc;
          const milesBefore = leadBefore ? prev.rc * unitMiles(rules, cardsById[leadBefore].unit) : 0;
          const milesAfter = leadAfter ? rcAfter * unitMiles(rules, cardsById[leadAfter].unit) : 0;
          tgMilesAdj = (milesAfter - milesBefore) - tgUpdate.rc * unitMiles(rules, card.unit);
          if (Math.abs(tgMilesAdj) > 1e-6) {
            const afterCard = cardsById[leadAfter];
            const afterRate = unitMiles(rules, afterCard.unit);
            if (leadAfter !== card.id) {
              notes.push("Travel Guru extra RewardCash this month goes to " + afterCard.name + " (your highest overseas spend card this month, at " + afterRate + " miles/$1).");
            } else if (leadBefore && leadBefore !== leadAfter) {
              const beforeCard = cardsById[leadBefore];
              const beforeRate = unitMiles(rules, beforeCard.unit);
              notes.push(afterRate > beforeRate
                ? "This makes " + card.name + " your top overseas card this month, lifting this month's Travel Guru RewardCash from " + beforeRate + " to " + afterRate + " miles/$1."
                : "This makes " + card.name + " your top overseas card this month, dropping this month's Travel Guru RewardCash from " + beforeRate + " to " + afterRate + " miles/$1.");
            }
          }
        }
      }
    }

    // What the bank actually credits for this purchase (whole units, carry-over, rounding).
    const cr = creditFor(card, lines, ctx.acc || {}, date);

    const valueUnits = card.crediting && card.crediting.basis === "floor" ? cr.credited : units;
    const value = valueUnits * unitValue(rules, card.unit);
    const milesExact = valueUnits * unitMiles(rules, card.unit) + tgMilesAdj;
    const feeLines = feesFor(rules, card, p0, settings);
    const fee = feeLines.reduce((s, l) => s + l.amount, 0);
    const net = value - fee;
    return {
      card: card.id,
      name: card.name,
      network: card.network,
      feeLines: feeLines.map((l) => ({ label: l.label, amount: round2(l.amount) })),
      unit: card.unit,
      earning: amt,
      ruleEarning: ruleAmt,
      units: round2(units),
      unitsExact: units,
      miles: round2(milesExact),
      milesExact,
      value: round2(value),
      fee: round2(fee),
      net: round2(net),
      netRate: p.amount ? net / p.amount : 0,
      lines,
      warnings,
      ended,
      assumed: assumedLabels,
      unsure,
      tips,
      notes,
      allocations,
      tgUpdate,
      credited: cr.credited,
      creditedLines: cr.lines,
      accUpdates: cr.updates,
    };
  }

  // Crediting rules (rules.json card.crediting):
  //  "block-carry": whole units per line; the leftover fraction carries to the next purchase
  //                 (HSBC: $1 RC per full HK$250, remainder carried; each multiplier line separately)
  //  "floor":       whole units per line, fractions dropped
  //  "floor-cent":  rounded down to the nearest 1 cent per line (SC Simply Cash)
  //  "round-points": total rounded to the nearest whole point, where points = units x pointsPerUnit (Citi: 12 per mile)
  //  none:          exact
  function creditFor(card, lines, acc, date) {
    const c = card.crediting || {};
    const out = { credited: 0, lines: [], updates: [] };
    if (c.basis === "round-points") {
      const k = c.pointsPerUnit || 1;
      let normalExact = 0;
      let blockTotal = 0;
      for (const l of lines) {
        const id = l.id || "excl";
        const exact = l.units || 0;
        if (l.blockCarry) {
          const step = l.blockCarry;
          const key = card.id + ":" + id + ":" + (date ? periodKey(date, l.blockPer || "quarter") : "q");
          const a = acc[key] || { exact: 0, credited: 0 };
          const got = Math.floor((a.exact + exact + 1e-9) / step) * step - a.credited;
          out.updates.push({ key, exact, credited: got });
          out.lines.push({ id, label: l.label, exact, credited: got });
          blockTotal += got;
        } else {
          normalExact += exact;
          out.lines.push({ id, label: l.label, exact, credited: null });
        }
      }
      const normalCred = Math.round(normalExact * k) / k;
      out.credited = normalCred + blockTotal;
      out.points = Math.round(out.credited * k);
      return out;
    }
    for (const l of lines) {
      const id = l.id || "excl";
      const exact = l.units || 0;
      let got = exact;
      if (l.roundNearest) {
        const key = card.id + ":" + id + ":" + (date ? DAY(date).slice(0, 7) : "m");
        const a = acc[key] || { exact: 0, credited: 0 };
        got = Math.round(a.exact + exact) - a.credited;
        out.updates.push({ key, exact, credited: got });
      } else if (c.basis === "block-carry") {
        const key = card.id + ":" + id;
        const a = acc[key] || { exact: 0, credited: 0 };
        got = Math.floor(a.exact + exact + 1e-9) - a.credited;
        out.updates.push({ key, exact, credited: got });
      } else if (c.basis === "floor") {
        got = Math.floor(exact + 1e-9);
      } else if (c.basis === "floor-cent") {
        got = Math.floor(exact * 100 + 1e-9) / 100;
      }
      out.lines.push({ id, label: l.label, exact, credited: got });
      out.credited += got;
    }
    return out;
  }
  function applyAcc(acc, updates) {
    for (const u of updates || []) {
      const a = acc[u.key] || (acc[u.key] = { exact: 0, credited: 0 });
      a.exact += u.exact; a.credited += u.credited;
    }
  }

  function round2(x) {
    return Math.round(x * 100) / 100;
  }

  function registeredFor(rule, date, settings) {
    const reg = (settings.registrations || {})[rule.registration];
    return !!reg && (rule.registrationNextDay ? reg < date : reg <= date);
  }
  // Spending goals run by statement, or by calendar month when the rule says goalPer "month".
  function goalKey(card, rule, date, settings) {
    return card.id + ":" + rule.id + ":" + periodKey(date, rule.goalPer || "statement", (settings.statementDay || {})[card.id]);
  }
  // Some spending never counts to a goal (rule.goalWhen), e.g. Macau patacas on DBS Black.
  function countsToGoal(rule, p) { return !rule.goalWhen || matches(rule.goalWhen, p, {}); }
  function addToGoals(goals, card, t0, res, settings) {
    const t = settled(t0);
    if (findExclusion(card, t)) return;
    const date = DAY(t.date);
    for (const r of card.earn) {
      if (!(r.when && r.when.minStatementSpend) || (r.registration && !registeredFor(r, date, settings)) || !countsToGoal(r, t)) continue;
      const g = goals[goalKey(card, r, date, settings)] || (goals[goalKey(card, r, date, settings)] = { spend: 0, lift: 0 });
      const earning = res.ruleEarning[r.id] ?? res.earning;
      g.spend += earning;
      if (matches(r.when, t, {})) g.lift += earning;
    }
  }

  // Replays the history to work out how much of every cap is already used,
  // and the progress towards each spending goal.
  function buildContext(rules, history, settings, upTo) {
    const used = {};
    const acc = {};
    const goals = {};
    const tg = {};
    const cards = Object.fromEntries(rules.cards.map((c) => [c.id, c]));
    const sorted = (history || []).map(norm).filter((t) => t.card && cards[t.card]).sort((a, b) => (a.date < b.date ? -1 : 1));
    for (const t of sorted) {
      if (upTo && DAY(t.date) > upTo) continue;
      const card = cards[t.card];
      const r = evaluateCard(rules, card, t, { used, acc, goals, tg, cards, settings });
      for (const a of r.allocations) used[a.poolKey] = (used[a.poolKey] || 0) + a.spend;
      applyAcc(acc, r.accUpdates);
      addToGoals(goals, card, t, r, settings);
      if (r.tgUpdate) {
        const m = tg[r.tgUpdate.ym] || (tg[r.tgUpdate.ym] = { spend: {}, rc: 0 });
        m.spend[r.tgUpdate.card] = (m.spend[r.tgUpdate.card] || 0) + r.tgUpdate.spend;
        m.rc += r.tgUpdate.rc;
      }
    }
    return { used, goals, acc, tg, cards };
  }

  const DEFAULTS = { payment: "card", channel: "instore", region: "hk", currency: "hkd", category: "other" };
  const norm = (t) => Object.assign({}, DEFAULTS, t);

  function recommend(rules, purchase, wallet, history, settings) {
    settings = settings || {};
    const p = norm(purchase);
    const { used, goals, acc, tg, cards } = buildContext(rules, history, settings, DAY(p.date));
    const results = rules.cards
      .filter((c) => !wallet || wallet.includes(c.id))
      .map((c) => evaluateCard(rules, c, p, { used, acc, goals, tg, cards, settings }));
    applyMerchantOffers(rules, settings.promos, results, p, history, settings.registrations);
    results.sort((a, b) => b.net - a.net || b.value - a.value || b.miles - a.miles);
    return results;
  }

  // At an overseas till: compare paying in the local currency with accepting HKD (DCC).
  function settlementChoice(rules, purchase, wallet, history, settings) {
    const p = norm(purchase);
    if (p.region !== "overseas" || p.channel === "online" && p.currency === "hkd") return null;
    const fx = recommend(rules, Object.assign({}, p, { currency: "fx" }), wallet, history, settings)[0];
    const dcc = recommend(rules, Object.assign({}, p, { currency: "dcc" }), wallet, history, settings)[0];
    if (!fx || !dcc) return null;
    return { local: { card: fx.card, name: fx.name, net: fx.net }, hkd: { card: dcc.card, name: dcc.name, net: dcc.net }, saving: round2(fx.net - dcc.net), better: fx.net >= dcc.net ? "local" : "hkd" };
  }

  // ---------- Single-merchant offers (promos.merchantOffers) ----------
  // Returns the extra this purchase earns from one merchant offer on one card, given earlier purchases.
  // Types: perTxnTier (one-off amount per single purchase tier), pctThreshold (% once total spend passes
  // a threshold, optional weekend extra), tieredCumulative (% by total-spend tier, capped), instantDiscount (HK$ off).
  // cardTerms: one card's own limits inside a shared offer (HSBC EveryMile's are lower).
  const topCard = (list) => { const by = {}; for (const t of list) by[t.card] = (by[t.card] || 0) + t.amount; return Object.keys(by).sort((a, b) => by[b] - by[a] || hsbcRank(a) - hsbcRank(b))[0] || null; };
  const termsOn = (mo, cardId) => Object.assign({}, mo, (mo.cardTerms || {})[cardId]);
  const offerName = (mo) => (mo.page || {}).name || mo.title; // the name the Offers page uses
  // Purchases that add up toward a single-shop offer, from one date to another.
  function shopSpend(mo, history, since, date) {
    return (history || []).map((t) => ({ t, n: settled(norm(t)) })).filter(({ n: t }) => mo.cards.includes(t.card) && DAY(t.date) >= mo.period.from && DAY(t.date) >= since && DAY(t.date) <= date && DAY(t.date) <= mo.period.to &&
      merchantHit(t.merchant, mo.merchant) && !(mo.notMerchant && merchantHit(t.merchant, mo.notMerchant)) && !["ewallet", "ewallet_topup", "octopus", "billpay"].includes(t.payment) &&
      (mo.anyRegion || (t.region === "hk" && t.currency === "hkd")) && (!mo.channel || t.channel === mo.channel) && (!mo.minTxn || t.amount >= mo.minTxn)).map((x) => x.n);
  }
  // How much has gone toward a single-shop offer so far. Where each card is counted alone, the card with the most.
  function shopSpent(mo, history, regDate, date) {
    const reg = mo.register || {}, by = {};
    if (reg.required && !regDate) return 0;
    for (const t of shopSpend(mo, history, reg.required && reg.beforeSpend ? regDate : mo.period.from, date)) by[mo.perCard ? t.card : "all"] = (by[mo.perCard ? t.card : "all"] || 0) + t.amount;
    return round2(Math.max(0, ...Object.values(by)));
  }
  function merchantOfferFor(mo0, card, p0, history, regDate, rules0) {
    const mo = termsOn(mo0, card.id);
    const p = settled(p0);
    const date = DAY(p.date);
    if (!merchantHit(p.merchant, mo.merchant)) return null;
    if (mo.notMerchant && merchantHit(p.merchant, mo.notMerchant)) return null;
    if (!mo.cards.includes(card.id)) return null;
    if (date < mo.period.from || date > mo.period.to) return null;
    if (["ewallet", "ewallet_topup", "octopus", "billpay"].includes(p.payment)) return null;
    if (!mo.anyRegion && (p.region !== "hk" || p.currency !== "hkd")) return null;
    if (mo.channel && p.channel !== mo.channel) return null;
    const reg = mo.register || {};
    const registered = !reg.required || !!regDate;
    const out = { id: mo.id, title: mo.title, unit: mo.unit, units: 0, hkd: 0, registered, hint: null, credit: mo.credit || null };
    if (reg.required && reg.beforeSpend && regDate && date < regDate) {
      out.hint = "What you spent before you registered on " + regDate + " doesn't count for " + offerName(mo) + ".";
      return out;
    }
    const since = reg.required && reg.beforeSpend ? (regDate || date) : mo.period.from;
    const cardsById = rules0 && rules0.cards ? Object.fromEntries(rules0.cards.map((c) => [c.id, c])) : {};
    const netOf = (cId) => (cardsById[cId] && cardsById[cId].network) || card.network;
    const allPrior = shopSpend(mo, history, since, date);
    const prior = mo.perCard ? allPrior.filter((t) => t.card === card.id) : allPrior;
    if (mo.minTxn && p.amount < mo.minTxn) { out.hint = "Purchases under HK$" + mo.minTxn + " don't count for " + offerName(mo) + "."; return out; }

    // Helper: total reward earned by a list of transactions under pctThreshold or tieredCumulative.
    const totalForList = (txns, cardId) => {
      const mo = termsOn(mo0, cardId || card.id);
      const cum = txns.reduce((a, t) => a + t.amount, 0);
      if (mo.type === "pctThreshold") {
        if (cum < mo.threshold) return 0;
        let u = Math.min(mo.capUnits, cum * mo.rate);
        if (mo.weekend) {
          const wk = txns.filter((t) => mo.weekend.days.includes(new Date(DAY(t.date) + "T00:00:00Z").getUTCDay())).reduce((a, t) => a + t.amount, 0);
          u += Math.min(mo.weekend.capUnits, wk * mo.weekend.rate);
        }
        return u;
      }
      if (mo.type === "tieredCumulative") {
        let v = 0; for (const tr of mo.tiers) if (cum >= tr.min) v = Math.min(tr.rate * cum, tr.capUnits); return v;
      }
      return 0;
    };

    if (mo.type === "perTxnTier" || mo.type === "instantDiscount") {
      const tierReward = (amt, net, usedSet) => {
        let u = 0, h = 0; const hit = [];
        for (const tr of mo.tiers) {
          if (amt < tr.min || (tr.max && amt > tr.max)) continue;
          if (tr.network && tr.network !== net) continue;
          if (mo.eachTierOnce && usedSet.has(tr.id)) continue;
          hit.push(tr.id);
          if (tr.hkd) h += tr.hkd; else u += tr.units;
        }
        return { u, h, hit };
      };
      const used = new Set();
      let paid = 0;
      if (mo.maxPerDay === 1) {
        // Group prior txns by day; each day keeps only its single highest-reward transaction.
        const byDay = {};
        for (const t of prior) (byDay[DAY(t.date)] = byDay[DAY(t.date)] || []).push(t);
        const days = Object.keys(byDay).sort();
        let todayBest = 0;
        for (const dy of days) {
          if (dy === date) continue;
          let best = { u: 0, h: 0, hit: [] };
          for (const t of byDay[dy]) { const r = tierReward(t.amount, netOf(t.card), used); if (r.u + r.h > best.u + best.h) best = r; }
          for (const id of best.hit) used.add(id);
          paid += best.u;
        }
        if (byDay[date]) {
          for (const t of byDay[date]) { const r = tierReward(t.amount, netOf(t.card), used); if (r.u > todayBest) todayBest = r.u; }
        }
        const cand = tierReward(p.amount, card.network, used);
        if (todayBest > 0) {
          if (cand.u <= todayBest) {
            out.hint = offerName(mo) + " pays for one purchase a day, the one with the bigger reward. You already have one today that earns as much or more.";
            return out;
          }
          out.units = cand.u - todayBest;
          out.hkd = cand.h;
          if (mo.capUnits) out.units = Math.max(0, Math.min(out.units, Math.max(0, mo.capUnits - paid - todayBest)));
          return out;
        }
        out.units = cand.u; out.hkd = cand.h;
        if (mo.capUnits) out.units = Math.max(0, Math.min(out.units, mo.capUnits - paid));
      } else {
        for (const t of prior) {
          const tn = netOf(t.card);
          for (const tr of mo.tiers) if (t.amount >= tr.min && (!tr.max || t.amount <= tr.max) && (!tr.network || tr.network === tn) && !(mo.eachTierOnce && used.has(tr.id))) { used.add(tr.id); paid += tr.units || 0; }
        }
        for (const tr of mo.tiers) {
          if (p.amount < tr.min || (tr.max && p.amount > tr.max)) continue;
          if (tr.network && tr.network !== card.network) continue;
          if (mo.eachTierOnce && used.has(tr.id)) continue;
          if (tr.hkd) out.hkd += tr.hkd; else out.units += tr.units;
        }
        if (mo.capUnits) out.units = Math.max(0, Math.min(out.units, mo.capUnits - paid));
      }
      if (!out.units && !out.hkd) {
        const next = mo.tiers.filter((tr) => !tr.network || tr.network === card.network).find((tr) => p.amount < tr.min && !(mo.eachTierOnce && used.has(tr.id)));
        if (next) out.hint = "Spend HK$" + next.min.toLocaleString() + " in one purchase to get " + (next.hkd ? "HK$" + next.hkd + " off" : "+" + next.units + " " + (mo.unit === "FUN" ? "+FUN Dollars" : mo.unit)) + " from " + offerName(mo) + ".";
      }
      return out;
    }
    if (mo.type === "sameDayTier") {
      // Same-day total on one card at this merchant; every tier reached that day pays once (tiers add up).
      const day = prior.filter((t) => t.card === card.id && DAY(t.date) === date).reduce((a, t) => a + t.amount, 0);
      const f = (S) => mo.tiers.filter((tr) => S >= tr.min && (!tr.network || tr.network === card.network)).reduce((a, tr) => a + tr.units, 0);
      out.units = f(day + p.amount) - f(day);
      const uname = (rules0 && rules0.units && rules0.units[mo.unit] && rules0.units[mo.unit].name) || mo.unit;
      if (out.units) out.hint = "Also earns " + out.units.toLocaleString() + " " + uname + " from " + offerName(mo) + (mo.claim ? " (" + mo.claim + ")" : "") + ".";
      else { const next = mo.tiers.find((tr) => day + p.amount < tr.min); if (next) out.hint = "HK$" + (next.min - day - p.amount).toLocaleString() + " more here today gets you " + next.units.toLocaleString() + " " + uname + " from " + offerName(mo) + "."; }
      return out;
    }

    // Single highest-spend card across all eligible cards (HSBC Mannings & Broadway Cl. 6).
    if (mo.perCard && mo.highestCardOnly && (mo.type === "pctThreshold" || mo.type === "tieredCumulative")) {
      const byCard = {};
      for (const t of allPrior) (byCard[t.card] = byCard[t.card] || []).push(t);
      const sumOf = (cid) => (byCard[cid] || []).reduce((a, t) => a + t.amount, 0);
      const rankCards = (a, b) => sumOf(b) - sumOf(a) || hsbcRank(a) - hsbcRank(b);
      const otherCards = Object.keys(byCard).filter((cid) => cid !== card.id).sort(rankCards);
      const bestOtherCard = otherCards[0] || null;
      const bestOtherSpend = bestOtherCard ? sumOf(bestOtherCard) : 0;
      const prevLeaderCard = Object.keys(byCard).sort(rankCards)[0] || null;
      const myPriorSpend = prior.reduce((a, t) => a + t.amount, 0);
      const myAfterSpend = myPriorSpend + p.amount;
      if (bestOtherSpend > 0 && (myAfterSpend < bestOtherSpend || (myAfterSpend === bestOtherSpend && hsbcRank(card.id) > hsbcRank(bestOtherCard)))) {
        const otherName = (cardsById[bestOtherCard] && cardsById[bestOtherCard].name) || bestOtherCard;
        out.hint = offerName(mo) + " pays only the card you spend most on there. " + otherName + " already has HK$" + bestOtherSpend.toLocaleString() + ".";
        return out;
      }
      const myAfterReward = totalForList([...prior, Object.assign({}, p, { card: card.id })], card.id);
      const prevLeaderReward = prevLeaderCard ? totalForList(byCard[prevLeaderCard], prevLeaderCard) : 0;
      const prevUnit = prevLeaderCard ? termsOn(mo0, prevLeaderCard).unit : mo.unit;
      out.units = round2(myAfterReward - prevLeaderReward);
      out.miles = round2(myAfterReward * unitMiles(rules0, mo.unit) - prevLeaderReward * unitMiles(rules0, prevUnit));
      if (out.units < 0 && out.miles > 0) {
        out.hint = "Paying here on " + card.name + " moves " + offerName(mo) + " to " + card.name + " (lower cash limit, but 20 miles per $1).";
      } else if (out.miles < 0 && out.units > 0) {
        out.hint = "Paying here on " + card.name + " moves " + offerName(mo) + " from EveryMile to " + card.name + " (higher cash limit, but 10 miles per $1 instead of 20).";
      } else if (!out.units && !out.miles && mo.type === "pctThreshold" && myAfterSpend < mo.threshold) {
        out.hint = "HK$" + (mo.threshold - myAfterSpend).toLocaleString() + " more here gets you " + Math.round(mo.rate * 100) + "% extra from " + offerName(mo) + ".";
      } else if (!out.units && !out.miles && mo.type === "tieredCumulative") {
        const next = mo.tiers.find((tr) => myAfterSpend < tr.min);
        if (next) out.hint = "HK$" + (next.min - myAfterSpend).toLocaleString() + " more here in total gets you " + Math.round(next.rate * 100) + "% from " + offerName(mo) + ".";
      } else if (mo.type === "pctThreshold" && mo.weekend) {
        const wd = new Date(date + "T00:00:00Z").getUTCDay();
        if (!mo.weekend.days.includes(wd)) out.hint = "Friday to Sunday adds another " + Math.round(mo.weekend.rate * 100) + "% here.";
      }
      return out;
    }

    const cum = prior.reduce((a, t) => a + t.amount, 0);
    // All cards add up, and the reward goes to the card with the most spending, within that card's own limit (SOGO cl. 6-7).
    if (mo.type === "pctThreshold" && mo0.cardTerms && !mo.perCard && !mo.weekend && cum + p.amount >= mo.threshold) {
      const lead = topCard(prior), after = [...prior, Object.assign({}, p, { card: card.id })], leadAfter = topCard(after);
      const prevUnits = lead ? totalForList(prior, lead) : 0;
      const afterUnits = totalForList(after, leadAfter);
      const prevUnit = lead ? termsOn(mo0, lead).unit : mo.unit;
      const afterUnit = termsOn(mo0, leadAfter).unit;
      out.units = round2(afterUnits - prevUnits);
      out.unit = afterUnit;
      out.miles = round2(afterUnits * unitMiles(rules0, afterUnit) - prevUnits * unitMiles(rules0, prevUnit));
      if (out.units < 0 && out.miles > 0) {
        out.hint = "Paying here on " + card.name + " moves " + offerName(mo) + " to " + card.name + " (lower $450 cash limit, but 20 miles per $1).";
      } else if (out.miles < 0 && out.units > 0) {
        out.hint = "Paying here on " + card.name + " moves " + offerName(mo) + " from EveryMile to " + card.name + " (higher $700 cash limit, but 10 miles per $1 instead of 20).";
      }
      return out;
    }
    if (mo.type === "pctThreshold") {
      const after = cum + p.amount;
      if (after < mo.threshold) { out.hint = "HK$" + (mo.threshold - after).toLocaleString() + " more here gets you " + Math.round(mo.rate * 100) + "% extra from " + offerName(mo) + "."; return out; }
      const before = cum >= mo.threshold ? Math.min(mo.capUnits, cum * mo.rate) : 0;
      out.units = Math.min(mo.capUnits, after * mo.rate) - before;
      if (mo.weekend) {
        // The weekend extra is also paid on earlier Fri–Sun purchases once the threshold is reached.
        const wd = new Date(date + "T00:00:00Z").getUTCDay();
        const wkPrior = prior.filter((t) => mo.weekend.days.includes(new Date(DAY(t.date) + "T00:00:00Z").getUTCDay())).reduce((a, t) => a + t.amount, 0);
        const wkAfter = wkPrior + (mo.weekend.days.includes(wd) ? p.amount : 0);
        const wkBefore = cum >= mo.threshold ? Math.min(mo.weekend.capUnits, wkPrior * mo.weekend.rate) : 0;
        out.units += Math.max(0, Math.min(mo.weekend.capUnits, wkAfter * mo.weekend.rate) - wkBefore);
        if (!mo.weekend.days.includes(wd)) out.hint = "Friday to Sunday adds another " + Math.round(mo.weekend.rate * 100) + "% here.";
      }
      return out;
    }
    if (mo.type === "tieredCumulative") {
      const f = (S) => { let v = 0; for (const tr of mo.tiers) if (S >= tr.min) v = Math.min(tr.rate * S, tr.capUnits); return v; };
      out.units = f(cum + p.amount) - f(cum);
      if (!out.units) { const next = mo.tiers.find((tr) => cum + p.amount < tr.min); if (next) out.hint = "HK$" + (next.min - cum - p.amount).toLocaleString() + " more here in total gets you " + Math.round(next.rate * 100) + "% from " + offerName(mo) + "."; }
      return out;
    }
    return out;
  }

  function applyMerchantOffers(rules, promos, results, p, history, registrations) {
    if (!promos || !promos.merchantOffers) return;
    const cards = Object.fromEntries(rules.cards.map((c) => [c.id, c]));
    for (const r of results) {
      r.merchantOffers = [];
      for (const mo of promos.merchantOffers) {
        if (mo.unconfirmed) continue;
        const o = merchantOfferFor(mo, cards[r.card], p, history, (registrations || {})[mo.id], rules);
        if (!o) continue;
        r.merchantOffers.push(o);
        if (!o.registered) continue; // shown as "if you register", not counted
        const v = o.hkd + o.units * (o.unit === "HKD" ? 1 : unitValue(rules, o.unit));
        const m = typeof o.miles === "number" ? o.miles : (o.units && o.unit !== "HKD" ? o.units * unitMiles(rules, o.unit) : 0);
        if (!v && !m) continue;
        if (o.hkd && p.amount) { // rewards accrue on the amount paid after the discount
          const k = (p.amount - o.hkd) / p.amount, cut = r.value * (1 - k);
          r.units = round2(r.units * k); r.unitsExact *= k; r.milesExact *= k; r.miles = round2(r.milesExact); r.value = round2(r.value - cut); r.net = round2(r.net - cut);
        }
        if (o.units) { r.units = round2(r.units + o.units); r.unitsExact += o.units; }
        if (m) { r.milesExact += m; r.miles = round2(r.milesExact); }
        r.value = round2(r.value + v); r.net = round2(r.net + v);
        r.netRate = p.amount ? r.net / p.amount : 0;
        r.lines.push({ id: "mo:" + mo.id, label: mo.title + (o.hkd ? " (HK$ off at the till)" : ""), units: o.units, miles: m, hkd: o.hkd, spend: p.amount, merchantOffer: true, credit: o.credit });
      }
    }
  }

  // Predicted rewards the bank should credit for one card's purchases between two dates
  // (e.g. a statement period), replaying all earlier history for caps and carry-over.
  function predictCredited(rules, history, settings, cardId, from, to) {
    settings = settings || {};
    const used = {}, acc = {}, goals = {};
    const cards = Object.fromEntries(rules.cards.map((c) => [c.id, c]));
    const card = cards[cardId];
    const out = { card: cardId, unit: card ? card.unit : null, from, to, exact: 0, credited: 0, basic: 0, points: 0, count: 0, items: [] };
    const sorted = (history || []).map(norm).filter((t) => t.card && cards[t.card] && DAY(t.date) <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
    for (const t of sorted) {
      const c = cards[t.card];
      const r = evaluateCard(rules, c, t, { used, acc, goals, settings });
      for (const a of r.allocations) used[a.poolKey] = (used[a.poolKey] || 0) + a.spend;
      applyAcc(acc, r.accUpdates);
      addToGoals(goals, c, t, r, settings);
      if (t.card === cardId && DAY(t.date) >= from) {
        out.exact += r.unitsExact; out.credited += r.credited; out.count++;
        for (const l of r.creditedLines) { const rule = c.earn.find((e) => e.id === l.id); if (rule && rule.kind === "base") out.basic += l.credited ?? 0; }
        out.items.push({ date: DAY(t.date), merchant: t.merchant || "", amount: t.amount, exact: r.units, credited: round2(r.credited) });
      }
    }
    out.exact = round2(out.exact); out.credited = round2(out.credited); out.basic = round2(out.basic);
    if (card && card.crediting && card.crediting.basis === "round-points") out.points = Math.round(out.credited * (card.crediting.pointsPerUnit || 1));
    return out;
  }

  // Cap status for the wallet: how much of each capped bonus is left this period.
  function capStatus(rules, wallet, history, settings, date) {
    settings = settings || {};
    const { used } = buildContext(rules, history, settings, date);
    const out = [], seen = new Set();
    for (const c of rules.cards) {
      if (wallet && !wallet.includes(c.id)) continue;
      for (const r of c.earn) {
        if (!r.cap || !isActive(r, date) || !chosen(rules, r, settings)) continue;
        if (r.registration && !registeredFor(r, date, settings)) continue; // not registered: nothing to use up yet
        const key = r.cap.pool + ":" + periodKey(date, r.cap.per, (settings.statementDay || {})[c.id]);
        if (seen.has(c.id + "|" + key)) continue; // rules sharing one cap (e.g. Red 8% HK + Japan/Korea) show once
        seen.add(c.id + "|" + key);
        const u = used[key] || 0, day = (settings.statementDay || {})[c.id], next = nextReset(date, r.cap.per, day);
        // It resets only if a rate sharing this cap is known to run then; otherwise it ends with the offer.
        const again = next ? c.earn.filter((x) => x.cap && x.cap.pool === r.cap.pool && isActive(x, next)) : [];
        const resets = again.length ? next : null;
        const renew = !!resets && again.every((x) => x.registration && !registeredFor(x, next, settings)); // the next terms need a new registration
        out.push({ card: c.id, name: c.name, pool: key, rule: r.id, label: r.cap.label || r.label, cap: r.cap.spend, unit: c.unit, reward: r.cap.reward || null, per: r.cap.per, used: round2(u), left: round2(Math.max(0, r.cap.spend - u)), active: isActive(r, date), resets, renew, ends: resets ? null : (r.valid || {}).to || null });
      }
    }
    return out;
  }

  // ---------- Seasonal offers ----------

  function daysBetween(a, b) {
    return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
  }

  function reqCounts(req, t, registrations) {
    if (req.cards && !req.cards.includes(t.card)) return false;
    const pay = t.payment || "card";
    if (req.excludePayment && req.excludePayment.includes(pay)) return false;
    if (req.excludeCategory && req.excludeCategory.includes(t.category)) return false;
    if (req.onlyCategory && !req.onlyCategory.includes(t.category)) return false;
    if (req.excludeMerchant) {
      const m = (t.merchant || "").toLowerCase();
      if (req.excludeMerchant.some((k) => m.includes(k.toLowerCase()))) return false;
    }
    if (req.excludeMerchantWindow && t.date) {
      const d = DAY(t.date);
      for (const exw of req.excludeMerchantWindow) {
        if (exw.ifRegistered && !(registrations || {})[exw.ifRegistered]) continue;
        if (d >= exw.from && d <= exw.to && merchantHit(t.merchant, exw.merchant)) return false;
      }
    }
    if (req.onlyWhen && !matches(req.onlyWhen, t, {})) return false;
    if (req.minTxn && t.amount < req.minTxn) return false;
    return true;
  }

  function windowFor(promo, req, date) {
    if (req.per === "phase" && promo.phases) {
      const ph = promo.phases.find((p) => date >= p.from && date <= p.to) || promo.phases.find((p) => date < p.from) || promo.phases[promo.phases.length - 1];
      return { from: ph.from, to: ph.to, phase: ph.id };
    }
    return { from: promo.period.from, to: promo.period.to };
  }

  // A starting amount: what someone had already spent on an offer when they told the app (Agnes, 26 Dec 2026).
  // starts: { offerId: { on: "YYYY-MM-DD", amounts: { reqId: HK$, "reqId:bonus": HK$ }, seen: [purchase ids] } }
  // It covers everything up to and including `on`. Purchases after that day are added on top, and so are purchases
  // dated that same day but logged later (`seen` lists the ones already logged when the amount was entered).
  // It holds only inside the window it was entered in, so a monthly requirement starts again by itself.
  function startOf(starts, offerId, key, from, to, regDate) {
    const s = (starts || {})[offerId], amount = s && s.amounts ? s.amounts[key] : undefined;
    if (!s || !s.on || typeof amount !== "number" || !(amount >= 0)) return null;
    if (s.on < from || (to && s.on > to) || (regDate && s.on < regDate)) return null;
    return { amount, on: s.on, after: (t) => DAY(t.date) > s.on || (DAY(t.date) === s.on && Array.isArray(s.seen) && !s.seen.includes(t.id)) };
  }

  // The amounts worth asking for on one offer. Requirements that count the same purchases over the same days share one box.
  function startFields(promo, wallet, date) {
    const out = [];
    for (const req of promo.requirements || []) {
      // paid by the card's own rate, or reached by one single purchase: nothing to carry over
      if (req.inRates || req.firstOnly || (req.minTxn && req.minTxn >= req.target)) continue;
      const w = windowFor(promo, req, date), cards = (req.cards || promo.cards).filter((c) => !wallet || wallet.includes(c));
      if (!cards.length) continue;
      const same = JSON.stringify([w.from, cards, req.excludePayment, req.excludeCategory, req.onlyCategory, req.excludeMerchant, req.excludeMerchantWindow, req.onlyWhen, req.minTxn]);
      const f = out.find((x) => x.same === same);
      if (f) f.keys.push(req.id);
      else out.push({ same, keys: [req.id], label: req.startLabel || req.spend || req.label, within: req.startWithin || null, from: w.from, minTxn: req.minTxn || 0 });
      if (req.bonus) {
        const b = out.find((x) => x.same === same + JSON.stringify(req.bonus.when));
        if (b) b.keys.push(req.id + ":bonus");
        else out.push({ same: same + JSON.stringify(req.bonus.when), keys: [req.id + ":bonus"], label: req.bonus.startLabel || req.bonus.label, within: req.id, bonus: true, from: w.from, minTxn: 0 });
      }
    }
    // each part ("How much was …?") sits right after the box it belongs to; a part whose box isn't there stands alone
    const whole = out.filter((f) => !f.within || !out.some((x) => x.keys.includes(f.within) && x !== f));
    return whole.flatMap((f) => [f, ...out.filter((x) => x !== f && !whole.includes(x) && f.keys.includes(x.within))]).map(({ same, ...f }) => (f.keys.includes(f.within) ? Object.assign(f, { within: null }) : f));
  }

  // registrations: { promoId: "YYYY-MM-DD" registered on }. wallet: card ids. starts: see startOf.
  function promoStatus(promos, history, wallet, registrations, date, starts) {
    registrations = registrations || {};
    const out = [];
    for (const promo of promos.promos) {
      if (wallet && !promo.cards.some((c) => wallet.includes(c))) continue;
      if (date > promo.period.to) continue;
      const regDate = registrations[promo.id] || null;
      const reg = promo.register || {};
      const active = date >= promo.period.from;
      const alerts = [];
      if (reg.required && !regDate) {
        const left = daysBetween(date, reg.by || promo.period.to);
        alerts.push({ level: left <= 14 ? "urgent" : "todo", text: "Register: " + (reg.where || "with the bank") + (reg.by ? " (by " + reg.by + ")" : "") + (reg.beforeSpend ? ". Spend before registering does not count." : "") });
      }
      const sortedHist = (history || []).map(norm).sort((a, b) => (DAY(a.date) < DAY(b.date) ? -1 : 1));
      // a requirement for cards you don't hold isn't yours to reach
      const reqs = (promo.requirements || []).filter((q) => !wallet || !q.cards || q.cards.some((c) => wallet.includes(c))).map((req0) => {
        const mine = (req0.cards || []).filter((c) => !wallet || wallet.includes(c)), req = mine.length === 1 ? termsOn(req0, mine[0]) : req0;
        const w = windowFor(promo, req, date);
        const start = reg.required && !regDate ? null : startOf(starts, promo.id, req.id, w.from, w.to, reg.beforeSpend ? regDate : null);
        let spent = start ? start.amount : 0, missed = 0, tookFirst = false;
        for (const t of sortedHist) {
          const d = DAY(t.date);
          if (d < w.from || d > w.to) continue;
          if (!reqCounts(req, t, registrations)) continue;
          if (reg.required && reg.beforeSpend && (!regDate || d < regDate)) { missed += t.amount; continue; }
          if (start && !start.after(t)) continue; // already in the starting amount
          if (req.firstOnly) {
            if (tookFirst) continue;
            tookFirst = true;
          }
          spent += t.amount;
        }
        const left = Math.max(0, req.target - spent);
        const daysLeft = Math.max(0, daysBetween(date, w.to) + 1);
        const weeks = Math.max(1, daysLeft / 7);
        const r = { id: req.id, label: req.label, short: req.short, spend: req.spend, rebate: req.rebate, target: req.target, spent: round2(spent), left: round2(left), done: left === 0, window: w, daysLeft, perWeek: left ? Math.ceil(left / weeks) : 0, missed: round2(missed), reward: req.reward || null, tiers: req.tiers || null, say: req.say || null, start: start ? { amount: start.amount, on: start.on } : null };
        if (active && !r.done && !req.inRates && daysLeft <= 14 && left > 0) alerts.push({ level: "urgent", text: req.label + ": HK$" + r.left + " to go with " + daysLeft + " days left." });
        if (missed > 0) alerts.push({ level: "info", text: "HK$" + r.missed + " was spent before you registered, so it does not count for " + req.id + "." });
        return r;
      });
      out.push({ id: promo.id, bank: promo.bank, title: promo.title, period: promo.period, active, registered: regDate, register: reg, requirements: reqs, alerts, flags: promo.flags || [], draw: promo.draw || null, credit: promo.credit || null, sources: promo.sources || [] });
    }
    for (const w of promos.watch || []) {
      const d = daysBetween(date, w.date);
      if (d >= -7 && d <= 30) out.push({ id: w.id, watch: true, cards: w.cards || null, title: w.label, date: w.date, alerts: [{ level: d <= 0 ? "urgent" : "info", text: w.label }] });
    }
    return out;
  }

  // Which seasonal requirements a purchase on this card would move forward.
  function promoHints(promos, purchase, cardId, registrations) {
    registrations = registrations || {};
    const date = DAY(purchase.date);
    const t = Object.assign(norm(purchase), { card: cardId });
    const hints = [];
    for (const promo of promos.promos) {
      if (date < promo.period.from || date > promo.period.to) continue;
      for (const req of promo.requirements || []) {
        if (!reqCounts(req, t, registrations)) continue;
        const reg = registrations[promo.id];
        hints.push({ promo: promo.id, req: req.id, label: req.label, registered: !!reg || !(promo.register || {}).required });
      }
    }
    return hints;
  }

  // For a purchase: each registered, unfinished spend target, its progress, and which wallet cards would count toward it.
  // Lets the page say "this card doesn't count toward your Winter target; HS CUHK would".
  // What this purchase itself would add from a target's offer, if it counts toward it.
  //  rate:     the offer pays an extra % on matching spend (e.g. HSBC Winter Delight 3% on dining/overseas), up to a cap
  //  complete: this purchase reaches the target, unlocking the fixed reward
  //  share:    the purchase's share of a fixed reward (amount / target x reward); paid only if the target is reached
  //  progress: counts toward the target but earns nothing extra by itself
  function targetGain(req, r, p, history, cardsCounting, rules, regSince, registrations, bonusStart) {
    const unit = (req.reward && req.reward.unit) || null;
    const val = (u) => (rules && unit ? round2(u * unitValue(rules, unit)) : round2(u));
    if (req.bonus) {
      if (!matches(req.bonus.when, p, {})) return { kind: "progress", units: 0, unit, value: 0, note: req.bonus.label || null };
      const since = regSince && regSince > r.window.from ? regSince : r.window.from;
      const prior = (bonusStart ? bonusStart.amount : 0) + (history || []).map(norm).filter((t) => (!bonusStart || bonusStart.after(t)) && cardsCounting.includes(t.card) && DAY(t.date) >= since && DAY(t.date) <= r.window.to && DAY(t.date) <= DAY(p.date) && t !== p && reqCounts(req, t, registrations) && matches(req.bonus.when, t, {}))
        .reduce((a, t) => a + t.amount, 0);
      const cap = req.bonus.capUnits || (req.reward && req.reward.units) || Infinity;
      const left = Math.max(0, cap - Math.min(cap, prior * req.bonus.rate));
      const u = round2(Math.min(left, p.amount * req.bonus.rate));
      return { kind: "rate", rate: req.bonus.rate, units: u, unit, value: val(u), reached: p.amount >= r.left, note: req.bonus.label || null };
    }
    if (!req.reward) return { kind: "progress", units: 0, unit: null, value: 0 };
    if (req.tiers) { // e.g. tax: a bigger total pays a bigger fixed reward, so this purchase adds the difference between two tiers
      const at = (sum) => req.tiers.reduce((u, [from, units]) => (sum >= from ? units : u), 0);
      const u = at(r.spent + p.amount) - at(r.spent);
      if (u > 0) return { kind: "complete", units: u, unit, value: val(u) };
      if (r.done) return { kind: "progress", units: 0, unit, value: 0 };
    }
    if (p.amount >= r.left) return { kind: "complete", units: req.reward.units, unit, value: val(req.reward.units) };
    const u = round2(req.reward.units * Math.min(1, p.amount / r.target));
    return { kind: "share", units: u, unit, value: val(u) };
  }

  // Tax on all HSBC cards adds up, and the card with the most tax sets the tiers and unit (2026/27 tax terms cl. 2-4, 7-8).
  function sharedTierGain(req, r, p, cardId, history, rules, regSince, registrations, start) {
    const from = regSince && regSince > r.window.from ? regSince : r.window.from;
    const prior = (history || []).map(norm).filter((t) => DAY(t.date) >= from && DAY(t.date) <= r.window.to && t !== p && reqCounts(req, t, registrations));
    const after = [...prior, Object.assign({}, p, { card: cardId })], lead = topCard(prior) || cardId, leadAfter = topCard(after);
    const at = (sum, c) => termsOn(req, c).tiers.reduce((u, [min, units]) => (sum >= min ? units : u), 0);
    const prevUnits = at(r.spent, lead), afterUnits = at(r.spent + p.amount, leadAfter);
    const prevReward = termsOn(req, lead).reward, afterReward = termsOn(req, leadAfter).reward;
    const unit = afterReward.unit, val = (u) => round2(u * (rules ? unitValue(rules, unit) : 1));
    const u = round2(afterUnits - prevUnits);
    const m = round2(afterUnits * unitMiles(rules, afterReward.unit) - prevUnits * unitMiles(rules, prevReward.unit));
    if (u !== 0 || m !== 0) return { kind: "complete", units: u, unit, value: val(u), miles: m };
    if (r.done || p.amount >= r.left) return { kind: "progress", units: 0, unit, value: 0, miles: 0 };
    const s = round2(afterReward.units * Math.min(1, p.amount / r.target));
    return { kind: "share", units: s, unit, value: val(s), miles: round2(s * unitMiles(rules, unit)) };
  }

  function targetsFor(promos, history, wallet, registrations, purchase, rules, starts) {
    registrations = registrations || {};
    const date = DAY(purchase.date);
    const status = promoStatus(promos, history || [], wallet, registrations, date, starts);
    const out = [];
    const pNorm = norm(purchase);
    for (const o of status) {
      if (o.watch || !o.period || date < o.period.from || date > o.period.to) continue;
      const def = promos.promos.find((x) => x.id === o.id); if (!def) continue;
      const reg = def.register || {};
      const regDate = registrations[o.id] || null;
      const regd = !reg.required || (regDate && regDate <= date);
      if (!regd) continue;
      const regSince = reg.required && reg.beforeSpend ? regDate : o.period.from;
      const reqById = Object.fromEntries(o.requirements.map((x) => [x.id, x]));
      const stoppedTracks = new Set();
      for (const r of o.requirements) {
        const def1 = def.requirements.find((x) => x.id === r.id);
        // a reached target is finished, unless it pays a rate on every purchase or has higher tiers
        if ((r.done && !def1.bonus && !def1.tiers) || !r.window || date < r.window.from || date > r.window.to) continue;
        const req = def1;
        if (req.inRates) continue; // the card's own rate already pays this: counting it here would double it
        const track = req.track || o.id;
        if (stoppedTracks.has(track)) continue;
        if (req.requiresReq && reqById[req.requiresReq] && !reqById[req.requiresReq].done) continue;
        if (req.firstOnly && r.spent > 0) continue; // first single tax payment already made
        const since = reg.beforeSpend ? regDate : null, start = startOf(starts, o.id, r.id, r.window.from, r.window.to, since);
        if (start && !start.after(pNorm)) continue; // dated before the starting amount, so it is in there already
        const cards = wallet.filter((c) => reqCounts(req, Object.assign({}, pNorm, { card: c }), registrations));
        if (!cards.length) continue;
        // a card with its own tiers (EveryMile and Visa cards on tax): evaluate each card's own gain when combined with prior spend
        const groups = req.cardTerms ? cards.map((c) => [c]) : [cards];
        for (const group of groups) {
        const gain = req.cardTerms ? sharedTierGain(req, r, pNorm, group[0], history, rules, regSince, registrations, start) : targetGain(req, r, pNorm, history, req.cards || wallet, rules, regSince, registrations, startOf(starts, o.id, r.id + ":bonus", r.window.from, r.window.to, since));
        if (r.done && !gain.units && !gain.miles) continue;
        const t = { promo: o.id, title: o.title, req: r.id, track, spend: r.spend || r.label, rebate: r.rebate || "", spent: r.spent, target: r.target, left: r.left, until: r.window.to, cards: group, gain };
        // a second condition (other spending, for the tax offers) that isn't met yet: the reward isn't certain
        const need = req.needs && reqById[req.needs];
        if (need && !need.done) { gain.needs = { target: need.target, left: need.left }; if (gain.kind === "complete") gain.kind = "share"; }
        out.push(t);
        }
        if (pNorm.amount < r.left) stoppedTracks.add(track); // keep checking higher tier in same track if this purchase crosses this tier
      }
    }
    return out;
  }

  const api = { unitValue, recommend, targetsFor, evaluateCard, buildContext, capStatus, nextReset, periodKey, matches, promoStatus, startOf, startFields, promoHints, settlementChoice, feesFor, predictCredited, creditFor, merchantOfferFor, shopSpent };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CardEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
