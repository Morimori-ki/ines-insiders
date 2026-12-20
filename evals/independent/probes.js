// Post-hoc exploratory probes (phase 3). NOT part of the frozen blind set; expectations written from bank terms found after phase 2.
const path = require('path'), root = path.resolve(__dirname, '../..');
const E = require(path.join(root, 'playbooks/cash-rebate/src/engine.js'));
const P = require(path.join(root, 'playbooks/cash-rebate/src/parse.js'));
const rules = require(path.join(root, 'playbooks/cash-rebate/data/rules.json'));
const promos = require(path.join(root, 'playbooks/cash-rebate/data/promos.json'));
const W = ['hsbc-red', 'hsbc-vs', 'citi-pm', 'hs-cuhk'];
const S = (reg) => ({ mileValue: 0.1, promos, registrations: reg || {}, statementDay: { 'citi-pm': 1 } });
const show = (title, p, hist, reg, only) => { const r = E.recommend(rules, Object.assign({ date: '2026-12-09' }, p), W, hist || [], S(reg)); console.log('\n## ' + title); for (const x of r) if (!only || only.includes(x.card)) console.log(`  ${x.card.padEnd(9)} units ${x.units} value ${x.value} fee ${x.fee} net ${x.net} credited ${x.credited}${x.credited !== x.units && x.card === 'citi-pm' ? ' (pts ' + x.creditedLines.length + ')' : ''} | ${x.lines.map(l => (l.label || '').slice(0, 40) + '=' + Math.round((l.units || 0) * 100) / 100).join(' + ')}${x.warnings.length ? ' | WARN ' + x.warnings.join('//') : ''}`); };
show('P1 tax paid by CARD online (IRD should earn nothing on HSBC and Citi)', { amount: 10000, channel: 'online', category: 'tax', merchant: 'IRD', payment: 'card' });
show('P2 Cosmed (HK pharmacy) vs Red @cosme designated', { amount: 1000, category: 'shopping', merchant: 'Cosmed' }, [], {}, ['hsbc-red']);
show('P3 Sushiro JAPAN in JPY (Red designated list is Hong Kong only)', { amount: 1000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'dining', merchant: 'Sushiro' }, [], {}, ['hsbc-red']);
show('P3b FamilyMart (Hong Kong) – Red overseas-only designated', { amount: 500, category: 'shopping', merchant: 'FamilyMart' }, [], {}, ['hsbc-red']);
show('P3c FamilyMart Japan region overseas JPY with merchant text "FamilyMart" (what parse.js emits)', { amount: 500, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', merchant: 'FamilyMart' }, [], {}, ['hsbc-red']);
show('P3d Suica top-up JPY merchant "Suica"', { amount: 500, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', merchant: 'Suica', category: 'travel' }, [], {}, ['hsbc-red']);
show('P5 Hang Seng tuition by card Dec 2026 with HK$20,000 tuition in Phase 1 (T&C: $200 per phase)', { amount: 10000, category: 'tuition', merchant: 'CUHK SCS' }, [{ card: 'hs-cuhk', date: '2026-03-05', amount: 20000, category: 'tuition', merchant: 'CUHK SCS' }], { 'hs-tuition-2026': '2026-01-05' }, ['hs-cuhk']);
show('P5b tuition by card, unregistered (T&C PDF lists no registration)', { amount: 10000, category: 'tuition', merchant: 'CUHK SCS' }, [], {}, ['hs-cuhk']);
show('P6 tuition via e-banking bill payment (the only route for Group 1 institutions)', { amount: 10000, category: 'tuition', merchant: 'CUHK', payment: 'billpay' }, [], { 'hs-tuition-2026': '2026-01-05' }, ['hs-cuhk']);
show('P13 2027 RYC with NO registration (rule says earns nothing extra until registered)', { date: '2027-01-15', amount: 1000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'shopping', merchant: 'Bic Camera' }, [], {}, ['hsbc-vs']);
show('P16 bill category online by card (Red excludes bill payments from 4%)', { amount: 1000, channel: 'online', category: 'bills', merchant: 'CLP', payment: 'card' }, [], {}, ['hsbc-red', 'citi-pm']);
show('P17 insurance premium online by card (category other)', { amount: 5000, channel: 'online', category: 'other', merchant: 'AIA insurance', payment: 'card' }, [], {}, ['hsbc-red', 'citi-pm']);
// Citi retroactive threshold
const h = [{ card: 'citi-pm', date: '2026-12-02', amount: 5000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', merchant: 'Bic' }, { card: 'citi-pm', date: '2026-12-04', amount: 16000, merchant: 'Apple' }];
const last = { card: 'citi-pm', date: '2026-12-08', amount: 1000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', merchant: 'Uniqlo JP' };
const pc = E.predictCredited(rules, h.concat([last]), S(), 'citi-pm', '2026-12-01', '2026-12-31');
console.log('\n## P4 Citi retro threshold: cycle total 22,000; T&C -> all 6,000 FX at HK$3 = 2000 miles + 16,000 local at 8 = 2000 miles => 4000. predictCredited:', JSON.stringify({ credited: pc.credited, exact: pc.exact, points: pc.points }));
// statementDay semantics
console.log('\n## statementDay=1 key for 2026-12-01 and 2026-12-02:', E.periodKey('2026-12-01', 'statement', 1), E.periodKey('2026-12-02', 'statement', 1), '| statementDay=15 for 2026-12-15 / 12-16:', E.periodKey('2026-12-15', 'statement', 15), E.periodKey('2026-12-16', 'statement', 15));
// Red cap calendar month
show('P7 Red online 4% cap: HK$9,000 on 30 Nov + 3,000 on 1 Dec (calendar month reset)', { date: '2026-12-01', amount: 3000, channel: 'online', category: 'shopping', merchant: 'HKTVmall' }, [{ card: 'hsbc-red', date: '2026-11-30', amount: 9000, channel: 'online', merchant: 'x' }], {}, ['hsbc-red']);
// unregistered offers
const un = (id, p, hist) => { const r = E.recommend(rules, Object.assign({ date: '2026-12-09' }, p), W, hist || [], S({})); const x = r.find(y => y.card === 'hsbc-red'); console.log('\n## ' + id + ' unregistered: red net ' + x.net + ' offers ' + JSON.stringify(x.merchantOffers.map(o => ({ id: o.id, units: o.units, registered: o.registered, hint: o.hint })))); };
un('Mannings 1,200', { amount: 1200, merchant: 'Mannings', category: 'shopping' });
console.log('\n## Mannings split 600 + 600 (second should earn 5% of cumulative 1,200 = 60) registered:');
{ const r = E.recommend(rules, { date: '2026-12-09', amount: 600, merchant: 'Mannings', category: 'shopping' }, W, [{ card: 'hsbc-red', date: '2026-12-02', amount: 600, merchant: 'Mannings', category: 'shopping' }], S({ 'hsbc-mannings-2026': '2026-12-01' })); const x = r.find(y => y.card === 'hsbc-red'); console.log('  red net', x.net, x.lines.map(l => l.label.slice(0, 20) + '=' + l.units).join(' | ')); }
// parser probes
console.log('\n## PARSER probes');
for (const t of ['淘寶 ¥350', 'Taobao ¥350', '淘寶買嘢 350 RMB', 'bill payment $900', 'Citi 電費 payment $900', 'Octopus 增值 $500', 'HK$ 1.2萬 酒店 Agoda', 'Apple Store online HK$8,000', 'dinner Macau MOP 600', 'Uniqlo 東京 ¥9,000', '$300 Cosmed', 'Zara 3,500 yen', 'SOGO HK$500 Alipay', '¥1,500 7-Eleven Taipei', 'KKday Taiwan NT$2,000 online', 'HK$320 Starbucks DCC Seoul', 'FamilyMart Tokyo ¥800', 'Sushiro Osaka ¥3000', 'HK$3,000 UNIQLO via PayMe'])
  console.log('  ' + t.padEnd(34) + JSON.stringify(P.quickParse(t)));
