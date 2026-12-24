// Trình nạp bảng gốc web/resource/config/cq_*.json (lazy theo từng file nhờ cfg_index.json -> khởi động ~20ms thay vì ~1s)
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'web', 'resource', 'config');
let IDX = null;
const FILES = {}, TABLES = {};
function index() {
  if (IDX) return IDX;
  try { IDX = require('./cfg_index.json'); return IDX; } catch {}
  IDX = {};
  try {
    fs.readdirSync(DIR).filter(f => /^cq_.*\.json$/.test(f)).sort().forEach(f => {
      const o = loadFile(f);
      Object.keys(o).forEach(k => { IDX[k] = f; });
    });
  } catch (e) { console.log('cfg.js không thấy thư mục config:', e.message); }
  return IDX;
}
function loadFile(f) {
  if (FILES[f]) return FILES[f];
  try {
    const o = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    FILES[f] = o;
    Object.assign(TABLES, o);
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
