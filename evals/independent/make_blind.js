// PHASE 1 generator. Written BEFORE reading engine/data. Independent reference model of card terms
// as researched from bank sites (see SOURCES). Produces blind_cases.json (frozen).
const fs = require('fs'), path = require('path');
const R = (x) => Math.round(x * 100) / 100;
const CARDS = ['hsbc-red', 'hsbc-vs', 'citi-pm', 'hs-cuhk'];
const MILE = 0.1;
const RED_DESIG = ['sushiro','tamjai','sephora','bakehouse','decathlon','namco','taito','@cosme','3coins','familymart','olive young','suica','tmoney'];
const lc = (s) => (s || '').toLowerCase();
const isDesig = (p) => RED_DESIG.some(k => lc(p.merchant).includes(k)) && (p.payment || 'card') === 'card';
const pay = (p) => p.payment || 'card';
const isSpecialPay = (p) => ['ewallet_topup', 'octopus'].includes(pay(p)) || (pay(p) === 'billpay');
const mkey = (d) => d.slice(0, 7), ykey = (d) => d.slice(0, 4);
const RYC_MERCH = ['uniqlo', 'mannings', 'sephora', 'sushiro', "maxim's", 'wellcome', 'parknshop'];
function rycCat(p) { // what the RYC programme sees
  if (isSpecialPay(p) || pay(p) === 'ewallet') return null;
  if (p.currency === 'fx' && p.region === 'overseas') return 'overseas';
  if (p.currency !== 'hkd' || p.region !== 'hk') return null;
  if (p.category === 'dining' || p.category === 'supermarket') return 'cat';
  if (RYC_MERCH.some(k => lc(p.merchant).includes(k))) return 'cat';
  return null;
}
function redTier(p) {
  if (isSpecialPay(p) || pay(p) === 'ewallet') return 'base';
  if (isDesig(p)) return 'desig';
  if (p.channel === 'online') return 'online';
  return 'base';
}
function feeRate(card, p) {
  if (p.currency === 'fx') return 0.0195;
  if (p.currency === 'dcc') return card === 'citi-pm' ? 0 : 0.01;       // HKD charged abroad (DCC)
  if (p.currency === 'hkd' && p.region === 'overseas') return card === 'hs-cuhk' ? 0.01 : 0; // overseas-registered online merchant paid in HKD
  return 0;
}
function cycleEnd(d) { const [y, m, dd] = d.split('-').map(Number); return dd >= 2 ? (m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`) : `${y}-${String(m).padStart(2, '0')}-01`; }
function citiEligible(p) { return !(isSpecialPay(p)) && p.category !== 'tax' && pay(p) !== 'ewallet_topup'; }

function ref(card, p, hist, regs) {
  regs = regs || {};
  const A = p.amount, ar = [];
  let units = 0, unitName = card === 'citi-pm' ? 'miles' : (card === 'hs-cuhk' ? '+FUN' : 'RC');
  const date = p.date;
  if (card === 'hsbc-red' || card === 'hsbc-vs') {
    const base = A / 250; ar.push(`base 1X: ${A}/250 = ${R(base)}`);
    units = base;
    const hc = hist.filter(h => h.card === card && mkey(h.date) === mkey(date));
    if (card === 'hsbc-red') {
      const t = redTier(p);
      if (t === 'desig') {
        const used = hc.filter(h => redTier(h) === 'desig').reduce((s, h) => s + h.amount, 0);
        const room = Math.max(0, 1250 - used), hi = Math.min(A, room), lo = A - hi;
        units = hi * 0.08 + lo * 0.004; ar.splice(0, 1, `designated: min(${A}, 1250-${used})=${hi} x 8% + ${lo} x 0.4% = ${R(units)}`);
      } else if (t === 'online') {
        const used = hc.filter(h => redTier(h) === 'online').reduce((s, h) => s + h.amount, 0);
        const room = Math.max(0, 10000 - used), hi = Math.min(A, room), lo = A - hi;
        units = hi * 0.04 + lo * 0.004; ar.splice(0, 1, `online: min(${A}, 10000-${used})=${hi} x 4% + ${lo} x 0.4% = ${R(units)}`);
      }
    }
    const rc = rycCat(p);
    if (rc) {
      const used = hist.filter(h => (h.card === 'hsbc-red' || h.card === 'hsbc-vs') && ykey(h.date) === ykey(date) && rycCat(h)).reduce((s, h) => s + h.amount, 0);
      const room = Math.max(0, 100000 - used), q = Math.min(A, room);
      let extra = 0;
      if (rc === 'overseas') extra += 5;
      if (card === 'hsbc-vs') extra += 3;           // VS exclusive 3X on all RYC categories
      if (extra) { const e = q * extra / 250; units += e; ar.push(`RYC extra ${extra}X on first-100k remaining ${q}: ${q} x ${extra}/250 = ${R(e)}`); }
    }
    if (p.category === 'tuition' && false) {}
  } else if (card === 'hs-cuhk') {
    if (isSpecialPay(p) && p.category !== 'tuition') { units = 0; ar.push('no +FUN (top-up / bill payment)'); }
    else if (p.category === 'tuition') {
      const reg = regs['hs-tuition'] !== undefined;
      units = reg ? Math.floor(A * 0.024) : Math.floor(A / 250);
      ar.push(reg ? `tuition 2.4%: floor(${A} x 0.024) = ${units}` : `unregistered: floor(${A}/250) = ${units}`);
    } else { units = Math.floor(A / 250); ar.push(`floor(${A}/250) = ${units}`); }
  } else { // citi
    if (!citiEligible(p)) { units = 0; ar.push('excluded (tax/bill/top-up/Octopus)'); }
    else {
      const ce = cycleEnd(date);
      const cyc = hist.filter(h => h.card === 'citi-pm' && cycleEnd(h.date) === ce && citiEligible(h)).reduce((s, h) => s + h.amount, 0) + A;
      let per = 8;
      const fxHi = p.currency === 'fx' && !['CNY', 'RMB', 'MOP'].includes(p.fxCurrency);
      if (fxHi) per = cyc >= 20000 ? 3 : 4;
      units = A / per; ar.push(`cycle total ${cyc}; HK$${per}/mile: ${A}/${per} = ${R(units)} miles`);
    }
  }
  const val = card === 'citi-pm' ? units * MILE : units;
  const fr = feeRate(card, p), fee = A * fr;
  ar.push(`fee ${fr * 100}% x ${A} = ${R(fee)}`);
  return { units: R(units), value: R(val), fee: R(fee), net: R(val - fee), arithmetic: ar.join('; ') };
}

const P = (o) => Object.assign({ date: '2026-12-09', currency: 'hkd', fxCurrency: null, region: 'hk', channel: 'instore', category: 'other', merchant: '', payment: 'card' }, o);
const cases = [];
const add = (id, title, purchase, extra) => cases.push(Object.assign({ id, title, purchase: P(purchase), history: [], registrations: {}, notes: [], ambiguous: [] }, extra || {}));
const H = (card, o) => Object.assign(P(o), { card });

// ---- local HKD in store
add('L01', 'HK$800 at Wellcome (supermarket, in store)', { amount: 800, category: 'supermarket', merchant: 'Wellcome' }, { ambiguous: ['Red 2% supermarket tier appears on a cached HSBC compare page but not on current Red page; assumed absent. VS: supermarkets sit in RYC Home category (3X).'] });
add('L02', 'HK$1,000 dinner at Maxim\'s (HK dining, in store)', { amount: 1000, category: 'dining', merchant: "Maxim's" });
add('L03', 'HK$2,000 at Uniqlo (shopping, in store)', { amount: 2000, category: 'shopping', merchant: 'Uniqlo' }, { ambiguous: ['Uniqlo in RYC Shopping list assumed.'] });
add('L04', 'HK$3,000 HKTVmall online', { amount: 3000, channel: 'online', category: 'shopping', merchant: 'HKTVmall' }, { ambiguous: ['HKTVmall RYC membership unknown; assumed not an RYC merchant.'] });
add('L05', 'HK$2,400 Zalora HK online fashion (HK registered)', { amount: 2400, channel: 'online', category: 'shopping', merchant: 'Zalora' });
// ---- overseas foreign currency
add('F01', 'JPY 16,000 (~HK$800) dinner Osaka, in store', { amount: 800, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'dining', merchant: 'Ichiran' }, { ambiguous: ['Red inherits RYC 5X (registration applies to all eligible cards per T&C).'] });
add('F02', 'KRW 200,000 (~HK$1,200) shopping Seoul in store', { amount: 1200, currency: 'fx', fxCurrency: 'KRW', region: 'overseas', category: 'shopping', merchant: 'Lotte' });
add('F03', 'CNY 1,100 (~HK$1,200) dinner Shenzhen in store', { amount: 1200, currency: 'fx', fxCurrency: 'CNY', region: 'overseas', category: 'dining', merchant: 'Haidilao' }, { ambiguous: ['Citi T&C defines foreign-currency tiers as excluding HKD/RMB/MOP, so CNY earns local HK$8/mile.'] });
add('F04', 'THB 5,000 (~HK$1,000) shopping Bangkok', { amount: 1000, currency: 'fx', fxCurrency: 'THB', region: 'overseas', category: 'shopping', merchant: 'Siam Paragon' });
add('F05', 'EUR 400 (~HK$3,600) hotel Paris in store', { amount: 3600, currency: 'fx', fxCurrency: 'EUR', region: 'overseas', category: 'travel', merchant: 'Hotel Lutetia' });
add('F06', 'EUR 200 (~HK$1,800) Zalando online', { amount: 1800, currency: 'fx', fxCurrency: 'EUR', region: 'overseas', channel: 'online', category: 'shopping', merchant: 'Zalando' }, { ambiguous: ['Red 4% applies to online FX (not just HKD) and stacks with RYC 5X: assumed.'] });
add('F07', 'CNY 1,480 (~HK$1,600) Taobao online', { amount: 1600, currency: 'fx', fxCurrency: 'CNY', region: 'overseas', channel: 'online', category: 'shopping', merchant: 'Taobao' }, { ambiguous: ['Red 4% online + RYC 5X mainland stacking assumed; Citi CNY at local rate.'] });
add('F08', 'JPY 10,000 (~HK$500) FamilyMart Japan (Red overseas designated)', { amount: 500, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'shopping', merchant: 'FamilyMart' }, { ambiguous: ['Red 8% overseas designated + RYC 5X stacking assumed.'] });
add('F09', 'EUR 2,800 (~HK$25,000) Rome hotel (Citi >=20k cycle by itself)', { amount: 25000, currency: 'fx', fxCurrency: 'EUR', region: 'overseas', category: 'travel', merchant: 'Hotel Hassler' });
// ---- DCC & HKD at overseas-registered merchants
add('D01', 'Tokyo restaurant terminal charged HK$1,200 (DCC)', { amount: 1200, currency: 'dcc', region: 'overseas', category: 'dining', merchant: 'Tokyo sushi' }, { ambiguous: ['HSBC/HS 1% cross-border HKD fee assumed; Citi 0%. RYC overseas needs foreign currency per user note, so none.'] });
add('D02', 'Paris boutique charged HK$4,000 (DCC)', { amount: 4000, currency: 'dcc', region: 'overseas', category: 'shopping', merchant: 'Galeries Lafayette' }, { ambiguous: ['same as D01'] });
add('D03', 'Agoda hotel HK$2,400 (HKD, overseas-registered, online)', { amount: 2400, currency: 'hkd', region: 'overseas', channel: 'online', category: 'travel', merchant: 'Agoda' }, { ambiguous: ['HSBC 0% cross-border (MoneyHero list excludes HSBC/Citi); Hang Seng 1% since policy change. MoneyHero claims VS earns 3.6% here, but RYC T&C overseas category needs foreign currency: base only assumed.'] });
add('D04', 'Netflix HK$78 (HKD overseas-registered online)', { amount: 78, currency: 'hkd', region: 'overseas', channel: 'online', category: 'other', merchant: 'Netflix' });
add('D05', 'Booking.com HK$6,000 (HKD overseas-registered online)', { amount: 6000, currency: 'hkd', region: 'overseas', channel: 'online', category: 'travel', merchant: 'Booking.com' });
// ---- Red designated
add('R01', 'HK$600 Sushiro (Red designated, first of month)', { amount: 600, category: 'dining', merchant: 'Sushiro' });
add('R02', 'HK$2,000 Sephora in store, no history (over HK$1,250 cap)', { amount: 2000, category: 'shopping', merchant: 'Sephora' });
add('R03', 'HK$600 TamJai with HK$1,000 designated spent this month on Red', { amount: 600, category: 'dining', merchant: 'TamJai SamGor' }, { history: [H('hsbc-red', { date: '2026-12-03', amount: 1000, category: 'dining', merchant: 'Sushiro' })] });
add('R04', 'HK$3,000 online HKTVmall; Red already has HK$9,000 online this month (cap crossed mid-purchase)', { amount: 3000, channel: 'online', category: 'shopping', merchant: 'HKTVmall' }, { history: [H('hsbc-red', { date: '2026-12-02', amount: 9000, channel: 'online', category: 'shopping', merchant: 'Taobao HK' })] });
add('R05', 'HK$800 Sushiro on 5 Dec; 1,250 designated spent 30 Nov (calendar-month reset)', { amount: 800, date: '2026-12-05', category: 'dining', merchant: 'Sushiro' }, { history: [H('hsbc-red', { date: '2026-11-30', amount: 1250, category: 'dining', merchant: 'Sushiro' })] });
// ---- e-wallet etc
add('E01', 'PayMe top-up HK$2,000', { amount: 2000, payment: 'ewallet_topup', category: 'other', merchant: 'PayMe' }, { ambiguous: ['Citi top-up of stored value assumed ineligible; HSBC 0.4% per MoneyHero PayMe note; Hang Seng assumed 0.'] });
add('E02', 'Alipay HK scan payment HK$500 at a shop (card funded)', { amount: 500, payment: 'ewallet', category: 'shopping', merchant: 'Alipay' }, { ambiguous: ['e-wallet payments excluded from Red 4%/8%; base only. Citi treats as local spend.'] });
add('E03', 'WeChat Pay HK top-up HK$1,500', { amount: 1500, payment: 'ewallet_topup', category: 'other', merchant: 'WeChat Pay HK' });
add('E04', 'Octopus automatic add value HK$500', { amount: 500, payment: 'octopus', category: 'other', merchant: 'Octopus' }, { ambiguous: ['HSBC base 0.4% per HSBC Octopus AAVS page; Citi excludes Octopus add value; Hang Seng unknown (assumed 0).'] });
add('E05', 'Bill payment HK$1,800 (utility via PPS/e-bill)', { amount: 1800, payment: 'billpay', category: 'bills', merchant: 'CLP' }, { ambiguous: ['HSBC base on bills assumed; Citi excludes online/utility bills; Hang Seng e-Banking bill pay gets nothing.'] });
add('E06', 'Tax payment HK$30,000', { amount: 30000, payment: 'billpay', category: 'tax', merchant: 'IRD' }, { ambiguous: ['HSBC base on tax assumed; Citi IRD excluded; Hang Seng e-banking pay no reward.'] });
// ---- tuition
add('T01', 'CUHK tuition HK$30,000 via Hang Seng bill pay, registered for 2.4%', { amount: 30000, payment: 'billpay', category: 'tuition', merchant: 'CUHK' }, { registrations: { 'hs-tuition': '2026-09-01' }, ambiguous: ['registration offer id in engine unknown at freeze; checked in phase 2. HSBC base on tuition assumed.'] });
add('T02', 'CUHK tuition HK$30,000 unregistered', { amount: 30000, payment: 'billpay', category: 'tuition', merchant: 'CUHK' }, { ambiguous: ['without registration 2.4% not paid; base 0.4% assumed.'] });
// ---- Citi 20k
add('C01', 'Citi: JPY HK$2,000 with HK$19,000 local already this cycle (reaches 20k)', { amount: 2000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'shopping', merchant: 'Don Quijote' }, { history: [H('citi-pm', { date: '2026-12-05', amount: 19000, category: 'shopping', merchant: 'Apple' })] });
add('C02', 'Citi: JPY HK$2,000 with HK$5,000 local this cycle (below 20k)', { amount: 2000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'shopping', merchant: 'Don Quijote' }, { history: [H('citi-pm', { date: '2026-12-05', amount: 5000, category: 'shopping', merchant: 'Apple' })] });
add('C03', 'Citi cycle boundary: HK$19,500 on 1 Dec belongs to previous cycle (statement day 1)', { amount: 3000, currency: 'fx', fxCurrency: 'KRW', region: 'overseas', category: 'shopping', merchant: 'Olive Young' }, { history: [H('citi-pm', { date: '2026-12-01', amount: 19500, category: 'shopping', merchant: 'Apple' })], ambiguous: ['statementDay=1 interpreted as cycle ending on the 1st; ambiguous if engine reads it as cycle starting on the 1st.'] });
// ---- after 31 Dec 2026
add('A01', 'JPY HK$1,000 on 15 Jan 2027 (RYC 2026 ended)', { amount: 1000, date: '2027-01-15', currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'shopping', merchant: 'Uniqlo Japan' }, { ambiguous: ['2027 RYC programme exists but requires re-registration; user registration is 2026 only.'] });
add('A02', 'HK$1,000 Taobao-like HK online on 15 Jan 2027 (Red online 4% expiry)', { amount: 1000, date: '2027-01-15', channel: 'online', category: 'shopping', merchant: 'HKTVmall' }, { ambiguous: ['Red 4%/8% promo end date uncertain (MoneyHero says 31 Dec 2026); stays 4% if evergreen. Expect 4% (evergreen page without end date).'] });
// ---- small / whole units
add('S01', 'HK$240 Wellcome, Red already had HK$240 earlier on statement (carry)', { amount: 240, category: 'supermarket', merchant: 'Wellcome' }, { history: [H('hsbc-red', { date: '2026-12-03', amount: 240, category: 'supermarket', merchant: 'Wellcome' })], credited: { 'hsbc-red': 1 } });
add('S02', 'HK$490 at 7-Eleven (Hang Seng fraction drop)', { amount: 490, category: 'shopping', merchant: '7-Eleven' }, { credited: { 'hs-cuhk': 1 } });
add('S03', 'HK$240 first purchase (no carry)', { amount: 240, category: 'shopping', merchant: 'Watsons' }, { credited: { 'hsbc-red': 0, 'hsbc-vs': 0, 'hs-cuhk': 0 } });
// ---- RYC cap
add('Y01', 'JPY HK$5,000 but HK$98,000 RYC-eligible already used this year on VS', { amount: 5000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'shopping', merchant: 'Bic Camera' }, { history: [H('hsbc-vs', { date: '2026-07-10', amount: 98000, currency: 'fx', fxCurrency: 'JPY', region: 'overseas', category: 'travel', merchant: 'ANA' })], ambiguous: ['100k cap is per customer, shared by Red and VS.'] });
// ---- merchant offers (period unverified for Dec 2026)
add('M01', 'Mannings HK$1,200 Wednesday 9 Dec 2026, registered', { amount: 1200, category: 'shopping', merchant: 'Mannings' }, { offerAltNote: 'ASSUMING Mon-Sun 5% (cap 300, min accumulated 1,000): extra 60', ambiguous: ['Only found Dec 2025-Feb 2026 terms; no 2026-27 page. Expectation = base only (no verified offer).'] });
add('M02', 'Mannings HK$1,000 on Friday 11 Dec 2026, registered', { amount: 1000, date: '2026-12-11', category: 'shopping', merchant: 'Mannings' }, { offerAltNote: 'if active: +50 Mon-Sun +50 Fri-Sun', ambiguous: ['as M01'] });
add('M03', 'Hang Seng x Fortress HK$8,000 on CUHK card, registered', { amount: 8000, category: 'shopping', merchant: 'Fortress' }, { registrations: { 'hs-fortress': '2026-12-01' }, offerAltNote: 'if active: $280 for 7,000-11,999', ambiguous: ['Latest term found: 1 Jul-31 Aug 2026; expect none.'] });
add('M04', 'Broadway HK$7,000 HSBC, registered', { amount: 7000, category: 'shopping', merchant: 'Broadway' }, { offerAltNote: 'if active (2025-26 terms): 5% = 350', ambiguous: ['Latest found: 1 Dec 2025-28 Feb 2026 / 1 Jul-31 Aug 2026; none verified for Dec 2026.'] });
add('M05', 'Xiaomi (Wilson) HK$3,000 in store', { amount: 3000, category: 'shopping', merchant: 'Xiaomi' }, { ambiguous: ['Wilson T&C promo 1 Sep-30 Nov 2026 -> expired by 9 Dec.'] });
add('M06', 'Hang Seng/HSBC Fortress HK$8,000 not registered', { amount: 8000, category: 'shopping', merchant: 'Fortress' }, { ambiguous: ['HSBC Fortress promo ended 31 May 2026; none expected.'] });

// compute expectations
for (const c of cases) {
  c.expected = {};
  for (const card of CARDS) c.expected[card] = ref(card, c.purchase, c.history, c.registrations);
  let best = null, bn = -1e9;
  for (const card of CARDS) if (c.expected[card].net > bn + 1e-9) { bn = c.expected[card].net; best = card; }
  c.expectedBest = best;
  c.bestTies = CARDS.filter(k => Math.abs(c.expected[k].net - bn) <= 0.05);
}

// ---- description cases
const rng = { JPY: [0.045, 0.058], KRW: [0.0050, 0.0062], CNY: [1.04, 1.20], THB: [0.20, 0.26], EUR: [8.3, 9.6], USD: [7.7, 7.85] };
const D = [];
const d = (text, exp, skip) => D.push({ text, expected: exp, notScored: skip || [] });
d('¥12,000 dinner in Osaka, Apple Pay', { fxAmount: 12000, fxCurrency: 'JPY', currency: 'fx', region: 'overseas', channel: 'instore', category: 'dining', payment: 'card' });
d('HK$800 Wellcome', { amount: 800, currency: 'hkd', region: 'hk', channel: 'instore', category: 'supermarket', merchant: 'Wellcome', payment: 'card' });
d('Agoda hotel 2,400 HKD', { amount: 2400, currency: 'hkd', region: 'overseas', channel: 'online', category: 'travel', merchant: 'Agoda', payment: 'card' });
d('今晚茶餐廳食飯 $186', { amount: 186, currency: 'hkd', region: 'hk', channel: 'instore', category: 'dining', payment: 'card' });
d('淘寶買嘢 ¥350', { fxAmount: 350, fxCurrency: 'CNY', currency: 'fx', region: 'overseas', channel: 'online', category: 'shopping', merchant: 'Taobao', payment: 'card' });
d('Netflix monthly HK$78', { amount: 78, currency: 'hkd', region: 'overseas', channel: 'online', merchant: 'Netflix', payment: 'card' }, ['category']);
d('Sushiro lunch $240', { amount: 240, currency: 'hkd', region: 'hk', channel: 'instore', category: 'dining', merchant: 'Sushiro', payment: 'card' });
d('PayMe 增值 $2000', { amount: 2000, currency: 'hkd', region: 'hk', payment: 'ewallet_topup' }, ['channel', 'category']);
d('Octopus 自動增值 HK$500', { amount: 500, currency: 'hkd', region: 'hk', payment: 'octopus' }, ['channel', 'category']);
d('交稅 HK$18,000', { amount: 18000, currency: 'hkd', region: 'hk', category: 'tax', payment: 'billpay' }, ['channel']);
d('中大學費 HK$30,000', { amount: 30000, currency: 'hkd', region: 'hk', category: 'tuition' }, ['channel', 'payment']);
d('Seoul Olive Young ₩80,000 shopping', { fxAmount: 80000, fxCurrency: 'KRW', currency: 'fx', region: 'overseas', channel: 'instore', category: 'shopping', merchant: 'Olive Young', payment: 'card' });
d('Bangkok massage 3,000 baht', { fxAmount: 3000, fxCurrency: 'THB', currency: 'fx', region: 'overseas', channel: 'instore', payment: 'card' }, ['category']);
d('Tokyo ramen, terminal charged HK$320 in HKD', { amount: 320, currency: 'dcc', region: 'overseas', channel: 'instore', category: 'dining', payment: 'card' });
d('HKTVmall $650 online', { amount: 650, currency: 'hkd', region: 'hk', channel: 'online', merchant: 'HKTVmall', payment: 'card' }, ['category']);
d('WeChat Pay 增值 HK$1,500', { amount: 1500, currency: 'hkd', region: 'hk', payment: 'ewallet_topup' }, ['channel', 'category']);
d('Sephora 買化妝品 HK$2,000', { amount: 2000, currency: 'hkd', region: 'hk', channel: 'instore', category: 'shopping', merchant: 'Sephora', payment: 'card' });
d('Booking.com Kyoto hotel HK$6,000', { amount: 6000, currency: 'hkd', region: 'overseas', channel: 'online', category: 'travel', merchant: 'Booking.com', payment: 'card' });
d('Amazon Japan ¥8,000 online order', { fxAmount: 8000, fxCurrency: 'JPY', currency: 'fx', region: 'overseas', channel: 'online', category: 'shopping', merchant: 'Amazon', payment: 'card' });
d('Paris dinner EUR 180 on card', { fxAmount: 180, fxCurrency: 'EUR', currency: 'fx', region: 'overseas', channel: 'instore', category: 'dining', payment: 'card' });
d('Citi 單 電費 bill payment $900', { amount: 900, currency: 'hkd', region: 'hk', category: 'bills', payment: 'billpay' }, ['channel']);

const out = {
  frozenAt: new Date().toISOString(),
  note: 'PHASE 1 FROZEN. Written before reading engine/data/tests. Do not edit expected values; corrections go in corrections[].',
  corrections: [],
  assumptions: {
    valuation: { RewardCash: 1, 'FUN': 1, mile: 0.1 },
    hsbcBase: 'HK$1 RewardCash per HK$250 (0.4%), exact fractional value used in expectations',
    red: '8% on first HK$1,250/month designated merchants (calendar month), 4% online first HK$10,000/month, otherwise 0.4%; no 4%/8% for e-wallet/top-up/Octopus/bill pay',
    ryc: 'extra 5X (2.0%) allocated to overseas/mainland FX; applies to first HK$100,000/calendar year shared across Red and Visa Signature; VS exclusive extra 3X (1.2%) on all RYC categories; registration applies to Red as well',
    fees: 'FX 1.95% all cards; DCC HKD abroad HSBC 1% HS 1% Citi 0%; HKD at overseas-registered online merchant HSBC 0 HS 1% Citi 0',
    citi: 'HK$8/mile local (also HKD, CNY, MOP); HK$4/mile FX, HK$3 if statement-cycle eligible total >= 20,000; exclusions tax/bills/Octopus/top-up',
    hangSeng: '+FUN HK$1 per full HK$250 per transaction (fraction dropped); tuition 2.4% (registered); no reward on e-banking bill pay / top-ups',
  },
  sources: [
    'https://www.hsbc.com.hk/credit-cards/products/red/ (8% first HKD1,250/month; 4% first HKD10,000 online/month; 0.4% after; designated merchants Sushiro, TamJai, Bakehouse, Decathlon, NAMCO, TAITO, Sephora, @cosme, 3COINS; overseas FamilyMart Japan, Suica, Olive Young, T-money)',
    'https://www.hsbc.com.hk/help? / hsbc.com.hk/redcard footnote: 4%/1% not applicable to e-wallet transactions (MoneyHero mirror of HSBC page)',
    'https://www.hsbc.com.hk/credit-cards/rewards/your-choice/ and redhotoffers.hsbc.com.hk TC_EN_2025_2026_RYC.pdf (5X extra, categories incl. Overseas & Mainland China, first HK$100,000, 1 Jan-31 Dec 2026, odd dollars carried forward by statement)',
    'https://www.hsbc.com.hk/credit-cards/products/visa-signature/ (up to 6X in RYC category + exclusive extra 3X on all RYC categories = 9X 3.6%)',
    'https://www.moneysmart.hk/credit-cards/what-is-the-overseas-transaction-fee-for-hsbc-red-card-ms (FX 1.95%, HKD settled abroad 1%)',
    'https://www.moneyhero.com.hk/zh/credit-card/blog/信用卡跨境港幣交易-手續費-海外註冊商戶一覽 (cross-border HKD fee table: HSBC/Citi not listed; Agoda/Booking examples; Hang Seng 1% levy from policy notice)',
    'https://www.moneyhero.com.hk/zh/credit-card/blog/恒生信用卡優惠-本月-最新優惠-大集合 (Hang Seng: from 2 Oct, 1% fee on HKD transactions at overseas/non-HK-registered merchants; e-banking bill pay no +FUN)',
    'https://www.citibank.com.hk/english/credit-cards/premiermiles-card-tnc/ (HK$8 local, HK$4/HK$3 foreign currency excl. HKD/RMB/MOP, exclusions: IRD, bills, Octopus mention, FPS, insurance)',
    'https://www.moneyhero.com.hk/en/credit-card/products/citi-premiermiles-card (foreign currency fee 1.95%, HK$1,800 annual fee)',
    'https://www.hangseng.com/personal/cards/products/university-affinity/chinese-university-card (2.4% +FUN on tuition/exam fees/local bookstores; base HKD250=$1)',
    'https://www.redhotoffers.hsbc.com.hk/en/latest-offers/red-hot-winter/mannings (Dec 2025-Feb 2026: 5% up to $300 + Fri-Sun 5% up to $150, min HK$1,000)',
    'https://www.redhotoffers.hsbc.com.hk/en/latest-offers/red-hot-winter/broadway (3%/5%/6% tiers 2025-26)',
    'https://www.hangseng.com/cms/emkt/pmo/grp05/p69/eng/index.html (Hang Seng x Fortress 1 Jul-31 Aug 2026: $70 for 3,000-6,999; $280 for 7,000-11,999)',
    'https://www.redhotoffers.hsbc.com.hk/media/114783224/2026-Red-Hot-Shopping-Special-Wilson_Tnc_EN.pdf (Wilson/Xiaomi 1 Sep-30 Nov 2026)',
    'https://www.redhotoffers.hsbc.com.hk/media/107250287/Fortress_TNC_EN.pdf (HSBC x Fortress 1 Mar-31 May 2026)',
  ],
  cards: CARDS,
  cases: cases.map(c => ({ id: c.id, title: c.title, purchase: c.purchase, history: c.history, registrations: c.registrations, expected: c.expected, expectedBest: c.expectedBest, bestTies: c.bestTies, credited: c.credited || null, offerAltNote: c.offerAltNote || null, ambiguous: c.ambiguous })),
  descriptions: D.map(x => ({ text: x.text, expected: x.expected, notScored: x.notScored })),
  fxAmountHKDRanges: rng,
};
fs.writeFileSync(path.join(__dirname, 'blind_cases.json'), JSON.stringify(out, null, 1));
console.log('cases', cases.length, 'descriptions', D.length);
