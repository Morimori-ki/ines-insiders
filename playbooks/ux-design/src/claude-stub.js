// A stand-in for the Claude page runtime (window.claude.use), for audits only.
// Lets a page that keeps data in its Claude database be screenshotted in its filled-in state
// with sample data, never Ines' real data. Put the sample data in window.__uxSeed first:
//   window.__uxSeed = { collections: { ratings: [{ id: "a1", ... }] }, docs: { "profile/overrides": { ... } } };
// Then: cat seed.js claude-stub.js > /tmp/init.js && node audit.js page.html --init /tmp/init.js
// Writes are kept in memory and shown to listeners, so taps can be tried. AI ('sample'),
// dictation and connectors resolve to null, as when Claude isn't reachable.
(function () {
  const seed = window.__uxSeed || {};
  const cols = {}, docs = {}, subs = [];
  for (const [name, list] of Object.entries(seed.collections || {})) {
    cols[name] = new Map(list.map((d) => { const { id, ...data } = d; return [id, data]; }));
  }
  for (const [p, data] of Object.entries(seed.docs || {})) docs[p] = data;
  const snapDoc = (id, data) => ({ id, exists: data !== undefined, data: () => data });
  const notify = () => subs.forEach((f) => f());
  function docRef(p) {
    const parts = p.split("/");
    const inCol = parts.length === 2 && cols[parts[0]];
    const read = () => (inCol ? cols[parts[0]].get(parts[1]) : docs[p]);
    return {
      id: parts[parts.length - 1],
      get: async () => snapDoc(parts[parts.length - 1], read()),
      set: async (d) => { if (inCol) cols[parts[0]].set(parts[1], d); else docs[p] = d; notify(); },
      update: async (d) => { const cur = read() || {}; return docRef(p).set({ ...cur, ...d }); },
      delete: async () => { if (inCol) cols[parts[0]].delete(parts[1]); else delete docs[p]; notify(); },
      onSnapshot(ok) { const f = () => ok(snapDoc(parts[parts.length - 1], read())); subs.push(f); setTimeout(f, 0); return () => {}; },
    };
  }
  function colRef(name) {
    cols[name] = cols[name] || new Map();
    const snap = () => { const d = [...cols[name]].map(([id, data]) => snapDoc(id, data)); return { docs: d, size: d.length, empty: !d.length, forEach: (f) => d.forEach(f) }; };
    return {
      doc: (id) => docRef(name + "/" + id),
      add: async (d) => { const id = "s" + Math.random().toString(36).slice(2, 8); cols[name].set(id, d); notify(); return docRef(name + "/" + id); },
      get: async () => snap(),
      onSnapshot(ok) { const f = () => ok(snap()); subs.push(f); setTimeout(f, 0); return () => {}; },
    };
  }
  const db = { collection: colRef, doc: (p) => (p.split("/").length === 2 && cols[p.split("/")[0]] ? docRef(p) : docRef(p)) };
  window.claude = Object.assign(window.claude || {}, { use: async (what) => (what === "db" ? db : null) });
})();
