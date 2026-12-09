/*
 * Cash Rebate app runtime. Stands in for the Claude page runtime (window.claude), so the same UI runs as a
 * web app and as an app installed on the phone.
 *
 * Storage:
 *   - Synced: Ines' own Supabase project (config.js). Email + password sign-in. Every row is locked to her
 *     user by Row Level Security (supabase/schema.sql), so without her session nothing can be read.
 *   - On this device only: if config.js is empty, or she taps "Use on this device only".
 * Either way a copy is kept on the device, so the app opens and logs purchases offline; changes made
 * offline are sent when the connection is back.
 */
(function () {
  const CFG = window.CR_CONFIG || {};
  const APP = "cash-rebate";
  const K_CACHE = "cr-cache-v1", K_OUT = "cr-outbox-v1", K_MODE = "cr-mode-v1";
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
    del(k) { try { localStorage.removeItem(k); } catch (_) {} },
  };
  const hasCloud = !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase);
  const sb = hasCloud ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

  // ---------- document store with the same shape the page uses (doc / collection / onSnapshot) ----------
  let cache = ls.get(K_CACHE) || {};
  let outbox = ls.get(K_OUT) || [];
  let mode = null; // "cloud" | "local"
  let user = null;
  const docL = new Map(), colL = new Map();
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const snapDoc = (p) => ({ exists: cache[p] !== undefined, id: p.split("/").pop(), data: () => clone(cache[p]) });
  const snapCol = (p) => {
    const pre = p + "/";
    const docs = Object.keys(cache).filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes("/")).sort().map(snapDoc);
    return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f) };
  };
  const parent = (p) => p.slice(0, p.lastIndexOf("/"));
  function notify(p) {
    (docL.get(p) || new Set()).forEach((cb) => cb(snapDoc(p)));
    const c = parent(p); (colL.get(c) || new Set()).forEach((cb) => cb(snapCol(c)));
  }
  const notifyAll = () => { docL.forEach((set, p) => set.forEach((cb) => cb(snapDoc(p)))); colL.forEach((set, p) => set.forEach((cb) => cb(snapCol(p)))); };
  const persist = () => { ls.set(K_CACHE, cache); ls.set(K_OUT, outbox); status(); };

  async function flush() {
    if (mode !== "cloud" || !user || !navigator.onLine) return;
    while (outbox.length) {
      const op = outbox[0];
      const q = op.op === "set"
        ? sb.from("ines_docs").upsert({ user_id: user.id, app: APP, path: op.path, data: op.data }, { onConflict: "user_id,app,path" })
        : sb.from("ines_docs").delete().eq("app", APP).eq("path", op.path);
      const { error } = await q;
      if (error) { status("Not synced yet: " + error.message); return; }
      outbox.shift(); persist();
    }
  }
  async function pull() {
    if (mode !== "cloud" || !user || !navigator.onLine) return;
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("ines_docs").select("path,data").eq("app", APP).range(from, from + 999);
      if (error) { status("Couldn't load from the cloud: " + error.message); return; }
      rows.push(...data); if (data.length < 1000) break;
    }
    const next = {};
    for (const r of rows) next[r.path] = r.data;
    for (const op of outbox) { if (op.op === "set") next[op.path] = op.data; else delete next[op.path]; } // keep unsent local changes
    const changed = JSON.stringify(next) !== JSON.stringify(cache);
    cache = next; persist();
    if (changed) notifyAll();
  }
  let pullTimer = null;
  const pullSoon = () => { clearTimeout(pullTimer); pullTimer = setTimeout(() => flush().then(pull), 400); };

  const db = {
    doc(p) {
      return {
        onSnapshot(cb, onErr) { if (!docL.has(p)) docL.set(p, new Set()); docL.get(p).add(cb); setTimeout(() => cb(snapDoc(p)), 0); return () => docL.get(p).delete(cb); },
        async get() { return snapDoc(p); },
        async set(data) { if (p.startsWith("config/")) return; cache[p] = clone(data); outbox.push({ op: "set", path: p, data: clone(data) }); persist(); notify(p); flush(); },
        async delete() { delete cache[p]; outbox.push({ op: "del", path: p }); persist(); notify(p); flush(); },
      };
    },
    collection(p) {
      return { onSnapshot(cb) { if (!colL.has(p)) colL.set(p, new Set()); colL.get(p).add(cb); setTimeout(() => cb(snapCol(p)), 0); return () => colL.get(p).delete(cb); } };
    },
  };

  // ---------- sign-in gate ----------
  let resolveDb; const dbReady = new Promise((r) => (resolveDb = r));
  window.claude = { use: (what) => (what === "db" ? dbReady : Promise.resolve(null)) };

  function status(msg) {
    const el = document.getElementById("saveState");
    const pending = outbox.length ? " · " + outbox.length + " change" + (outbox.length > 1 ? "s" : "") + " waiting to sync" : "";
    window.CR_SAVED_TEXT = mode === "cloud" ? "Synced to your account" + (navigator.onLine ? "" : " (offline now)") + "." + pending : "Saved on this device only.";
    if (msg && el) el.textContent = msg;
    renderAccount();
  }
  function renderAccount() {
    const el = document.getElementById("account"); if (!el) return;
    if (mode === "cloud") el.innerHTML = '<p>Signed in as <strong>' + esc(user.email) + "</strong>. Your data syncs between your phone and computer." + (outbox.length ? ' <span class="mute">' + outbox.length + " change(s) waiting to sync.</span>" : "") + '</p><button type="button" id="crSignOut">Sign out</button>';
    else el.innerHTML = '<p>Saved on this device only.</p>' + (hasCloud ? '<button type="button" id="crSignIn">Sign in to sync</button>' : '<p class="small mute">Sync isn\'t set up yet (no Supabase project in config.js).</p>');
    const so = document.getElementById("crSignOut"); if (so) so.onclick = async () => { await sb.auth.signOut(); ls.del(K_MODE); ls.del(K_CACHE); ls.del(K_OUT); location.reload(); };
    const si = document.getElementById("crSignIn"); if (si) si.onclick = () => { ls.del(K_MODE); location.reload(); };
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  async function startCloud(u) {
    mode = "cloud"; user = u; ls.set(K_MODE, "cloud");
    if (ls.get("cr-user") !== u.id) { cache = {}; outbox = []; ls.set("cr-user", u.id); } // another account's copy is never shown
    hideGate(); resolveDb(db); status();
    await flush(); await pull();
    sb.channel("ines_docs").on("postgres_changes", { event: "*", schema: "public", table: "ines_docs" }, pullSoon).subscribe();
    addEventListener("online", pullSoon);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) pullSoon(); });
  }
  function startLocal() { mode = "local"; ls.set(K_MODE, "local"); hideGate(); resolveDb(db); status(); }

  function showGate(msg) {
    let g = document.getElementById("crGate");
    if (!g) {
      g = document.createElement("div"); g.id = "crGate";
      g.innerHTML = '<form id="crForm" autocomplete="on"><div class="crLogo">' + (document.querySelector(".bar svg") ? document.querySelector(".bar svg").outerHTML : "") + '<strong>Cash rebate</strong></div>' +
        '<p class="mute">Sign in to sync your cards and purchases between your phone and computer.</p>' +
        '<label for="crEmail">Email</label><input id="crEmail" type="email" autocomplete="username" required>' +
        '<label for="crPw">Password</label><input id="crPw" type="password" autocomplete="current-password" minlength="8" required>' +
        '<button class="primary" type="submit">Sign in</button><button type="button" id="crNew">Create account</button>' +
        '<p id="crMsg" class="small"></p><button type="button" id="crLocal" class="link">Use on this device only</button></form>';
      document.body.appendChild(g);
      g.querySelector("#crForm").addEventListener("submit", async (e) => {
        e.preventDefault(); msgSet("Signing in…");
        const { data, error } = await sb.auth.signInWithPassword({ email: val("crEmail"), password: val("crPw") });
        if (error) return msgSet(error.message === "Invalid login credentials" ? "Email or password is wrong." : error.message);
        startCloud(data.user);
      });
      g.querySelector("#crNew").addEventListener("click", async () => {
        if (!g.querySelector("#crForm").reportValidity()) return;
        msgSet("Creating your account…");
        const { data, error } = await sb.auth.signUp({ email: val("crEmail"), password: val("crPw"), options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) return msgSet(error.message);
        if (data.session) return startCloud(data.user);
        msgSet("Check your email and tap the confirmation link, then come back and sign in.");
      });
      g.querySelector("#crLocal").addEventListener("click", startLocal);
    }
    g.hidden = false; if (msg) msgSet(msg);
  }
  const val = (id) => document.getElementById(id).value.trim();
  const msgSet = (t) => { const m = document.getElementById("crMsg"); if (m) m.textContent = t; };
  const hideGate = () => { const g = document.getElementById("crGate"); if (g) g.hidden = true; };

  async function boot() {
    if (CFG.supabaseUrl && !window.supabase && ls.get(K_MODE) !== "local") { startLocal(); return status("Sync couldn't start (the sync library didn't load). Purchases are saved on this device for now; reopen the app to try again."); }
    if (!hasCloud || ls.get(K_MODE) === "local") return startLocal();
    const { data } = await sb.auth.getSession();
    if (data.session) return startCloud(data.session.user);
    if (!navigator.onLine && ls.get(K_MODE) === "cloud" && ls.get("cr-user")) { mode = "cloud"; user = { id: ls.get("cr-user"), email: "your account" }; hideGate(); resolveDb(db); return status(); }
    showGate();
    sb.auth.onAuthStateChange((ev, session) => { if (session && mode !== "cloud") startCloud(session.user); });
  }
  addEventListener("online", () => status());
  addEventListener("offline", () => status());
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});

  // Android / Chrome: offer a one-tap "Install app" button when the browser allows it.
  let installEvt = null;
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); installEvt = e;
    if (document.getElementById("crInstall")) return;
    const b = document.createElement("button"); b.id = "crInstall"; b.type = "button"; b.className = "primary"; b.textContent = "Install app";
    b.onclick = async () => { b.remove(); installEvt.prompt(); try { await installEvt.userChoice; } catch (_) {} installEvt = null; };
    document.body.appendChild(b);
  });
  addEventListener("appinstalled", () => { const b = document.getElementById("crInstall"); if (b) b.remove(); });
})();
