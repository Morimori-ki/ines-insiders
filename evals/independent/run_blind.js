// PHASE 2 runner. Runs blind_cases.json (frozen) through the engine and quickParse and compares.
// Usage: node evals/independent/run_blind.js [--json]
const path = require('path'), fs = require('fs');
const root = path.resolve(__dirname, '../..');
const E = require(path.join(root, 'agents/01-card-rebate/src/engine.js'));
const P = require(path.join(root, 'agents/01-card-rebate/src/parse.js'));
const rules = require(path.join(root, 'agents/01-card-rebate/data/rules.json'));
const promos = require(path.join(root, 'agents/01-card-rebate/data/promos.json'));
const B = JSON.parse(fs.readFileSync(path.join(__dirname, 'blind_cases.json'), 'utf8'));
const TOL = 0.05, WALLET = ['hsbc-red', 'hsbc-vs', 'citi-pm', 'hs-cuhk'];
const UNIT = { 'hsbc-red': 1, 'hsbc-vs': 1, 'hs-cuhk': 1, 'citi-pm': 0.1 };
// My frozen cases name registrations generically; map them to the engine's offer ids (registered before purchase).
const REG = { M01: { 'hsbc-mannings-2026': '2026-12-01' }, M02: { 'hsbc-mannings-2026': '2026-12-01' }, M03: { 'hs-fortress-2026': '2026-12-01' }, M04: { 'hsbc-broadway-2026': '2026-12-01' }, T01: { 'hs-tuition-2026': '2026-01-05' } };
const settings0 = (id) => ({ mileValue: 0.1, promos, registrations: REG[id] || {}, statementDay: { 'citi-pm': 1 } });
const rows = [], diffs = [];
let bestOk = 0, bestTieOk = 0, netOk = 0, netTot = 0, valOk = 0, feeOk = 0;
for (const c of B.cases) {
  const res = E.recommend(rules, c.purchase, WALLET, c.history, settings0(c.id));
  const by = Object.fromEntries(res.map(r => [r.card, r]));
  // Hang Seng drops fractions: compare my whole-unit expectation to what the bank credits (credited + merchant-offer value).
  const eff = (r) => {
    let units = r.units, value = r.value;
    if (r.card === 'hs-cuhk') { const mo = r.lines.filter(l => l.merchantOffer).reduce((s, l) => s + (l.units || 0) + (l.hkd || 0), 0); units = r.credited + mo; value = units; }
    return { units, value, fee: r.fee, net: Math.round((value - r.fee) * 100) / 100 };
  };
  const bestEng = res[0].card;
  const ok = bestEng === c.expectedBest, tie = c.bestTies.includes(bestEng);
  if (ok) bestOk++; if (tie) bestTieOk++;
  if (!tie) diffs.push({ id: c.id, card: '(best)', field: 'best', expected: c.expectedBest + ' ties=' + c.bestTies.join('/'), engine: bestEng, diff: '' });
  for (const k of WALLET) {
    const e = c.expected[k], g = eff(by[k]);
    netTot++;
    const dn = g.net - e.net, dv = g.value - e.value, df = g.fee - e.fee;
    if (Math.abs(dn) <= TOL) netOk++;
    if (Math.abs(dv) <= TOL) valOk++;
    if (Math.abs(df) <= TOL) feeOk++;
    if (Math.abs(dn) > TOL || Math.abs(dv) > TOL || Math.abs(df) > TOL)
      diffs.push({ id: c.id, card: k, field: 'net', expected: `value ${e.value} fee ${e.fee} net ${e.net}`, engine: `value ${g.value} fee ${g.fee} net ${g.net}`, diff: Math.round(dn * 100) / 100, engineLines: by[k].lines.map(l => `${l.label}${l.spend != null ? ' [' + Math.round(l.spend) + ']' : ''}=${Math.round((l.units || 0) * 100) / 100}`).join(' | '), warnings: by[k].warnings, feeLines: by[k].feeLines.map(f => f.label + ' ' + f.amount).join(' | ') });
  }
  if (c.credited) for (const [k, v] of Object.entries(c.credited)) {
    // credited for this purchase alone
    if (Math.abs(by[k].credited - v) > 1e-9) diffs.push({ id: c.id, card: k, field: 'credited', expected: v, engine: by[k].credited, diff: by[k].credited - v });
  }
  rows.push({ id: c.id, expectedBest: c.expectedBest, engineBest: bestEng, ok });
}
// predictCredited smoke test for HSBC carry (S01)
const s01 = B.cases.find(c => c.id === 'S01');
const pc = E.predictCredited(rules, s01.history.concat([Object.assign({}, s01.purchase, { card: 'hsbc-red' })]), settings0('S01'), 'hsbc-red', '2026-12-01', '2026-12-31');
// ---- descriptions
let fOk = 0, fTot = 0, dOk = 0; const dd = [];
for (const d of B.descriptions) {
  const g = P.quickParse(d.text); const bad = [];
  for (const [f, v] of Object.entries(d.expected)) {
    if (d.notScored.includes(f)) continue; fTot++;
    let good;
    if (f === 'merchant') good = (g.merchant || '').toLowerCase().includes(String(v).toLowerCase().split('.')[0]);
    else if (f === 'amount' && d.expected.currency === 'fx') { const r = B.fxAmountHKDRanges[d.expected.fxCurrency]; good = g.amount != null && g.amount >= d.expected.fxAmount * r[0] && g.amount <= d.expected.fxAmount * r[1]; }
    else if (f === 'channel') good = (g.channel || 'instore') === v;   // page fills defaults (engine DEFAULTS)
    else if (f === 'payment') good = (g.payment || 'card') === v;
    else good = g[f] === v;
    if (good) fOk++; else bad.push(`${f}: expected ${v} got ${g[f]}`);
  }
  if (d.expected.fxAmount != null && d.expected.amount == null) { /* amount range check */ const r = B.fxAmountHKDRanges[d.expected.fxCurrency]; if (r) { fTot++; if (g.amount != null && g.amount >= d.expected.fxAmount * r[0] && g.amount <= d.expected.fxAmount * r[1]) fOk++; else bad.push(`amount(HKD est): got ${g.amount}`); } }
  if (!bad.length) dOk++; dd.push({ text: d.text, bad });
}
const summary = { frozenAt: B.frozenAt, cases: B.cases.length, bestExact: bestOk, bestOrTie: bestTieOk, netWithinTol: netOk, netTotal: netTot, valueWithinTol: valOk, feeWithinTol: feeOk, descFields: `${fOk}/${fTot}`, descFullyCorrect: `${dOk}/${B.descriptions.length}`, predictCreditedS01: { credited: pc.credited, exact: pc.exact } };
// classification of every disagreement (phase 3), see classification.json
let cls = {}; try { cls = require('./classification.json'); } catch (e) {}
const counts = {};
for (const d of diffs) { const k = d.id + '|' + d.card; d.class = (cls[k] || {}).class || 'UNCLASSIFIED'; counts[d.class] = (counts[d.class] || 0) + 1; }
summary.disagreementsByClass = counts;
if (process.argv.includes('--json')) console.log(JSON.stringify({ summary, diffs, descDiffs: dd.filter(x => x.bad.length) }, null, 1));
else {
  console.log('SUMMARY', JSON.stringify(summary));
  for (const d of diffs) console.log(`[${d.class}] ${d.id} ${d.card} ${d.field}: expected ${d.expected} | engine ${d.engine} | diff ${d.diff}${d.engineLines ? '\n     lines: ' + d.engineLines : ''}${d.feeLines ? '\n     fees: ' + d.feeLines : ''}${d.warnings && d.warnings.length ? '\n     warn: ' + d.warnings.join(' // ') : ''}`);
  console.log('\nDESCRIPTIONS'); for (const x of dd) console.log((x.bad.length ? 'FAIL ' : 'ok   ') + x.text + (x.bad.length ? '  -> ' + x.bad.join('; ') : ''));
}
