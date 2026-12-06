/* Ziyo — bulutli ma'lumot ombori (Pantry).
   Asosiy qoidalar:
   1) Server bilan aloqa xatosi hech qachon "bo'sh ma'lumot" deb qabul qilinmaydi va ustiga yozilmaydi.
   2) Har bir o'zgarish: yangi nusxani o'qi -> qo'sh -> yoz -> tekshir (boshqa qurilma o'zgarishlarini bosib ketmaydi).
   3) Excel ma'lumotlari almashtirilmaydi, eskilarining DAVOMIGA qo'shiladi (takrorlari o'tkazib yuboriladi).
   4) Parollar tuzlangan hash ko'rinishida saqlanadi. */
(function (g) {
'use strict';
const enc = new TextEncoder();
const err = (code, msg) => Object.assign(new Error(msg), { code });

/* ---------- SHA-256 (sof JS: http/file:// da ham bir xil natija beradi) ---------- */
const K = new Uint32Array([
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function sha256(msg) {
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const l = msg.length, n = ((l + 9 + 63) >> 6) << 6;
  const b = new Uint8Array(n); b.set(msg); b[l] = 0x80;
  const dv = new DataView(b.buffer);
  dv.setUint32(n - 8, Math.floor(l / 0x20000000)); dv.setUint32(n - 4, (l << 3) >>> 0);
  const w = new Uint32Array(64);
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], c = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((c >>> 17) | (c << 15)) ^ ((c >>> 19) | (c << 13)) ^ (c >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], gg = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & gg);
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const mj = (a & bb) ^ (a & c) ^ (bb & c);
      const t2 = (S0 + mj) | 0;
      h = gg; gg = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += gg; H[7] += h;
  }
  const out = new Uint8Array(32), ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]);
  return out;
}
const hex = u => Array.from(u, x => x.toString(16).padStart(2, '0')).join('');
function hashPass(pass, salt) {
  const s = enc.encode(salt);
  let h = sha256(enc.encode(salt + '\u0000' + pass));
  for (let i = 0; i < 4000; i++) { const t = new Uint8Array(32 + s.length); t.set(h); t.set(s, 32); h = sha256(t); }
  return hex(h);
}
const rnd = (n = 16) => { const a = new Uint8Array(n); (g.crypto || {}).getRandomValues ? g.crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256); return hex(a); };
const mkCred = pass => { const salt = rnd(12); return { salt, hash: hashPass(pass, salt) }; };

