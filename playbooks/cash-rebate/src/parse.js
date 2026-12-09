/*
 * Instant, offline reading of a purchase description, e.g.
 *   "¥12,000 dinner in Osaka, Apple Pay"   "HK$800 Wellcome"   "Agoda hotel 2,400 HKD"
 * Returns only what it found; the page fills the rest with defaults or asks Claude.
 * Foreign amounts are converted with APPROX rates (HKD per unit) — rough, labelled as such.
 */
(function (root) {
  const APPROX = { date: "2026-12", JPY: 0.052, CNY: 1.08, KRW: 0.0056, TWD: 0.24, THB: 0.22, MOP: 0.97, SGD: 5.8, USD: 7.78, EUR: 8.4, GBP: 9.9, AUD: 5.1 };

  // currency tokens, checked in order (longer/more specific first)
  const CUR = [
    [/hk\$|hkd|港幣|港元/i, "HKD"], [/nt\$|twd|台幣|新台幣/i, "TWD"], [/us\$|usd|美元|美金/i, "USD"], [/s\$|sgd|新加坡元|新幣/i, "SGD"],
    [/a\$|aud|澳元|澳幣/i, "AUD"], [/rmb|cny|人民幣|￥(?=\s*\d)|元(?!朗)/i, "CNY"], [/jpy|yen|円|日圓|日元/i, "JPY"], [/¥/, "JPY?"],
    [/₩|krw|\bwon\b|韓圜|韓元/i, "KRW"], [/฿|thb|baht|泰銖/i, "THB"], [/mop|澳門幣|葡幣/i, "MOP"], [/€|eur|euro|歐元/i, "EUR"], [/£|gbp|英鎊/i, "GBP"],
  ];
  const PLACES = [
    [/japan|tokyo|osaka|kyoto|fukuoka|sapporo|okinawa|日本|東京|大阪|京都|福岡|北海道|沖繩/i, "JPY"],
    [/korea|seoul|busan|韓國|首爾|釜山/i, "KRW"], [/taiwan|taipei|台灣|台北|台中|高雄/i, "TWD"],
    [/thailand|bangkok|phuket|chiang mai|泰國|曼谷|布吉|清邁/i, "THB"], [/macau|macao|澳門/i, "MOP"],
    [/china|shenzhen|shanghai|beijing|guangzhou|內地|大陸|深圳|上海|北京|廣州|珠海/i, "CNY"], [/singapore|新加坡/i, "SGD"],
    [/\busa?\b|america|new york|los angeles|san francisco|美國|紐約/i, "USD"], [/\buk\b|london|britain|英國|倫敦/i, "GBP"],
    [/paris|france|italy|rome|germany|spain|europe|法國|巴黎|意大利|德國|西班牙|歐洲/i, "EUR"], [/australia|sydney|melbourne|澳洲|悉尼/i, "AUD"],
  ];
  // Merchants: [pattern, canonical name, category, channel?, overseas-registered (charges HKD from abroad)?]
  const MERCHANTS = [
    [/sushiro|壽司郎/i, "Sushiro", "dining"], [/tam ?jai|譚仔/i, "TamJai", "dining"], [/mcdonald|麥當勞/i, "McDonald's", "dining"], [/starbucks|星巴克/i, "Starbucks", "dining"],
    [/maxim|美心/i, "Maxim's", "dining"], [/foodpanda/i, "foodpanda", "dining", "online"], [/keeta/i, "Keeta", "dining", "online"], [/deliveroo/i, "Deliveroo", "dining", "online"],
    [/wellcome|惠康/i, "Wellcome", "supermarket"], [/park ?n ?shop|百佳/i, "ParknShop", "supermarket"], [/aeon|永旺/i, "AEON", "supermarket"], [/yata|一田/i, "YATA", "supermarket"],
    [/city'?super/i, "city'super", "supermarket"], [/\bfusion\b|\btaste\b/i, "Fusion/Taste", "supermarket"], [/759/i, "759 Store", "supermarket"], [/hktv ?mall/i, "HKTVmall", "shopping", "online"],
    [/uniqlo/i, "Uniqlo", "shopping"], [/muji|無印/i, "MUJI", "shopping"], [/ikea/i, "IKEA", "shopping"], [/sephora/i, "Sephora", "shopping"], [/decathlon/i, "Decathlon", "shopping"],
    [/fortress|豐澤/i, "Fortress", "shopping"], [/broadway|百老滙/i, "Broadway", "shopping"], [/mannings|萬寧/i, "Mannings", "shopping"], [/watsons|屈臣氏/i, "Watsons", "shopping"],
    [/apple store|apple\.com/i, "Apple Store", "shopping"], [/taobao|淘寶/i, "Taobao", "shopping", "online", true], [/amazon/i, "Amazon", "shopping", "online", true],
    [/familymart/i, "FamilyMart", "shopping"], [/olive ?young/i, "OLIVE YOUNG", "shopping"], [/\bsuica\b/i, "Suica", "travel"], [/t-?money/i, "Tmoney", "travel"],
    [/agoda/i, "Agoda", "travel", "online", true], [/booking\.com|\bbooking\b/i, "Booking.com", "travel", "online", true], [/airbnb/i, "Airbnb", "travel", "online", true],
    [/trip\.com|攜程/i, "Trip.com", "travel", "online"], [/klook/i, "Klook", "travel", "online"], [/cathay|國泰/i, "Cathay Pacific", "travel"], [/hk ?express|香港快運/i, "HK Express", "travel"],
    [/uber/i, "Uber", "travel", "online", true], [/netflix/i, "Netflix", "shopping", "online", true], [/spotify/i, "Spotify", "shopping", "online", true],
    [/xiaomi|小米/i, "Xiaomi", "shopping"], [/sogo|崇光/i, "SOGO", "shopping"], [/k11/i, "K11", "shopping"],
    [/clp|中電/i, "CLP", "bills"], [/hk ?electric|港燈/i, "HK Electric", "bills"], [/towngas|煤氣/i, "Towngas", "bills"],
  ];
  // Restaurants inside hotels are their own category: HSBC's RYC dining (Visa Signature extra 3X) excludes them.
  const HOTEL = /st\.? ?regis|four seasons|mandarin oriental|landmark mandarin|peninsula|ritz[- ]?carlton|rosewood|grand hyatt|park hyatt|hyatt|conrad|shangri-?la|intercontinental|regent hong kong|\bregent\b|cordis|langham|marriott|\bw hong kong\b|upper house|the murray|hotel icon|eaton hk|harbour grand|sheraton|kerry hotel|the mira|hilton|半島|文華|四季|瑞吉|麗晶|香格里拉|萬豪|朗廷|君悅|酒店/i;
  const STAY = /\bstay\b|room|night|nights|booking|booked|agoda|booking\.com|trip\.com|expedia|hotels\.com|check[- ]?in|住宿|訂房|房間/i;
  const CATS = [
    [/tax|交稅|稅單|稅款/i, "tax"], [/tuition|學費|exam fee|考試費|course fee|cuhk fee/i, "tuition"],
    [/dinner|lunch|breakfast|brunch|restaurant|cafe|café|coffee|bar\b|食飯|晚飯|午餐|早餐|餐廳|茶餐廳|ramen|sushi|izakaya|居酒屋|拉麵|壽司|燒肉|火鍋|dim sum|飲茶|meal|dining/i, "dining"],
    [/supermarket|grocer|超市|買餸/i, "supermarket"],
    [/hotel|flight|air ?ticket|airline|機票|酒店|train|jr pass|taxi|的士|transport|交通/i, "travel"],
    [/insurance|保險|保費|premium/i, "insurance"],
    [/bill|electricity|water|gas bill|broadband|phone bill|電費|水費|差餉|管理費|rent|租/i, "bills"],
    [/shop|shopping|clothes|shoes|bag|cosmetic|skincare|phone|laptop|iphone|ipad|camera|electronics|買衫|購物|電器/i, "shopping"],
  ];

  function amountIn(text) {
    // 1.2萬 / 12k / 12,000.50
    let m = text.match(/(\d+(?:\.\d+)?)\s*萬/);
    if (m) return parseFloat(m[1]) * 10000;
    m = text.match(/(\d+(?:\.\d+)?)\s*k\b/i);
    if (m) return parseFloat(m[1]) * 1000;
    const nums = [...text.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g)].map((x) => parseFloat(x[0].replace(/,/g, "")));
    const big = nums.filter((n) => !(n === 759)); // store name
    return big.length ? Math.max(...big) : null;
  }

  function quickParse(text) {
    const t = String(text || "");
    const out = { found: [] };
    if (!t.trim()) return out;

    // currency + place
    let cur = null;
    for (const [re, c] of CUR) if (re.test(t)) { cur = c; break; }
    let placeCur = null;
    for (const [re, c] of PLACES) if (re.test(t)) { placeCur = c; break; }
    if (cur === "JPY?") cur = placeCur === "CNY" || /taobao|淘寶|天貓|tmall|京東|jd\.com|拼多多/i.test(t) ? "CNY" : placeCur === "TWD" ? "TWD" : "JPY";
    const overseas = !!placeCur;

    // merchant
    let merch = null;
    for (const m of MERCHANTS) if (m[0].test(t)) { merch = m; break; }
    if (merch) { out.merchant = merch[1]; out.category = merch[2]; if (merch[3]) out.channel = merch[3]; out.found.push("merchant"); }

    // channel / payment
    if (/online|網購|網上|\bapp\b|website|\.com\b|e-?shop/i.test(t)) out.channel = "online";
    if (/in ?store|門市|實體/i.test(t)) out.channel = "instore";
    if (/top ?up|增值|充值/i.test(t) && /\bpayme\b|alipay|支付寶|wechat|微信|octopus|八達通|wallet/i.test(t)) out.payment = /octopus|八達通/i.test(t) ? "octopus" : "ewallet_topup";
    else if (/alipay|支付寶|wechat ?pay|微信支付|\bpayme\b/i.test(t)) out.payment = "ewallet";
    else if (/octopus|八達通/i.test(t) && /auto|自動/i.test(t)) out.payment = "octopus";
    else if (/(online|e-?)banking|網上理財|bill ?pay|繳費靈|ppS\b/i.test(t)) out.payment = "billpay";
    else if (/apple ?pay|google ?pay|samsung ?pay|card|碌卡|信用卡/i.test(t)) out.payment = "card";

    // category (merchant wins unless a stronger word appears)
    if (HOTEL.test(t) && !STAY.test(t) && !overseas && !/flight|機票/i.test(t)) { out.category = "hoteldining"; out.found.push("category"); }
    else for (const [re, c] of CATS) if (re.test(t)) { if (!out.category || c === "tax" || c === "tuition" || (c === "dining" && out.category !== "supermarket")) out.category = c; break; }
    if (out.category === "tax" && !out.payment) out.payment = "billpay";

    // amount + currency mode
    const amt = amountIn(t);
    const dcc = /\bdcc\b|charged? (me )?in hkd|pay in hkd|選港幣|港幣結算/i.test(t);
    if (dcc || (cur === "HKD" && overseas && out.channel !== "online")) {
      out.currency = "dcc"; out.region = "overseas";
      if (amt != null) out.amount = amt;
    } else if (cur && cur !== "HKD") {
      out.currency = "fx"; out.region = "overseas"; out.fxCurrency = cur;
      if (amt != null) { out.fxAmount = amt; out.amount = Math.round(amt * APPROX[cur] * 100) / 100; out.approx = true; }
    } else if (!cur && placeCur && amt != null && out.channel !== "online") {
      // "dinner in Osaka 12000" → assume local currency
      out.currency = "fx"; out.region = "overseas"; out.fxCurrency = placeCur; out.fxAmount = amt;
      out.amount = Math.round(amt * APPROX[placeCur] * 100) / 100; out.approx = true; out.assumedCurrency = true;
    } else {
      out.currency = "hkd";
      if (amt != null) out.amount = amt;
      out.region = merch && merch[4] ? "overseas" : overseas ? "overseas" : "hk";
    }
    if (amt != null) out.found.push("amount");
    if (cur || placeCur) out.found.push("currency");
    return out;
  }

  const api = { quickParse, APPROX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuickParse = api;
})(typeof window !== "undefined" ? window : globalThis);
