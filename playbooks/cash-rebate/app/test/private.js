#!/usr/bin/env node
// Browser test for "Keep my data private". Run after build.js: node playbooks/cash-rebate/app/test/private.js [screenshot folder]
// Runs the built app and the real Supabase library against a stand-in database in memory. Made-up accounts only: no request
// reaches Supabase. Each browser context is one phone or computer. Needs Playwright.
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const { chromium } = require("playwright");
const docs = path.join(__dirname, "..", "..", "..", "..", "docs"), shots = process.argv[2];
const UID = "00000000-0000-4000-8000-000000000001", EMAIL = "sam.lee@example.com";
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

function makeDb() {
  const rows = new Map(); let tick = 0; const now = () => new Date(1798870000000 + ++tick).toISOString().replace("Z", "123+00:00");
  const db = { rows, fail: null, put: (p, data) => rows.set(p, { user_id: UID, app: "cash-rebate", path: p, data, updated_at: now() }), on: null };
  const match = (q) => [...rows.values()].filter((r) => [...q].every(([k, v]) => {
    if (["select", "order", "offset", "limit", "columns", "on_conflict"].includes(k)) return true;
    let m;
    if ((m = v.match(/^eq\.(.*)$/))) return String(r[k]) === m[1];
    if ((m = v.match(/^neq\.(.*)$/))) return String(r[k]) !== m[1];
    if ((m = v.match(/^not\.like\.(.*)%$/))) return !r[k].startsWith(m[1]);
    throw new Error("the stand-in doesn't know " + k + "=" + v);
  }));
  db.handle = async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method(), send = (status, body) => route.fulfill({ status, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" }, body: body === undefined ? "" : JSON.stringify(body) });
    if (m === "OPTIONS") return send(200, {});
    if (u.pathname.startsWith("/auth/v1/logout")) return send(204);
    if (u.pathname.startsWith("/auth/v1/")) {
      const user = { id: UID, aud: "authenticated", role: "authenticated", email: EMAIL, app_metadata: {}, user_metadata: {}, created_at: "2027-01-01T00:00:00Z" }, exp = Math.floor(Date.now() / 1000) + 3600;
      return send(200, u.pathname.endsWith("/user") ? user : { access_token: b64u({ alg: "HS256", typ: "JWT" }) + "." + b64u({ sub: UID, exp, role: "authenticated" }) + ".c2ln", token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user });
    }
    if (!u.pathname.startsWith("/rest/v1/ines_docs")) return send(404, {});
    if (db.fail && db.fail(m, u, req.postData())) return send(503, { message: "down" });
    const body = req.postData() && JSON.parse(req.postData());
    if (m === "GET") { const o = +(u.searchParams.get("offset") || 0), l = +(u.searchParams.get("limit") || 1e9); return send(200, match(u.searchParams).sort((a, b) => (a.path < b.path ? -1 : 1)).slice(o, o + l)); }
    if (m === "DELETE") { for (const r of match(u.searchParams)) rows.delete(r.path); return send(204); }
    if (m === "PATCH") { for (const r of match(u.searchParams)) { r.data = body.data; r.updated_at = now(); } if (db.on) db.on(m); return send(204); }
    if (m === "POST") { if (rows.has(body.path) && !(req.headers().prefer || "").includes("merge-duplicates")) return send(409, { code: "23505", message: "duplicate" }); db.put(body.path, body.data); return send(201); }
  };
  return db;
}
const tx = (n) => ({ id: "t" + n, amount: 100 + n, merchant: "Secretshop" + n, category: "dining", date: "2027-01-0" + (1 + n % 2), card: "hsbc_red", region: "hk", channel: "instore", currency: "hkd", source: "manual", logged: "2027-01-01T04:00:00Z" });
const TRIP = { id: "trip1", name: "Secrettrip", from: "2027-01-01", to: "2027-01-01" }; // t1 is put in by hand: 2 January isn't one of its days
const seed = (db, n = 12) => { db.put("me/profile", { wallet: ["hsbc_red"], settings: { note: "Secretsetting", trips: [TRIP] }, registrations: {}, cardRequests: [{ name: "AEON", requested: "2027-01-02" }], customOffers: [] }); db.put("me/merchants", { cats: { secretshop1: "dining" } }); for (let i = 0; i < n; i++) db.put("me/profile/tx/t" + i, i === 1 ? Object.assign(tx(1), { trip: "trip1" }) : tx(i)); };
const isPriv = (p) => p !== "me/private" && !/^me\/(usage|feedback)\//.test(p);
const priv = (db) => [...db.rows.values()].filter((r) => isPriv(r.path)), allSealed = (db) => priv(db).every((r) => r.data.sealed === 1), noneSealed = (db) => priv(db).every((r) => !r.data.sealed);
const leaks = (db) => /Secret|"trips?"|"from"/i.test(JSON.stringify([...db.rows.values()].map((r) => r.data)));
const plainOf = (db) => Object.fromEntries([...db.rows].filter(([p]) => isPriv(p)).map(([p, r]) => [p, r.data]));
const until = async (f, what) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error("waited too long: " + what); };