/* ---------- siqish (katta hajm uchun) ---------- */
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
async function pipe(bytes, stream) {
  const w = stream.writable.getWriter();
  w.write(bytes).catch(() => {}); w.close().catch(() => {});
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
const MAX_BODY = 1380000;           // Pantry: bitta basket ~1.44 MB
const GZ_FROM = 600000;             // shundan kattasi siqiladi

async function pack(obj) {
  const raw = JSON.stringify(obj);
  let z = 'raw', d = raw;
  if (enc.encode(raw).length > GZ_FROM && g.CompressionStream) {
    d = b64(await pipe(enc.encode(raw), new CompressionStream('gzip'))); z = 'gz';
  }
  return { f: 3, z, d, rev: obj.rev | 0, nonce: obj.nonce || '' };
}
async function unpack(rec) {
  if (!rec || typeof rec.d !== 'string') return null;
  let raw = rec.d;
  if (rec.z === 'gz') {
    if (!g.DecompressionStream) throw err('net', "Brauzeringiz siqilgan ma'lumotni o'qiy olmaydi. Brauzerni yangilang.");
    raw = new TextDecoder().decode(await pipe(unb64(rec.d), new DecompressionStream('gzip')));
  }
  return JSON.parse(raw);
}

/* ---------- Pantry mijozi ---------- */
function mkApi(o) {
  const F = o.fetch || (g.fetch && g.fetch.bind(g));
  const url = n => `https://getpantry.cloud/apiv1/pantry/${encodeURIComponent(o.pid)}/basket/${encodeURIComponent(n)}`;
  const NET = "Server bilan aloqa yo'q. Internetni tekshirib, qayta urinib ko'ring.";
  async function get(n) {                     // null = basket YO'Q; xato bo'lsa throw
    let r; try { r = await F(url(n), { cache: 'no-store' }); } catch (e) { throw err('net', NET); }
    const t = await r.text().catch(() => '');
    if (r.ok) { try { return JSON.parse(t); } catch (e) { throw err('net', "Server noto'g'ri javob qaytardi."); } }
    if (r.status === 404 || (r.status === 400 && /not exist|does not exist|could not get basket/i.test(t))) return null;
    if (r.status === 429) throw err('net', "Server band (so'rovlar ko'p). Birozdan keyin urinib ko'ring.");
    throw err('net', `Server xatosi (${r.status}).`);
  }
  async function put(n, data) {
    const body = JSON.stringify(data);
    if (enc.encode(body).length > MAX_BODY)
      throw err('size', "Ma'lumot hajmi chegaradan oshdi (taxminan 1.4 MB). Ba'zi maqolalarni o'chirib, qayta urinib ko'ring.");
    const h = { 'Content-Type': 'application/json' };
    let r;
    try {
      r = await F(url(n), { method: 'POST', headers: h, body });          // yaratadi yoki almashtiradi
      if (!r.ok) r = await F(url(n), { method: 'PUT', headers: h, body }); // zaxira
    } catch (e) { throw err('net', NET); }
    if (!r.ok) throw err('net', r.status === 429 ? "Server band. Birozdan keyin urinib ko'ring." : `Saqlab bo'lmadi (server xatosi ${r.status}).`);
  }
  return { get, put };
}

const pad = n => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
const nz = t => String(t == null ? '' : t).toLowerCase().replace(/[’‘ʻʼ`´]/g, "'").replace(/\s+/g, ' ').trim();
const keyOf = a => nz(a.title) + '\u0001' + nz(a.text);
const LOGIN_RE = /^[A-Za-z0-9_.-]{4,20}$/;
const LOGIN_MSG = "Login 4–20 ta belgidan iborat bo'lib, faqat harf, raqam, _ . - bo'lishi kerak.";
const PASS_MSG = "Parol kamida 6 ta belgidan iborat bo'lishi kerak.";
const clone = o => JSON.parse(JSON.stringify(o));

function create(o) {
  if (!o || !String(o.pid || '').trim()) throw new Error('PANTRY_ID kiritilmagan (js/data.js).');
  const api = mkApi(o);
  const B = o.basket || 'ziyo_v3', LEG = o.legacy || 'ziyo_v2';
  const nUsers = B + '_users', nArts = B + '_arts', nVer = B + '_ver';
  const now = o.now || (() => stamp());

  /* ----- foydalanuvchilar ----- */
  function fromLegacy(old) {
    if (!old || !old.super || !old.super.user) return null;
    const sp = String(old.super.pass == null ? '' : old.super.pass);
    return {
      super: { user: String(old.super.user), ...mkCred(sp), weak: sp === 'ilhom123' || sp === String(old.super.user) },
      admins: (Array.isArray(old.admins) ? old.admins : []).filter(a => a && a.login)
        .map(a => ({ login: String(a.login), ...mkCred(String(a.pass == null ? '' : a.pass)), active: a.active !== false, at: a.at || '' })),
      rev: 0, nonce: 'legacy', legacy: true
    };
  }
  async function readUsers() {
    const rec = await api.get(nUsers);
    if (rec) { const u = await unpack(rec); if (u && u.super) { u.admins = Array.isArray(u.admins) ? u.admins : []; return u; } }
    // Eski omborlar: ziyo_v2, keyin eng eski "ziyo"
    let old = await api.get(LEG);
    if (!old || !old.super) old = await api.get('ziyo');
    return fromLegacy(old);
  }
  async function hasSetup() { return !!(await readUsers()); }
  const okPass = (u, pass) => hashPass(String(pass || ''), u.salt) === u.hash;

  async function login(panel, loginName, pass) {
    const u = await readUsers();
    if (!u) throw err('setup', "Tizim hali sozlanmagan.");
    const L = String(loginName || '').trim().toLowerCase();
    if (panel === 'super') {
      if (L === u.super.user.toLowerCase() && okPass(u.super, pass)) return { role: 'super', login: u.super.user };
    } else {
      const ad = u.admins.find(a => a.login.toLowerCase() === L);
      if (ad && okPass(ad, pass)) {
        if (!ad.active) throw err('blocked', 'Hisob bloklangan. Superadminga murojaat qiling.');
        return { role: 'admin', login: ad.login };
      }
    }
    throw err('auth', "Login yoki parol noto'g'ri.");
  }
  function check(u, actor, superOnly) {
    const bad = m => err('auth', m || 'Sessiya tugadi. Qayta kiring.');
    if (!u || !actor) throw bad();
    const L = String(actor.login || '').toLowerCase();
    if (actor.role === 'super') { if (u.super.user.toLowerCase() !== L) throw bad(); }
    else if (actor.role === 'admin') {
      const ad = u.admins.find(a => a.login.toLowerCase() === L);
      if (!ad || !ad.active) throw bad("Hisob bloklangan yoki o'chirilgan.");
      if (superOnly) throw err('forbid', "Ruxsat yo'q.");
    } else throw bad();
  }
  async function verify(actor, superOnly) { check(await readUsers(), actor, superOnly); return true; }

  async function writeUsers(u) {
    u.nonce = rnd(8);
    await api.put(nUsers, await pack(u));
    const back = await api.get(nUsers);
    return !!back && back.nonce === u.nonce;
  }
  async function mutateUsers(actor, superOnly, fn) {
    for (let i = 0; i < 3; i++) {
      const u = await readUsers();
      check(u, actor, superOnly);
      const next = clone(u); delete next.legacy;
      const res = fn(next);
      next.rev = (u.rev | 0) + 1;
      if (await writeUsers(next)) return res;
    }
    throw err('conflict', "Boshqa qurilma bilan to'qnashuv. Qayta urinib ko'ring.");
  }
  async function setupSuper(loginName, pass) {
    const l = String(loginName || '').trim(), p = String(pass || '');
    if (!LOGIN_RE.test(l)) throw err('bad', LOGIN_MSG);
    if (p.length < 6) throw err('bad', PASS_MSG);
    if (await readUsers()) throw err('bad', 'Tizim allaqachon sozlangan. Kirish oynasidan foydalaning.');
    const u = { super: { user: l, ...mkCred(p), weak: false }, admins: [], rev: 1 };
    if (!(await writeUsers(u))) throw err('conflict', 'Boshqa qurilma tizimni birinchi bo\'lib sozladi. Sahifani yangilang.');
    return { role: 'super', login: l };
  }
  const pub = u => u.admins.map(({ login, active, at }) => ({ login, active: !!active, at: at || '' }));
  async function getAdmins(actor) {
    const u = await readUsers(); check(u, actor, true);
    return { admins: pub(u), weak: !!u.super.weak };
  }
  const dup = (u, l, except) => u.admins.some(a => a !== except && a.login.toLowerCase() === l.toLowerCase()) || u.super.user.toLowerCase() === l.toLowerCase();
  const adminAdd = (actor, login, pass) => {
    const l = String(login || '').trim(), p = String(pass || '');
    if (!LOGIN_RE.test(l)) return Promise.reject(err('bad', LOGIN_MSG));
    if (p.length < 6) return Promise.reject(err('bad', PASS_MSG));
    return mutateUsers(actor, true, u => {
      if (dup(u, l)) throw err('bad', 'Bu login band. Boshqa login tanlang.');
      u.admins.push({ login: l, ...mkCred(p), active: true, at: new Date().toLocaleDateString('uz-UZ') });
    });
  };
  const adminEdit = (actor, old, login, pass) => {
    const l = String(login || '').trim(), p = String(pass || '');
    if (!LOGIN_RE.test(l)) return Promise.reject(err('bad', LOGIN_MSG));
    if (p && p.length < 6) return Promise.reject(err('bad', PASS_MSG));
    return mutateUsers(actor, true, u => {
      const x = u.admins.find(a => a.login === old);
      if (!x) throw err('bad', 'Admin topilmadi.');
      if (dup(u, l, x)) throw err('bad', 'Bu login band. Boshqa login tanlang.');
      x.login = l; if (p) Object.assign(x, mkCred(p));
    });
  };
  const adminToggle = (actor, login) => mutateUsers(actor, true, u => {
    const x = u.admins.find(a => a.login === login);
    if (!x) throw err('bad', 'Admin topilmadi.');
    x.active = !x.active;
  });
  const adminDel = (actor, login) => mutateUsers(actor, true, u => {
    if (!u.admins.some(a => a.login === login)) throw err('bad', 'Admin topilmadi.');
    u.admins = u.admins.filter(a => a.login !== login);
  });
  const superChange = (actor, current, login, pass) => {
    const l = String(login || '').trim(), p = String(pass || '');
    if (l && !LOGIN_RE.test(l)) return Promise.reject(err('bad', LOGIN_MSG));
    if (p && p.length < 6) return Promise.reject(err('bad', PASS_MSG));
    if (!l && !p) return Promise.reject(err('bad', "Hech narsa o'zgartirilmadi."));
    return mutateUsers(actor, true, u => {
      if (!okPass(u.super, current)) throw err('bad', "Joriy parol noto'g'ri.");
      if (l && dup(u, l)) throw err('bad', 'Bu login band.');
      if (l) u.super.user = l;
      if (p) { Object.assign(u.super, mkCred(p)); u.super.weak = false; }
    });
  };

  /* ----- maqolalar ----- */
  const normArts = a => {
    a = a && typeof a === 'object' ? a : {};
    const list = (Array.isArray(a.articles) ? a.articles : []).filter(x => x && x.title && x.text);
    let max = 0; list.forEach(x => { x.id = +x.id || 0; if (x.id > max) max = x.id; });
    const seen = new Set(); list.forEach(x => { if (!x.id || seen.has(x.id)) x.id = ++max; seen.add(x.id); });
    return { articles: list, files: Array.isArray(a.files) ? a.files : [], nextId: Math.max(+a.nextId || 0, max + 1), rev: a.rev | 0, nonce: a.nonce || '' };
  };
  async function readArts() {
    const rec = await api.get(nArts);
    if (rec) { const a = await unpack(rec); if (a) return normArts(a); }
    // Eski omborlar: ziyo_v2, keyin "ziyo"
    let old = await api.get(LEG);
    if (!old || !Array.isArray(old.articles) || !old.articles.length) old = await api.get('ziyo');
    if (old && Array.isArray(old.articles) && old.articles.length) {
      const list = old.articles.filter(x => x && x.title && x.text).map((x, i) => ({ id: +(x.id) || (i + 1), title: String(x.title), text: String(x.text) }));
      const files = old.meta ? [{ name: old.meta.name || 'Excel', at: old.meta.at || '', added: list.length, skipped: 0 }] : [{ name: 'legacy import', at: now(), added: list.length, skipped: 0 }];
      let max = 0; list.forEach(x => { if (x.id > max) max = x.id; });
      return { articles: list, files, nextId: max + 1, rev: 0, nonce: 'legacy', legacy: true };
    }
    return { articles: [], files: [], nextId: 1, rev: 0, nonce: '' };
  }
  async function peekRev() { const r = await api.get(nVer); return r ? (r.rev | 0) : 0; }
  async function writeArts(a) {
    a.nonce = rnd(8);
    await api.put(nArts, await pack(a));
    const back = await api.get(nArts);
    if (!back || back.nonce !== a.nonce) return false;
    for (let i = 0; i < 3; i++) {        // yengil "versiya" belgisi: boshqa qurilmalar tez bilib olishi uchun
      try { await api.put(nVer, { rev: a.rev, at: now(), count: a.articles.length }); break; } catch (e) { if (e.code === 'size') break; }
    }
    return true;
  }
  async function mutateArts(actor, fn) {
    for (let i = 0; i < 3; i++) {
      check(await readUsers(), actor, false);
      const cur = await readArts();
      const next = clone(cur); delete next.legacy;
      const out = fn(next);
      if (!out.write) return { ...out.res, state: stateOf(cur) };
      next.rev = (cur.rev | 0) + 1;
      if (await writeArts(next)) return { ...out.res, state: stateOf(next) };
    }
    throw err('conflict', "Boshqa qurilma bilan to'qnashuv. Qayta urinib ko'ring.");
  }
  const stateOf = a => ({ articles: a.articles, files: a.files, rev: a.rev | 0 });
  const loadArts = async () => stateOf(await readArts());

  const addFromFile = (actor, name, list) => mutateArts(actor, a => {
    const seen = new Set(a.articles.map(keyOf));
    let added = 0, skipped = 0;
    for (const x of list) {
      const title = String(x && x.title || '').trim().slice(0, 300), text = String(x && x.text || '').trim().slice(0, 200000);
      if (!title || !text) { skipped++; continue; }
      const k = keyOf({ title, text });
      if (seen.has(k)) { skipped++; continue; }
      seen.add(k);
      a.articles.push({ id: a.nextId++, title, text });
      added++;
    }
    if (!added) return { write: false, res: { added, skipped, total: a.articles.length } };
    a.files.push({ name: String(name || 'Excel').slice(0, 200), at: now(), added, skipped });
    a.files = a.files.slice(-30);
    return { write: true, res: { added, skipped, total: a.articles.length } };
  });
  const removeArticle = (actor, id) => mutateArts(actor, a => {
    const n = a.articles.length;
    a.articles = a.articles.filter(x => x.id !== +id);
    return { write: a.articles.length !== n, res: { removed: n - a.articles.length } };
  });
  const clearAll = actor => mutateArts(actor, a => {
    const n = a.articles.length; a.articles = []; a.files = [];       // nextId saqlanadi — eski havolalar boshqa maqolaga ko'rsatmaydi
    return { write: true, res: { removed: n } };
  });

  return { login, hasSetup, setupSuper, verify, getAdmins, adminAdd, adminEdit, adminToggle, adminDel, superChange,
           peekRev, loadArts, addFromFile, removeArticle, clearAll };
}

const API = { create, sha256, hashPass, hex, LOGIN_RE, LOGIN_MSG, PASS_MSG, nz, keyOf, stamp };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else g.ZiyoStore = API;
})(typeof window !== 'undefined' ? window : globalThis);
