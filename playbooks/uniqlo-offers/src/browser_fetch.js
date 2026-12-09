/*
 * Uniqlo HK offers: the two functions the agent runs in the built-in browser (browser_repl) on Ines' Mac.
 *
 * Why the browser: www.uniqlo.com.hk sits behind Akamai bot protection, so fetches from the cloud
 * fail. In a real browser tab on that site, the site's own search API answers normally.
 * Everything here is read-only: no login, no cart, no favourites.
 *
 * Steps (see CLAUDE.md, "Scheduled check"):
 *   1. let tab = await browser.tabs.create("https://www.uniqlo.com.hk/zh_HK/c/sale-women.html");
 *   2. Paste this file. Then:
 *        const F = await uniqloFetch(tab, CONFIG);  // CONFIG = rules.json → "fetch"
 *        console.log(uniqloPack(F));               // compact text, about 40 KB → save as fetched.json
 *   3. node playbooks/uniqlo-offers/src/cli.js candidates fetched.json  → product codes to stock-check
 *   4. const S = await uniqloStock(tab, CODES, CONFIG.sizeCode); console.log(JSON.stringify(S)); → stock.json
 *
 * uniqloFetch output: { fetchedAt, sizeCode, weather: {now, forecast[], situation}, items: [item], errors: [] }
 * uniqloStock output: { "<productCode>": { colours: ["09 黑色", …], stock: <units in her size> } }
 */
async function uniqloFetch(tab, CONFIG) {
  return await tab.page.evaluate(async (CFG) => {
    const errors = [];
    const API = "https://d.uniqlo.com.hk/p";
    function post(path, body) {
      return new Promise((ok, fail) => {
        const x = new XMLHttpRequest();
        x.open("POST", API + path);
        x.setRequestHeader("Content-Type", "application/json;charset=UTF-8"); // without this header the API answers 400
        x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { fail(new Error(path + " " + x.status)); } };
        x.onerror = () => fail(new Error(path + " network"));
        x.send(JSON.stringify(body));
      });
    }
    async function getJson(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); return r.json(); }

    // Listing of one section, only products with her size in online (warehouse) stock
    async function listing(categoryCode, sizeCode) {
      const out = [];
      for (let page = 1; page <= 10; page++) {
        const j = await post("/search/products/by-category", {
          pageInfo: { page, pageSize: 100 }, belongTo: "pc", rank: "overall", priceRange: { low: 0, high: 0 },
          color: [], size: sizeCode ? [sizeCode] : [], identity: [],
          exist: sizeCode ? [{ code: "sizeDesc", items: [sizeCode] }] : [],
          categoryCode, byCateCodeWithLineUp: false, searchFlag: false, description: "", stockFilter: "warehouse",
        });
        if (!j.success) throw new Error(categoryCode + ": " + (j.msg || j.msgCode));
        const r = j.resp[0];
        out.push(...(r.productList || []));
        if (out.length >= (r.productSum || 0) || !(r.productList || []).length) break;
      }
      return out;
    }

    const keep = new RegExp(CFG.keepCategories || ".", "i");
    const cats = (v) => {
      let a;
      if (Array.isArray(v)) a = v;
      else { try { a = JSON.parse(v || "[]"); } catch (e) { a = String(v).replace(/[\[\]"]/g, "").split(","); } }
      // the 4 most specific codes are enough for the warmth rules and keep the output small
      return [...new Set(a.map((x) => String(x).trim()).filter((x) => /^all-/.test(x) && keep.test(x)))].sort((x, y) => y.length - x.length).slice(0, 4);
    };
    const hkDate = (ms) => (ms ? new Date(ms + 8 * 3600e3).toISOString().slice(0, 10) : null);

    const byCode = new Map();
    for (const s of CFG.sections) {
      try {
        for (const p of await listing(s.categoryCode, CFG.sizeCode)) {
          const prev = byCode.get(p.productCode);
          if (prev) { if (!prev.sections.includes(s.id)) prev.sections.push(s.id); continue; }
          byCode.set(p.productCode, {
            productCode: p.productCode,
            code: p.code,
            name: (p.name4enGB || "").trim() || p.name,
            sections: [s.id],
            label: p.label,
            price: p.minPrice,
            was: p.originPrice,
            offerEnds: s.id === "limited" ? hkDate(p.timeLimitedEnd) : null,
            season: p.season4enGB || p.season,
            categories: cats(p.categoryCode),
          });
        }
      } catch (e) { errors.push("listing " + s.categoryCode + ": " + e.message); }
    }

    // Hong Kong Observatory: current reading and 9-day forecast (open data, CORS allowed)
    let weather = null;
    try {
      const HKO = "https://data.weather.gov.hk/weatherAPI/opendata/weather.php?lang=en&dataType=";
      const [now, fnd] = await Promise.all([getJson(HKO + "rhrread"), getJson(HKO + "fnd")]);
      const t = (now.temperature.data || []).find((x) => x.place === "Hong Kong Observatory") || now.temperature.data[0];
      weather = {
        source: "Hong Kong Observatory",
        now: { tempC: t ? t.value : null, at: now.updateTime },
        forecast: (fnd.weatherForecast || []).map((f) => ({
          date: f.forecastDate.replace(/(\d{4})(\d\d)(\d\d)/, "$1-$2-$3"),
          minC: f.forecastMintemp.value, maxC: f.forecastMaxtemp.value, text: f.forecastWeather,
        })),
        situation: fnd.generalSituation,
      };
    } catch (e) { errors.push("weather: " + e.message); }

    return { fetchedAt: new Date().toISOString(), sizeCode: CFG.sizeCode, weather, items: [...byCode.values()], errors };
  }, CONFIG);
}

// Units and colours in her size for each product (8 at a time; stops before browser_repl's 45 s limit)
async function uniqloStock(tab, productCodes, sizeCode) {
  return await tab.page.evaluate(async ({ codes, size }) => {
    const started = Date.now();
    const out = {};
    for (let i = 0; i < codes.length; i += 8) {
      if (Date.now() - started > 33000) { out._stoppedAt = i; break; }
      await Promise.all(codes.slice(i, i + 8).map(async (code) => {
        try {
          const j = await (await fetch("https://d.uniqlo.com.hk/p/product/detail?productCode=" + code + "&distribution=EXPRESS&type=DETAIL")).json();
          const r = j.resp[0];
          const stocks = (r.stockInfo && r.stockInfo.skuStocks) || {};
          const mine = ((r.spuInfo && r.spuInfo.rows) || []).filter((x) => x.sizeNo === size && x.enabledFlag === "Y");
          const inStock = mine.filter((x) => (stocks[x.productId] || 0) > 0);
          out[code] = { colours: inStock.map((x) => x.styleText), stock: inStock.reduce((a, x) => a + stocks[x.productId], 0) };
        } catch (e) { out[code] = { error: String(e.message || e) }; }
      }));
    }
    return out;
  }, { codes: productCodes, size: sizeCode });
}

// Compact form for printing: items become arrays (the CLI reads both forms)
function uniqloPack(F) {
  const K = ["productCode", "code", "name", "sections", "label", "price", "was", "offerEnds", "season", "categories"];
  return JSON.stringify({ ...F, itemKeys: K, items: F.items.map((i) => K.map((k) => i[k])) });
}

if (typeof module !== "undefined") module.exports = { uniqloFetch, uniqloStock, uniqloPack };
