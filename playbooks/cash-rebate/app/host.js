/*
 * Moolah app runtime. Stands in for the Claude page runtime (window.claude), so the same UI runs as a
 * web app and as an app installed on the phone.
 *
 * Storage:
 *   - Synced: a Supabase project (config.js). Email + password sign-in. Every row is locked to its owner by
 *     Row Level Security (supabase/), so without that person's session nothing can be read.
 *   - On this device only: if config.js is empty, or the user taps "Use on this device only".
 * Two editions (config.js): Ines' own app, and "friends", which has its own Supabase project, needs an
 * invite code to join, and always syncs.
 * Either way a copy is kept on the device, so the app opens and logs purchases offline; changes made
 * offline are sent when the connection is back.
 */
(function () {
  const CFG = window.CR_CONFIG || {};
  const APP = "cash-rebate";
  const FRIENDS = CFG.edition === "friends";
  const NAME = document.title;
  // Both editions are served from one address, so each keeps its own keys on the device.
  const pre = FRIENDS ? "crf-" : "cr-";
  const K_CACHE = pre + "cache-v1", K_OUT = pre + "outbox-v1", K_MODE = pre + "mode-v1", K_USER = pre + "user", K_KEEP = pre + "before-sign-in", K_CATS = pre + "merchant-cats", K_DEV = pre + "device";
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

  // Usage counts aren't the friend's own changes, so they never show as waiting or as a save problem
  const waiting = () => outbox.filter((x) => !x.path.startsWith("me/usage/")).length;

  // One flush at a time: two at once would each take the first change off the queue and lose one.
  let flushing = null;
  function flush() { return flushing || (flushing = flushAll().finally(() => { flushing = null; })); }
  async function flushAll() {
    if (mode !== "cloud" || !user || !navigator.onLine) return;
    while (outbox.length) {
      const op = outbox[0];
      const q = op.op === "set"
        ? sb.from("ines_docs").upsert({ user_id: user.id, app: APP, path: op.path, data: op.data }, { onConflict: "user_id,app,path" })
        : sb.from("ines_docs").delete().eq("app", APP).eq("path", op.path);
      const { error } = await q;
      if (error && error.code === "23514") { warn("One change was too big to save and was left out."); outbox.shift(); persist(); continue; } // it would block everything after it
      if (error) { if (waiting()) warn(FRIENDS ? "Not saved to your account yet. Your changes are safe on this device, and the app will try again." : "Not synced yet. Your changes are safe on this device and will be sent again."); status(); return; }
      outbox.shift(); persist();
    }
    warn("");
  }
  // The page shows save problems in one place, on every screen
  let warned = "";
  function warn(t) { const b = document.getElementById("saveBanner"); if (b && (t || b.textContent === warned)) { b.textContent = t; b.hidden = !t; } warned = window.CR_WARN = t; }
  async function pull() {
    if (mode !== "cloud" || !user || !navigator.onLine) return;
    const at = user.id, rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("ines_docs").select("path,data").eq("app", APP).range(from, from + 999);
      if (error) { loadMsg = "Couldn’t load your saved data. " + fix(error); status(loadMsg); return; }
      rows.push(...data); if (data.length < 1000) break;
    }
    if (!user || user.id !== at) return; // signed out meanwhile
    loadMsg = "";
    const next = {};
    for (const r of rows) next[r.path] = r.data;
    for (const op of outbox) { if (op.op === "set") next[op.path] = op.data; else delete next[op.path]; } // keep unsent local changes
    const changed = JSON.stringify(next) !== JSON.stringify(cache);
    cache = next; persist();
    // Logged on this device before signing in: add what the account doesn't have yet. What it has wins.
    const keep = ls.get(K_KEEP);
    if (keep) { for (const p of Object.keys(keep)) if (cache[p] === undefined) { cache[p] = keep[p]; outbox.push({ op: "set", path: p, data: keep[p] }); } ls.del(K_KEEP); persist(); flush(); }
    if (changed || keep) notifyAll();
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
  // "speech": the browser's own speech recognition, for the mic beside the box
  window.claude = { use: (what) => (what === "db" ? dbReady : Promise.resolve(what === "speech" ? window.SpeechRecognition || window.webkitSpeechRecognition || null : null)) };

  // What went wrong, as the next thing to do. The system's own message is for developers, so it goes to the console.
  function fix(e) {
    console.warn(e);
    const code = String(e.code || ""), m = String(e.message || "");
    if (!navigator.onLine || e.name === "AuthRetryableFetchError" || /failed to fetch|networkerror|load failed/i.test(m)) return "Check your internet and try again.";
    if (e.status === 429 || /rate.?limit/i.test(code + m)) return "There were too many tries. Wait a few minutes, then try again.";
    if (code === "same_password") return "That’s already your password. Choose a different one.";
    if (code === "weak_password") return "That password is too easy to guess. Choose a longer one.";
    if (code === "email_address_invalid" || code === "validation_failed") return "Check the email address and try again.";
    if (code === "email_not_confirmed") return "Open the confirmation email and tap the link, then sign in.";
    if (e.name === "AuthSessionMissingError" || /^session_|^reauth|^PGRST30/.test(code) || /not signed in/i.test(m)) return "Sign out, sign in again, then try once more.";
    return "Try again in a few minutes.";
  }
  // Asks before something that can't be undone. The button says what it does, which confirm()'s "OK" can't.
  function ask({ title, text, go, danger }) {
    return new Promise((done) => {
      const d = document.createElement("dialog"); d.id = "crAsk"; d.setAttribute("aria-labelledby", "crAskH"); d.setAttribute("aria-describedby", "crAskP");
      d.innerHTML = '<h2 id="crAskH">' + esc(title) + '</h2><p id="crAskP">' + esc(text) + '</p><p class="crAct"><button type="button" data-go class="' + (danger ? "danger" : "primary") + '">' + esc(go) + '</button><button type="button" class="link" autofocus>Cancel</button></p>';
      let yes = false;
      d.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { yes = "go" in b.dataset; d.close(); } });
      d.addEventListener("close", () => { d.remove(); done(yes); }); // Escape and the phone's back gesture count as Cancel
      document.body.appendChild(d); d.showModal();
    });
  }
  window.CR_ASK = ask;
  // Friends' account page: how many purchases, and whether they're in the account yet
  let total = null, loadMsg = "";
  window.CR_SAVED = (n) => { total = n; status(); };
  const unsaved = () => waiting() + (waiting() > 1 ? " changes aren’t" : " change isn’t") + " saved to your account yet.";
  function savedLine() {
    const count = total ? total + (total === 1 ? " purchase" : " purchases") : "No purchases yet";
    if (waiting()) return count + ". " + unsaved() + (navigator.onLine ? "" : (waiting() > 1 ? " They’ll" : " It’ll") + " be saved when you’re back online.");
    return count + (total ? ", saved to your account." : ".");
  }

  function status(msg) {
    const el = document.getElementById("saveState");
    if (FRIENDS) { if (el && (msg || loadMsg || total !== null)) el.textContent = msg || loadMsg || savedLine(); return renderAccount(); }
    const pending = waiting() ? " · " + waiting() + " change" + (waiting() > 1 ? "s" : "") + " waiting to sync" : "";
    window.CR_SAVED_TEXT = mode === "cloud" ? "Synced to your account" + (navigator.onLine ? "" : " (offline now)") + "." + pending : "Saved on this device only.";
    if (el) el.textContent = msg || el.textContent.replace(/(Synced to your account|Saved on this device only).*$/, () => window.CR_SAVED_TEXT);
    renderAccount();
  }
  function renderAccount() {
    const el = document.getElementById("account"); if (!el) return;
    if (el.querySelector("#crPwForm:not([hidden])")) return; // typing a new password: leave it alone
    if (FRIENDS) { if (user) document.getElementById("crWho").textContent = user.email; } // its page is app/friends/account.html
    else if (mode === "cloud") el.innerHTML = "<p>Signed in as <strong>" + esc(user.email) + "</strong>. Your data syncs between your phone and computer." + (waiting() ? ' <span class="mute">' + waiting() + (waiting() > 1 ? " changes" : " change") + " waiting to sync.</span>" : "") + '</p><p class="crAct"><button type="button" id="crSignOut">Sign out</button><button type="button" id="crPwBtn" class="link">Change password</button></p><form id="crPwForm" hidden><label for="crPw2">New password (8 characters or more)</label><input id="crPw2" type="password" autocomplete="new-password" minlength="8" required><button type="submit" class="primary">Save password</button></form><p class="small mute" id="crAccMsg"></p>';
    else el.innerHTML = "<p>Saved on this device only.</p>" + (hasCloud ? '<button type="button" id="crSignIn">Sign in to sync</button>' : '<p class="small mute">Sync isn’t set up yet.</p>');
    const on = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = f; };
    const say = (t, id) => { const m = document.getElementById(id || "crAccMsg"); if (m) m.textContent = t; };
    on("crSignOut", async () => {
      await flush();
      if (waiting() && !(await ask({ title: "Sign out now?", text: unsaved() + " If you sign out now, you’ll lose " + (waiting() > 1 ? "them." : "it."), go: "Sign out", danger: true }))) return;
      await sb.auth.signOut({ scope: "local" }); wipe(); location.reload();
    });
    on("crSignIn", () => { ls.del(K_MODE); location.reload(); });
    on("crPwBtn", () => { const f = document.getElementById("crPwForm"); f.hidden = !f.hidden; if (!f.hidden) document.getElementById("crPw2").focus(); });
    const pf = document.getElementById("crPwForm");
    if (pf) pf.onsubmit = async (e) => {
      e.preventDefault();
      const { error } = await sb.auth.updateUser({ password: document.getElementById("crPw2").value });
      if (!error) { pf.hidden = true; pf.reset(); }
      say(error ? "Couldn’t change your password. " + fix(error) : "Password changed.");
    };
    on("crDelete", async () => {
      if (!(await ask({ title: "Delete your account?", text: "This permanently deletes your account and everything saved in it. You can’t undo it. Save a backup first if you want to keep your data.", go: "Delete account", danger: true }))) return;
      const { error } = await sb.rpc("delete_my_account");
      if (error) return say("Couldn’t delete your account. " + fix(error), "crDelMsg");
      await sb.auth.signOut({ scope: "local" }).catch(() => {}); wipe(); location.reload();
    });
  }
  // Friends' edition: a tally per day and device, such as { open: 2, compare: 3, followed: 1, wallet: 1 }, by Hong Kong day. Nothing about what was bought.
  // Logs and corrections aren't counted here: the saved purchases already have those times. Read in private.metrics (supabase/friends.sql).
  let counting = false, away = 0;
  function countUp(what) {
    if (!counting || mode !== "cloud") return;
    let dev = ls.get(K_DEV); if (!dev) { dev = Math.random().toString(36).slice(2, 8); ls.set(K_DEV, dev); }
    const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10), path = "me/usage/" + day + "-" + dev;
    const was = cache[path] || { day }; db.doc(path).set(Object.assign({}, was, { [what]: (was[what] || 0) + 1 }));
  }
  function startCounting() { // after the account's data is in, so today's tally carries on and isn't started again
    if (!FRIENDS || counting) return;
    counting = true; window.CR_COUNT = countUp; countUp("open");
    document.addEventListener("visibilitychange", () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 30 * 60000) { away = 0; countUp("open"); } });
    // Which parts of the app get used
    const at = () => { const h = location.hash.slice(1); if (h === "wallet" || h === "offers") countUp(h); };
    at(); addEventListener("hashchange", at);
    const taps = { "#offers button, #offers summary, #offers a, #ownBtn": "offers", "[data-exopen][aria-expanded=false]": "month", "details.more:not([open]) > summary, details.other:not([open]) > summary": "how", "#bkExport": "backup" };
    document.addEventListener("click", (e) => { for (const q in taps) if (e.target.closest(q)) countUp(taps[q]); }, true);
    document.addEventListener("change", (e) => { if (e.target.id === "stmtFile") countUp("import"); }, true);
  }
  function wipe() { cache = {}; outbox = []; user = null; for (const k of [K_CACHE, K_OUT, K_MODE, K_USER, K_KEEP, K_CATS, K_DEV]) ls.del(k); }
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  async function startCloud(u) {
    if (mode === "cloud") return;
    mode = "cloud"; user = u; ls.set(K_MODE, "cloud");
    const last = ls.get(K_USER);
    if (last !== u.id) { // another account's copy is never shown; what was logged before any sign-in is kept and added
      if (!last && Object.keys(cache).length) ls.set(K_KEEP, cache); else ls.del(K_KEEP);
      cache = {}; outbox = []; ls.set(K_USER, u.id); persist();
    }
    hideGate(); resolveDb(db); status(); feedback();
    await flush(); await pull(); startCounting();
    sb.channel("ines_docs").on("postgres_changes", { event: "*", schema: "public", table: "ines_docs" }, pullSoon).subscribe();
    addEventListener("online", pullSoon);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) pullSoon(); });
  }
  // Friends' edition: a note to Ines from any screen. Saved like the friend's other data, so it also works offline;
  // Ines reads the notes in her database (private.feedback in supabase/friends.sql).
  function feedback() {
    const bar = document.querySelector(".bar"); if (!FRIENDS || !bar || document.getElementById("crFb")) return;
    const b = document.createElement("button"); b.id = "crFb"; b.type = "button"; b.className = "link"; b.textContent = "Feedback"; bar.appendChild(b);
    const d = document.createElement("dialog"); d.id = "crFbBox"; d.setAttribute("aria-labelledby", "crFbH");
    d.innerHTML = '<form><h2 id="crFbH">Send feedback</h2><label for="crFbText">What’s wrong, or what would you like?</label><textarea id="crFbText" rows="5" maxlength="2000" required></textarea>' +
      '<p class="small mute">It goes to the person who runs Moolah, with your email address and the screen you were on.</p><p class="crAct"><button type="submit" class="primary">Send feedback</button><button type="button" class="link" data-x>Cancel</button></p></form>' +
      '<div hidden><h2 id="crFbDone" tabindex="-1"></h2><p id="crFbNote"></p><p class="crAct"><button type="button" data-x>Close</button></p></div>';
    document.body.appendChild(d);
    const [form, done] = d.children, text = d.querySelector("textarea");
    b.onclick = () => { form.hidden = false; done.hidden = true; d.showModal(); text.focus(); };
    d.onclick = (e) => { if (e.target.closest("[data-x]")) d.close(); }; // what was typed stays until it's sent
    form.onsubmit = async (e) => {
      e.preventDefault();
      const t = text.value.trim(); if (!t) return;
      const send = form.querySelector(".primary"), path = "me/feedback/" + Date.now().toString(36); send.disabled = true;
      await db.doc(path).set({ text: t, at: new Date().toISOString(), screen: (location.hash.slice(1) || "pay").split("=")[0] });
      countUp("feedback"); await flush(); send.disabled = false; form.reset();
      const sent = !outbox.some((x) => x.path === path);
      document.getElementById("crFbDone").textContent = sent ? "Sent. Thank you!" : "Saved on this device";
      document.getElementById("crFbNote").textContent = sent ? "The person who runs Moolah can read it now." : "It will be sent when you’re back online.";
      form.hidden = true; done.hidden = false; document.getElementById("crFbDone").focus();
    };
  }
  function startLocal(chosen) { mode = "local"; if (chosen) ls.set(K_MODE, "local"); hideGate(); resolveDb(db); status(); }

  function showGate(msg) {
    let g = document.getElementById("crGate");
    if (!g) {
      const code = (location.hash.match(/invite=([\w-]+)/) || [])[1] || "";
      g = document.createElement("div"); g.id = "crGate";
      g.innerHTML = '<form id="crForm" autocomplete="on"><div class="crLogo">' + (document.querySelector(".bar svg") ? document.querySelector(".bar svg").outerHTML : "") + '<strong>' + esc(NAME) + "</strong></div>" +
        '<p class="mute" id="crLead"></p>' +
        (FRIENDS ? '<p class="mute" id="crSafe">You pick your cards by name. Moolah never asks for card numbers or bank logins.</p>' : "") +
        '<label for="crEmail">Email</label><input id="crEmail" type="email" autocomplete="username" required>' +
        '<label for="crPw" id="crPwL">Password</label><input id="crPw" type="password" autocomplete="current-password" minlength="8" required>' +
        (FRIENDS ? '<div id="crInv"><label for="crCode">Invite code</label><input id="crCode" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="crCodeHint"><p class="small mute" id="crCodeHint">' + (code ? "Filled in from your invite link." : "You need an invite to join. The code is in the invite you were sent.") + '</p></div>' : "") +
        '<button class="primary" type="submit" id="crGo"></button><p id="crMsg" class="small" role="status"></p>' +
        (FRIENDS ? '<button type="button" id="crForgot" class="link" aria-expanded="false" aria-controls="crForgotMsg">Forgot password?</button><p id="crForgotMsg" role="status"></p>' : "") + '<button type="button" id="crSwap" class="link"></button>' +
        (FRIENDS ? "" : '<button type="button" id="crLocal" class="link">Use on this device only</button>') + "</form>";
      document.body.appendChild(g);
      let joining = false;
      const forgot = (open) => { g.querySelector("#crForgot").setAttribute("aria-expanded", open); g.querySelector("#crForgotMsg").textContent = open ? "Ask the person who invited you. They can give you a temporary password, and you can change it once you’ve signed in." : ""; };
      const set = (j) => {
        joining = j;
        g.querySelector("#crLead").textContent = FRIENDS ? "See which of your Hong Kong credit cards gives you the most cash back or miles on each purchase." : j ? "Create your account to sync your cards and purchases." : "Sign in to see your cards and purchases on any device.";
        g.querySelector("#crGo").textContent = j ? "Create account" : "Sign in";
        g.querySelector("#crSwap").textContent = j ? "I already have an account" : "Create an account";
        g.querySelector("#crPw").autocomplete = j ? "new-password" : "current-password";
        g.querySelector("#crPwL").textContent = j ? "Password (8 characters or more)" : "Password";
        if (FRIENDS) { g.querySelector("#crSafe").hidden = !j; g.querySelector("#crForgot").hidden = j; forgot(false);
          g.querySelector("#crInv").hidden = !j; g.querySelector("#crCode").required = j; }
        msgSet("");
      };
      if (FRIENDS) g.querySelector("#crForgot").addEventListener("click", (e) => forgot(e.target.getAttribute("aria-expanded") !== "true"));
      g.querySelector("#crSwap").addEventListener("click", () => set(!joining));
      g.querySelector("#crForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = g.querySelector("#crGo"), email = val("crEmail"), password = document.getElementById("crPw").value;
        btn.disabled = true; msgSet(joining ? "Creating your account…" : "Signing in…");
        try {
          if (!joining) {
            const { data, error } = await sb.auth.signInWithPassword({ email, password });
            if (error) return msgSet(error.message === "Invalid login credentials" ? "Email or password is wrong." : "Couldn’t sign you in. " + fix(error));
            return startCloud(data.user);
          }
          const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname, data: FRIENDS ? { invite: val("crCode") } : {} } });
          if (error) return msgSet(/database error/i.test(error.message) && FRIENDS ? "That invite code doesn’t work. It may have been used already. Ask the person who invited you for a new one." : /already registered/i.test(error.message) ? "This email already has an account. Sign in instead." : "Couldn’t create your account. " + fix(error));
          if (data.session) { if (FRIENDS) location.hash = "wallet"; return startCloud(data.user); }
          msgSet("Check your email and tap the confirmation link, then come back and sign in.");
        } catch (err) { msgSet("Couldn’t connect. Check your internet and try again."); }
        finally { btn.disabled = false; }
      });
      if (FRIENDS) g.querySelector("#crCode").value = code;
      set(!!code);
      if (!FRIENDS) g.querySelector("#crLocal").addEventListener("click", () => startLocal(true));
    }
    g.hidden = false; if (msg) msgSet(msg);
  }
  // Friends' edition never falls back to device-only: it says why it can't open instead
  function closed(text) { const g = document.createElement("div"); g.id = "crGate"; g.innerHTML = "<form><div class=\"crLogo\"><strong>" + esc(NAME) + "</strong></div><p>" + esc(text) + "</p></form>"; document.body.appendChild(g); }
  const val = (id) => document.getElementById(id).value.trim();
  const msgSet = (t) => { const m = document.getElementById("crMsg"); if (m) m.textContent = t; };
  const hideGate = () => { const g = document.getElementById("crGate"); if (g) g.hidden = true; };

  async function boot() {
    if (FRIENDS && (!CFG.supabaseUrl || !window.supabase)) return closed(CFG.supabaseUrl ? "The app couldn’t load fully. Check your internet and open it again." : "Moolah isn’t open yet. Try your invite link again later.");
    if (CFG.supabaseUrl && !window.supabase && ls.get(K_MODE) !== "local") { startLocal(); return status("Sync couldn't start (the sync library didn't load). Purchases are saved on this device for now; reopen the app to try again."); }
    if (!hasCloud || ls.get(K_MODE) === "local") return startLocal();
    const { data } = await sb.auth.getSession();
    if (data.session) return startCloud(data.session.user);
    if (!navigator.onLine && ls.get(K_MODE) === "cloud" && ls.get(K_USER)) { mode = "cloud"; user = { id: ls.get(K_USER), email: "your account" }; hideGate(); resolveDb(db); feedback(); startCounting();
      addEventListener("online", async () => { const { data: d } = await sb.auth.getSession(); mode = null; if (d.session) startCloud(d.session.user); else showGate(FRIENDS ? "Sign in again to see your latest cards and purchases." : "Please sign in again to sync."); }, { once: true });
      return status();
    }
    showGate();
    sb.auth.onAuthStateChange((ev, session) => { if (session && mode !== "cloud") startCloud(session.user); });
  }
  addEventListener("online", () => status());
  addEventListener("offline", () => status());
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();

  // Coming back to the app looks for a new version. It loads by itself only on an idle Pay screen, never over something being typed.
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    let fresh = false, touched = 0;
    const had = !!navigator.serviceWorker.controller;
    const idle = () => { const t = document.getElementById("fText"), v = document.getElementById("v-pay"), g = document.getElementById("crGate"); return t && !t.value.trim() && v && !v.hidden && !(g && !g.hidden) && Date.now() - touched > 60000; };
    const swap = () => { if (fresh && idle()) { fresh = false; location.reload(); } };
    for (const ev of ["input", "change", "submit"]) addEventListener(ev, () => { touched = Date.now(); }, true);
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) { fresh = true; swap(); } });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { swap(); reg.update().catch(() => {}); } });
    }).catch(() => {});
  }

  // Android / Chrome: offer a one-tap "Install app" button when the browser allows it.
  let installEvt = null;
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); installEvt = e;
    if (document.getElementById("crInstall")) return;
    const b = document.createElement("button"); b.id = "crInstall"; b.type = "button"; b.className = "primary"; b.textContent = "Install app";
    b.onclick = async () => { b.remove(); installEvt.prompt(); try { await installEvt.userChoice; } catch (_) {} installEvt = null; };
    const w = document.getElementById("walletList"); // Feedback has the corner: Install goes at the top of Wallet, where a new friend lands
    if (FRIENDS && w) { b.classList.add("inWallet"); w.parentNode.insertBefore(b, w.parentNode.firstChild); } else document.body.appendChild(b);
  });
  addEventListener("appinstalled", () => { const b = document.getElementById("crInstall"); if (b) b.remove(); });
})();
