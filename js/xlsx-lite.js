/* .xlsx va .csv ni tashqi kutubxonasiz o'qiydi (CDN ishlamasa ham yuklash ishlaydi).
   Eski .xls uchun app.js zaxira sifatida SheetJS ni yuklaydi. */
(function (g) {
'use strict';
const td = new TextDecoder('utf-8');

async function inflateRaw(data) {
  if (!g.DecompressionStream) throw new Error('nodecomp');
  const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter();
  w.write(data).catch(() => {}); w.close().catch(() => {});
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}
function zipIndex(buf) {
  const u = new Uint8Array(buf), dv = new DataView(buf);
  let e = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  const files = {};
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    files[td.decode(u.subarray(p + 46, p + 46 + nl))] = { method, csize, off };
    p += 46 + nl + el + cl;
  }
  return async name => {
    const f = files[name]; if (!f) return null;
    const ln = dv.getUint16(f.off + 26, true), le = dv.getUint16(f.off + 28, true), s = f.off + 30 + ln + le;
    const data = u.subarray(s, s + f.csize);
    if (f.method === 0) return data;
    if (f.method === 8) return inflateRaw(data);
    throw new Error('zipmethod');
  };
}
const ent = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, c) => {
  c = c.toLowerCase();
  if (c[0] === '#') { const n = c[1] === 'x' ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10); try { return String.fromCodePoint(n); } catch (e) { return ''; } }
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[c];
});
const textOf = x => { let o = ''; x.replace(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g, (m, t) => { o += t || ''; return m; }); return ent(o); };
const colIdx = ref => { const m = /^([A-Z]+)/i.exec(ref || ''); if (!m) return -1; let n = 0; for (const ch of m[1].toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

function sheetRows(xml, sst) {
  const rows = [];
  xml.replace(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, (m, body) => {
    const r = []; let last = -1;
    (body || '').replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (mm, attrs, inner) => {
      const ref = (/\br="([^"]*)"/.exec(attrs) || [])[1], t = (/\bt="([^"]*)"/.exec(attrs) || [])[1];
      let ci = colIdx(ref); if (ci < 0) ci = last + 1; last = ci;
      let v = '';
      if (inner) {
        if (t === 'inlineStr') v = textOf(inner);
        else {
          const vm = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner); const raw = vm ? vm[1] : '';
          if (t === 's') v = sst[+raw] == null ? '' : sst[+raw];
          else if (t === 'b') v = raw === '1' ? 'TRUE' : 'FALSE';
          else if (t === 'e') v = '';
          else v = ent(raw);
        }
      }
      while (r.length < ci) r.push('');
      r[ci] = v;
      return mm;
    });
    rows.push(r);
    return m;
  });
  return rows;
}

/** .xlsx -> [{name, rows}] (varaq tartibida) */
async function readXlsx(buf) {
  const get = zipIndex(buf), dec = async n => { const b = await get(n); return b ? td.decode(b) : null; };
  const sstXml = await dec('xl/sharedStrings.xml'), sst = [];
  if (sstXml) sstXml.replace(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g, (m, b) => { sst.push(textOf((b || '').replace(/<rPh\b[\s\S]*?<\/rPh>/g, ''))); return m; });
  const wb = await dec('xl/workbook.xml'); if (!wb) throw new Error('notxlsx');
  const rels = (await dec('xl/_rels/workbook.xml.rels')) || '', rmap = {};
  rels.replace(/<Relationship\b([^>]*?)\/?>/g, (m, a) => {
    const id = (/\bId="([^"]*)"/.exec(a) || [])[1], tg = (/\bTarget="([^"]*)"/.exec(a) || [])[1];
    if (id && tg) rmap[id] = tg.replace(/^\/?(xl\/)?/, 'xl/'); return m;
  });
  const out = [];
  const sheets = [];
  wb.replace(/<sheet\b([^>]*?)\/?>/g, (m, a) => {
    sheets.push({ name: ent((/\bname="([^"]*)"/.exec(a) || [])[1] || ''), rid: (/\br:id="([^"]*)"/.exec(a) || [])[1] }); return m;
  });
  for (const s of sheets) {
    const path = rmap[s.rid]; if (!path) continue;
    const x = await dec(path); if (x == null) continue;
    out.push({ name: s.name, rows: sheetRows(x, sst) });
  }
  return out;
}

/** CSV / TSV (qo'shtirnoq, vergul, nuqtali vergul, tab) */
function readCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const cnt = c => first.split(c).length;
  const sep = cnt('\t') > 1 && cnt('\t') >= cnt(';') ? '\t' : cnt(';') > cnt(',') ? ';' : ',';
  const rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === sep) { r.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; r.push(f); rows.push(r); r = []; f = ''; }
    else f += c;
  }
  if (f !== '' || r.length) { r.push(f); rows.push(r); }
  return [{ name: 'csv', rows }];
}

const API = { readXlsx, readCsv, zipIndex };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else g.ZiyoXL = API;
})(typeof window !== 'undefined' ? window : globalThis);
