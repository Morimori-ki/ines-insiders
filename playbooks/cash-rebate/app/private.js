/*
 * "Keep my data private": scrambles each saved item on the device before it's sent, so the database holds only text
 * nobody can read without the recovery code. host.js decides when; this file only does the scrambling.
 * The code is 24 random characters (120 bits) made here and never sent. HKDF turns it into an AES-GCM key. Each item
 * is tied to its account and path, so a copy can't be passed off as another item.
 */
(function (root) {
  const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // no I, L, O or U, which are easy to misread
  const C = root.crypto, enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const random = (n) => Array.from(C.getRandomValues(new Uint8Array(n)), (b) => ABC[b & 31]).join("");
  // Sealing makes an item a third bigger, and the friends' database refuses items over 100,000 bytes: shrink the big ones first.
  const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
  const api = {
    ok: !!(C && C.subtle),
    newCode: () => random(24),
    newId: () => random(8),
    clean: (t) => String(t).toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, ""),
    groups: (code) => code.match(/.{1,4}/g) || [],
    isSealed: (d) => !!(d && typeof d === "object" && d.sealed === 1 && d.iv && d.ct),
    async key(code, userId) {
      const k = await C.subtle.importKey("raw", enc.encode(code), "HKDF", false, ["deriveKey"]);
      return C.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode(userId), info: enc.encode("moolah private data v1") }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    },
    async seal(key, id, where, data) {
      let body = enc.encode(JSON.stringify(data)); const zip = body.length > 60000 && !!root.CompressionStream;
      if (zip) body = await pipe(body, new root.CompressionStream("gzip"));
      const iv = C.getRandomValues(new Uint8Array(12));
      const ct = await C.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(where) }, key, body);
      return Object.assign({ sealed: 1, key: id, iv: b64(iv), ct: b64(ct) }, zip ? { zip: 1 } : {});
    },
    async open(key, where, d) {
      const u = new Uint8Array(await C.subtle.decrypt({ name: "AES-GCM", iv: bytes(d.iv), additionalData: enc.encode(where) }, key, bytes(d.ct)));
      return JSON.parse(dec.decode(d.zip ? await pipe(u, new root.DecompressionStream("gzip")) : u));
    },
  };
  root.CR_PRIVATE = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
