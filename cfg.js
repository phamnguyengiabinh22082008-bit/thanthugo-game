// Trình nạp bảng gốc web/resource/config/cq_*.json (lazy theo từng file nhờ cfg_index.json -> khởi động ~20ms thay vì ~1s)
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'web', 'resource', 'config');
let IDX = null;
const FILES = {}, TABLES = {};
// Client đời 2024 xếp lại cột của một số bảng. cfg_cols.json ghi thứ tự cột mới (n) và cũ (o), ở đây đổi về đúng dạng mà các file server đang đọc:
// có o thì trả về mảng theo thứ tự cũ, cột mới gắn thêm bằng tên; không có o thì trả về đối tượng có tên cột
let COLS = {}; try { COLS = require('./cfg_cols.json'); } catch {}
function convert(name, t) {
  const c = COLS[name]; if (!c || !t) return t;
  const row = r => {
    if (!r || typeof r !== 'object') return r;
    let o = r;
    if (Array.isArray(r) && c.n) { o = {}; c.n.forEach((k, i) => { if (r[i] !== null && r[i] !== undefined) o[k] = r[i]; }); }
    if (!c.o || Array.isArray(o)) return o;
    const a = c.o.map(k => (o[k] === undefined ? null : o[k]));
    Object.keys(o).forEach(k => { if (!c.o.includes(k)) Object.defineProperty(a, k, { value: o[k], enumerable: false }); });
    return a;
  };
  const go = (x, d) => { if (d === 0) return row(x); const o = {}; for (const k in x) if (k !== '_adapter_') o[k] = x[k] && typeof x[k] === 'object' ? go(x[k], d - 1) : x[k]; return o; };
  return go(t, c.d);
}
function index() {
  if (IDX) return IDX;
  try { IDX = require('./cfg_index.json'); return IDX; } catch {}
  IDX = {};
  try {
    fs.readdirSync(DIR).filter(f => /^cq_.*\.json$/.test(f)).sort().forEach(f => {
      const o = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
      Object.keys(o).forEach(k => { IDX[k] = f; });
    });
  } catch (e) { console.log('cfg.js không thấy thư mục config:', e.message); }
  return IDX;
}
function loadFile(f) {
  if (FILES[f]) return FILES[f];
  try {
    const o = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    FILES[f] = true;
    Object.keys(o).forEach(k => { TABLES[k] = convert(k, o[k]); });
    return o;
  } catch (e) { console.log('cfg.js lỗi đọc', f, e.message); return {}; }
}
function get(name) {
  if (TABLES[name]) return TABLES[name];
  const f = index()[name];
  if (f) loadFile(f);
  return TABLES[name] || {};
}
function has(name) { return !!index()[name]; }
function keys(re) { return Object.keys(index()).filter(k => re ? re.test(k) : true); }
function load() { Object.values(index()).forEach(f => loadFile(f)); return TABLES; }
module.exports = { load, get, has, keys, index };