(async () => {
  const types = { ".html": "text/html", ".js": "text/javascript", ".webmanifest": "application/json", ".png": "image/png" };
  const server = http.createServer((q, s) => { const f = path.join(docs, decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/, "/index.html")); if (!f.startsWith(docs) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": types[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f)); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const home = "http://localhost:" + server.address().port, browser = await chromium.launch(), errors = [];
  async function device(db, { app = "cash-rebate", width = 390, dark = false, at } = {}) {
    const c = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: shots ? 2 : 1, colorScheme: dark ? "dark" : "light", serviceWorkers: "block", ignoreHTTPSErrors: true });
    await c.route(/supabase\.co/, db.handle); await c.routeWebSocket(/supabase\.co/, () => {});
    if (!shots) await c.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    const p = await c.newPage(); p.on("pageerror", (e) => { if (!/reading 'update'/.test(e.message)) errors.push(e.message); }); p.ctx = c; // service workers are blocked here, so register() gives nothing to update
    if (at) await p.clock.setFixedTime(new Date(at)); await p.goto(home + "/" + app + "/"); return p;
  }
  const signIn = async (p) => { await p.fill("#crEmail", EMAIL); await p.fill("#crPw", "made-up-one"); await p.click("#crGo"); await p.waitForFunction(() => document.getElementById("crGate").hidden); };
  const settings = (p) => p.evaluate(() => { location.hash = "settings"; });
  const wake = (p) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); // what coming back to the app does
  const heading = (p, t) => p.waitForFunction((t) => { const h = document.querySelector("#crPriv h3"); return h && h.textContent === t; }, t, { timeout: 8000 });
  const cached = (p, app = "cr") => p.evaluate((k) => JSON.parse(localStorage.getItem(k)) || {}, app + "-cache-v1");
  const log = (p, id, app = "cr") => p.evaluate(async (t) => { const db = await window.claude.use("db"); await db.doc("me/profile/tx/" + t.id).set(t); }, Object.assign(tx(1), { id, merchant: "Secretnew" }));
  const turnOn = async (p) => { await settings(p); await heading(p, "Keep your data private"); await p.click('[data-do="on"]'); const code = (await p.textContent("#crPrivGate .crCode")).trim(); await p.check("#crSaved"); await p.click("#crPrivGate .primary"); await p.waitForSelector("#crPrivGate", { state: "detached" }); return code; };
  const snap = async (p, n) => { if (!shots) return; await p.waitForTimeout(250); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(o <= 0, n + " scrolls sideways"); await p.screenshot({ path: path.join(shots, n + ".png") }); };
  const tests = {
    async "turning it on seals everything already saved, and only then"() {
      const db = makeDb(); seed(db); const a = await device(db); await signIn(a); await until(async () => (await cached(a))["me/profile/tx/t3"], "load");
      assert(noneSealed(db) && !db.rows.has("me/private"), "off by default"); const before = JSON.stringify(await cached(a));
      await settings(a); await heading(a, "Keep your data private"); await snap(a, "off");
      await a.click('[data-do="on"]'); await snap(a, "code"); await a.click("#crPrivGate .primary"); assert.match(await a.textContent("#crPrivGate .crErr"), /tick the box/); assert(noneSealed(db));
      await a.click("#crPrivGate [data-x]"); assert(!db.rows.has("me/private"), "cancel changes nothing");
      const code = await turnOn(a); await heading(a, "Your data is private"); assert(allSealed(db)); assert(!leaks(db)); assert.equal(code.length, 24);
      assert(!JSON.stringify([...db.rows.values()]).includes(code), "the code is never sent");
      assert.equal(JSON.stringify(await cached(a)), before, "the device still has the same data");
      await a.click('[data-do="see"]'); assert.equal((await a.textContent("#crPriv .crCode")).trim(), code); await a.locator("#crPriv").scrollIntoViewIfNeeded(); await snap(a, "on");
      await log(a, "new1"); await until(() => db.rows.has("me/profile/tx/new1"), "log"); assert(allSealed(db) && !leaks(db), "new purchases are sealed");
      await a.evaluate(async () => (await window.claude.use("db")).doc("me/profile/tx/t0").delete()); await until(() => !db.rows.has("me/profile/tx/t0"), "delete");
      // signing out and in again on the same device doesn't ask
      await a.click("#crSignOut"); await a.waitForSelector("#crEmail"); assert.deepEqual(await cached(a), {}); await signIn(a); await until(async () => (await cached(a))["me/profile/tx/new1"], "reload"); assert.equal(await a.locator("#crPrivGate").count(), 0);
    },
    async "a trip works the same with private data on, here and on a new device"() {
      const db = makeDb(); seed(db); const a = await device(db, { at: "2027-01-02T12:00:00+08:00" }); await signIn(a); await until(async () => (await cached(a))["me/profile/tx/t3"], "load");
      const trip = async (p) => { await p.evaluate(() => { location.hash = ""; }); if (!(await p.$(".mtrips"))) await p.click("[data-exopen]"); await p.waitForSelector(".mtrips [data-trip]"); return (await p.textContent(".mtrips [data-trip]")).trim(); };
      const open = await trip(a); assert.match(open, /Secrettrip/); assert.match(open, /731/); // t0, t2, t4, t6, t8 and t10 by date, t1 by hand
      const code = await turnOn(a); await heading(a, "Your data is private"); assert(allSealed(db) && !leaks(db), "the trip's name and dates are sealed"); assert.equal(await trip(a), open);
      const b = await device(db, { at: "2027-01-02T12:00:00+08:00" }); await signIn(b); await b.fill("#crCodeIn", code); await b.click("#crPrivGate .primary"); await b.waitForSelector("#crPrivGate", { state: "detached" }); assert.equal(await trip(b), open);
    },
    async "a new device asks once, and refuses a wrong code"() {
      const db = makeDb(); seed(db); const a = await device(db); await signIn(a); const code = await turnOn(a); await heading(a, "Your data is private");
      const b = await device(db, { width: 320, dark: true }); await signIn(b); await b.waitForSelector("#crCodeIn"); assert.deepEqual(await cached(b), {});
      await b.fill("#crCodeIn", "K7QM 1111"); await b.click("#crPrivGate .primary"); await b.waitForFunction(() => /doesn’t match/.test(document.getElementById("crCodeErr").textContent)); await b.click("[data-lost]"); await snap(b, "enter-dark-320");
      await b.fill("#crCodeIn", code.toLowerCase().replace(/0/g, "o").replace(/1/g, "l").replace(/(.{4})/g, "$1-")); await b.click("#crPrivGate .primary"); await b.waitForSelector("#crPrivGate", { state: "detached" });
      await until(async () => (await cached(b))["me/profile/tx/t5"], "opened"); assert.equal((await cached(b))["me/profile/tx/t5"].merchant, "Secretshop5");
      await b.reload(); await b.waitForFunction(() => document.getElementById("account").textContent.includes("sam.lee")); await b.waitForTimeout(300); assert.equal(await b.locator("#crPrivGate").count(), 0, "only once");
    },
    async "another device's offline purchases wait for the code and are never sent readable"() {
      const db = makeDb(); seed(db); const a = await device(db), b = await device(db); await signIn(a); await signIn(b); await until(async () => (await cached(b))["me/profile/tx/t3"], "b");
      await b.ctx.setOffline(true); await log(b, "off1"); const code = await turnOn(a); await heading(a, "Your data is private");
      await b.ctx.setOffline(false); await b.waitForSelector("#crCodeIn"); assert(!db.rows.has("me/profile/tx/off1")); assert(!leaks(db));
      await b.fill("#crCodeIn", code); await b.click("#crPrivGate .primary"); await until(() => db.rows.has("me/profile/tx/off1"), "sent"); assert(allSealed(db) && !leaks(db));
      await wake(a); await until(async () => (await cached(a))["me/profile/tx/off1"], "a sees it");
    },
    async "interrupted halfway, it carries on at the next open; a readable row from an old copy is sealed"() {
      const db = makeDb(); seed(db, 20); const a = await device(db); await signIn(a); let n = 0; db.fail = (m) => m === "PATCH" && ++n > 7;
      await turnOn(a); await heading(a, "Making your data private"); await snap(a, "stopped"); assert(!allSealed(db) && !noneSealed(db)); assert.equal((await cached(a))["me/profile/tx/t19"].merchant, "Secretshop19");
      db.fail = null; await a.reload(); await until(() => allSealed(db), "carried on"); await settings(a); await heading(a, "Your data is private"); assert.equal(Object.keys(await cached(a)).length, 22);
      db.put("me/profile/tx/old1", Object.assign(tx(2), { id: "old1" })); await wake(a); await until(() => allSealed(db), "old copy's row");
      // an older copy reads a sealed profile as an empty one: saving over it must not lose the cards
      db.put("me/profile", { wallet: [], settings: {}, registrations: {}, cardRequests: [], customOffers: [] }); await wake(a); await until(() => allSealed(db), "old copy's profile"); await a.reload(); await until(async () => (await cached(a))["me/profile"], "profile"); assert.deepEqual((await cached(a))["me/profile"].wallet, ["hsbc_red"]);
    },
    async "a purchase edited on another device while switching isn't lost"() {
      const db = makeDb(); seed(db); const a = await device(db); await signIn(a); let done = false;
      db.on = () => { if (done) return; done = true; db.put("me/profile/tx/t9", Object.assign(tx(9), { amount: 777 })); };
      await turnOn(a); await heading(a, "Your data is private"); db.on = null; await wake(a); await until(async () => (await cached(a))["me/profile/tx/t9"].amount === 777, "the edit won"); assert(allSealed(db));
    },
    async "turning it off gives back exactly the same data, and turning it on again makes a new code"() {
      const db = makeDb(); seed(db); const was = plainOf(db), a = await device(db); await signIn(a); const c1 = await turnOn(a); await heading(a, "Your data is private");
      await a.click('[data-do="off"]'); await snap(a, "turn-off"); await a.click("#crAsk .link"); assert(allSealed(db));
      let n = 0; db.fail = (m, u) => m === "PATCH" && !u.search.includes("me%2Fprivate") && ++n > 4; await a.click('[data-do="off"]'); await a.click("#crAsk [data-go]"); await heading(a, "Turning off private data"); db.fail = null;
      await a.click('[data-do="again"]'); await heading(a, "Keep your data private"); assert(noneSealed(db) && !db.rows.has("me/private")); assert.deepEqual(plainOf(db), was);
      const b = await device(db); await signIn(b); await until(async () => (await cached(b))["me/profile/tx/t1"], "no code needed"); assert.equal(await b.locator("#crPrivGate").count(), 0);
      const c2 = await turnOn(a); assert.notEqual(c1, c2); await heading(a, "Your data is private"); await wake(b); await b.waitForSelector("#crCodeIn");
    },
    async "with no code anywhere, deleting starts again on the same account"() {
      const db = makeDb(); seed(db); db.put("me/usage/2027-01-02-x", { day: "2027-01-02", open: 1 }); const a = await device(db); await signIn(a); await turnOn(a); await heading(a, "Your data is private");
      const b = await device(db); await signIn(b); await b.click("[data-lost]"); await b.click("[data-again]"); await b.click("#crAsk [data-go]"); await until(() => priv(db).length === 0 && !db.rows.has("me/private"), "deleted"); assert(db.rows.has("me/usage/2027-01-02-x"));
      await b.waitForFunction(() => document.getElementById("account").textContent.includes("sam.lee")); assert.equal(await b.locator("#crPrivGate").count(), 0);
    },
    async "offline: it can't be switched on, and the app still opens"() {
      const db = makeDb(); seed(db); const a = await device(db); await signIn(a); await settings(a); await heading(a, "Keep your data private"); await a.ctx.setOffline(true); await a.click('[data-do="on"]'); assert.match(await a.textContent("#crPriv .crErr"), /Connect to the internet/); assert(!db.rows.has("me/private"));
    },
    async "a very long statement check still fits"() {
      const db = makeDb(); seed(db, 2); const big = { id: "r1", lines: Array.from({ length: 900 }, (_, i) => Object.assign(tx(i), { amount: i * 1.37 })) }; while (JSON.stringify(big).length > 99000) big.lines.pop(); db.put("me/profile/recon/r1", big);
      const a = await device(db); await signIn(a); await turnOn(a); await heading(a, "Your data is private"); assert(allSealed(db)); assert(JSON.stringify(db.rows.get("me/profile/recon/r1").data).length < 99000); await a.reload(); await until(async () => (await cached(a))["me/profile/recon/r1"], "load"); assert.deepEqual((await cached(a))["me/profile/recon/r1"], big);
    },
    async "the friends' sign-up offers it, off by default"() {
      const db = makeDb(), a = await device(db, { app: "friends" }); await a.click("#crSwap"); assert(!(await a.isChecked("#crWantBox"))); await a.fill("#crCode", "TEST1234"); await snap(a, "friends-sign-up"); await a.check("#crWantBox"); await a.fill("#crEmail", EMAIL); await a.fill("#crPw", "made-up-one"); await a.click("#crGo"); await a.waitForSelector("#crSaved"); await snap(a, "friends-code");
      await a.click("#crPrivGate [data-x]"); await settings(a); await heading(a, "Keep your data private"); await snap(a, "friends-off"); assert(!db.rows.has("me/private"), "changed their mind");
    },
    async "the choice at sign-up"() {
      const db = makeDb(), a = await device(db); await a.click("#crSwap"); assert(!(await a.isChecked("#crWantBox")), "off by default"); await snap(a, "sign-up"); await a.check("#crWantBox"); await a.fill("#crEmail", EMAIL); await a.fill("#crPw", "made-up-one"); await a.click("#crGo");
      await a.waitForSelector("#crSaved"); assert.match(await a.textContent("#crPrivGate [data-x]"), /Continue without this/); await a.check("#crSaved"); await a.click("#crPrivGate .primary"); await until(() => db.rows.has("me/private"), "on"); await log(a, "first"); await until(() => db.rows.has("me/profile/tx/first"), "first"); assert(allSealed(db) && !leaks(db));
    },
    async "the friends' app: readable until it's turned on; then card requests, log times and usage stay readable, and nothing else"() {
      const db = makeDb(); seed(db); db.put("me/profile/tx/st", Object.assign(tx(3), { id: "st", source: "statement" })); db.rows.get("me/profile/tx/t2").data.edited = "2027-01-02T01:00:00Z"; const a = await device(db, { app: "friends" }); await signIn(a); await settings(a); await until(async () => (await cached(a, "crf"))["me/profile/tx/t3"], "load"); await log(a, "f1"); await until(() => db.rows.has("me/profile/tx/f1"), "log"); assert(noneSealed(db)); await a.ctx.close();
      const b = await device(db, { app: "friends" }); await signIn(b); await turnOn(b); await heading(b, "Your data is private"); const pr = db.rows.get("me/profile").data;
      assert(pr.sealed && pr.cardRequests[0].name === "AEON"); const shown = (p) => Object.keys(db.rows.get(p).data).filter((k) => !["sealed", "key", "iv", "ct"].includes(k)).sort().join(); assert.equal(shown("me/profile"), "cardRequests"); assert.equal(shown("me/profile/tx/t1"), "logged,source"); assert.equal(shown("me/profile/tx/t2"), "edited,logged,source"); assert.equal(shown("me/profile/tx/st"), ""); assert.equal(shown("me/merchants"), "");
      if (process.env.ROWS) fs.writeFileSync(process.env.ROWS, JSON.stringify([...db.rows.values()]));
      await b.locator("#crPriv").scrollIntoViewIfNeeded(); await b.click("#crPriv summary"); await snap(b, "friends-on"); assert(allSealed(db) && !leaks(db)); await until(() => [...db.rows.keys()].some((p) => p.startsWith("me/usage/")), "usage"); assert([...db.rows.values()].filter((r) => r.path.startsWith("me/usage/")).every((r) => !r.data.sealed));
    },
  };
  let bad = 0;
  const only = process.env.ONLY, list = Object.entries(tests).filter(([n]) => !only || n.includes(only));
  await Promise.all([0, 1, 2].map(async (w) => { for (let i = w; i < list.length; i += 3) { const [n, f] = list[i]; try { await f(); console.log("ok    " + n); } catch (e) { bad++; console.log("FAIL  " + n + "\n      " + String(e.stack).split("\n").slice(0, 6).join("\n      ")); } } }));
  if (errors.length) { bad++; console.log("page errors:", [...new Set(errors)]); }
  await browser.close(); server.close(); console.log(bad ? bad + " failed" : list.length + " passed"); process.exit(bad ? 1 : 0);
})();
