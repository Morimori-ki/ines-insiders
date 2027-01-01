// Writes app/rates.json: today's mid-market rates, from the open currency-api dataset on npm.
// Usage: node playbooks/leftover-currency/src/update-rates.js
const { execFileSync } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const PKG = "@fawazahmed0/currency-api";
const curl = (...a) => execFileSync("curl", ["-sSfL", ...a], { maxBuffer: 1e8 });

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rates-"));
try {
  const meta = JSON.parse(curl(`https://registry.npmjs.org/${PKG}/latest`));
  curl("-o", path.join(dir, "a.tgz"), meta.dist.tarball);
  execFileSync("tar", ["xzf", "a.tgz", "package/v1/currencies/usd.json"], { cwd: dir });
  const day = JSON.parse(fs.readFileSync(path.join(dir, "package/v1/currencies/usd.json"), "utf8"));
  const per = {};
  for (const c of Intl.supportedValuesOf("currency")) {
    const r = day.usd[c.toLowerCase()];
    // old national currencies are left out: they no longer have a market rate
    if (r > 0 && !/^X|^(ATS|BEF|DEM|ESP|FIM|FRF|GRD|IEP|ITL|LUF|NLG|PTE|CYP|MTL|SIT|SKK|EEK|LVL|LTL|HRK|BGN)$/.test(c)) per[c] = Number(r.toPrecision(7));
  }
  for (const c of ["HKD", "GBP", "JPY", "EUR", "CNY"]) if (!per[c]) throw new Error("no rate for " + c);
  if (per.HKD < 7.7 || per.HKD > 7.9) throw new Error("HKD is outside its 7.75 to 7.85 band: " + per.HKD);
  const out = path.join(__dirname, "../app/rates.json");
  fs.writeFileSync(out, JSON.stringify({ date: day.date, source: "https://www.npmjs.com/package/" + PKG, per }, null, 1) + "\n");
  console.log(`${Object.keys(per).length} rates for ${day.date}`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
