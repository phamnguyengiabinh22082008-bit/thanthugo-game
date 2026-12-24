// Thần Thú GO – E2: icon đầu pet 404. Khi client xin icon /resource/assets/icon/head/pet/NNNNN_xxx.png mà không có file:
// dùng icon gần nhất cùng pet (cùng 3 số đầu); pet không có icon nào mượn icon pet cùng hệ; ảnh khác thiếu → ảnh trong suốt 1x1 (hết lỗi 404).
// Chỉnh: bones.json  iconFix (true/false). Ghi danh sách thiếu vào thieu_hinh.txt mỗi lần chạy.
const fs = require('fs'), path = require('path');
const ST = require('./star_tables.json'), TB = require('./evo_tables.json').cards;
let CFG = { iconFix: true }; try { Object.assign(CFG, require('./bones.json')); } catch {}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
let cache = null;
function load(WEB) {
  if (cache) return cache; const m = {};
  ['assets_vi', 'assets'].forEach(r => { const d = path.join(WEB, 'resource', r, 'icon', 'head', 'pet'); try { fs.readdirSync(d).forEach(f => { const k = (f.match(/^(\d{5})_/) || [])[1]; if (k && !m[k]) m[k] = path.join(d, f); }); } catch {} });
  return cache = m;
}
function pick(k, m) {
  const hero = +k.slice(0, 3), ids = Object.keys(m).filter(x => +x.slice(0, 3) === hero).sort();
  if (ids.length) { const lower = ids.filter(x => x <= k).pop(); return m[lower || ids[0]]; }
  const race = (ST.heroes[hero] || {}).race, any = Object.keys(m).filter(x => ((ST.heroes[+x.slice(0, 3)] || {}).race) === race).sort();
  return any.length ? m[any[any.length - 1]] : null;
}
// trả {file} hoặc {buf} hoặc null (không xử lý)
function resolve(f, WEB) {
  if (!CFG.iconFix || !/^\/resource\/.*\.png$/.test(f)) return null;
  const m = load(WEB), k = (f.match(/\/icon\/head\/pet\/(\d{5})_/) || [])[1];
  if (k) { const p = pick(k, m); return p ? { file: p } : { buf: PNG }; }
  if (/\/resource\/assets(_vi)?\/(icon|bg|ui)\//.test(f)) return { buf: PNG };
  return null;
}
function report(WEB, out) {
  const m = load(WEB), miss = new Set(); Object.values(TB).forEach(r => { if (!m[String(r[10])]) miss.add(r[10]); });
  try { fs.writeFileSync(out, 'Icon đầu pet thiếu (pet_showing_id), đang dùng icon thay:\n' + [...miss].sort().join('\n') + '\n'); } catch {}
  return miss.size;
}
module.exports = { resolve, report, pick, load };
