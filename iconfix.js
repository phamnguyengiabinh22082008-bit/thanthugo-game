// Thần Thú GO – E2 / L2: icon đầu pet & icon vật phẩm 404.
// Khi client xin icon thiếu:
// - /icon/head/pet/NNNNN_*.png -> dùng icon gần nhất cùng pet hoặc cùng hệ.
// - /icon/item/NNNNN_*.png -> dùng icon thay cùng nhóm (phân bón, tinh hoa, rương, ngọc...) để không bị ô màu trơn.
// - ảnh ui/bg/gameui thiếu -> ảnh trong suốt 1x1 (hết lỗi 404 & promise reject null).
// Chỉnh: bones.json  iconFix (true/false). Ghi danh sách thiếu vào thieu_hinh.txt mỗi lần chạy.
const fs = require('fs'), path = require('path');
const ST = require('./star_tables.json'), TB = require('./evo_tables.json').cards;
let CFG = { iconFix: true }; try { Object.assign(CFG, require('./bones.json')); } catch {}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
// Bảng ánh xạ icon vật phẩm thiếu (icon id -> icon id thay có sẵn trong web/resource/assets(_vi)/icon/item)
const ITEM_FALLBACK = {
  '22101': '22001', '22102': '22001', '22103': '22001', '22104': '22001', // phân bón Berry Lam/Tím/Cam/Đỏ -> Tinh Hoa Berry
  '10050': '10057', '10051': '10056', // tinh hoa vòng tay / nước bồi dưỡng pha lê
  '43002': '43003', // hộp ngọc tím 3~5
  '75015': '75023', // ngọc sắc bén -> ngọc an phủ
  '10188': '41003', '10189': '41003', // rương tự chọn thần thú
  '87': '51', // tinh hoa ngọc
};
let cache = null, itemCache = null;
function load(WEB) {
  if (cache) return cache; const m = {};
  ['assets_vi', 'assets'].forEach(r => { const d = path.join(WEB, 'resource', r, 'icon', 'head', 'pet'); try { fs.readdirSync(d).forEach(f => { const k = (f.match(/^(\d{5})_/) || [])[1]; if (k && !m[k]) m[k] = path.join(d, f); }); } catch {} });
  return cache = m;
}
function loadItems(WEB) {
  if (itemCache) return itemCache; const m = {};
  ['assets_vi', 'assets'].forEach(r => { const d = path.join(WEB, 'resource', r, 'icon', 'item'); try { fs.readdirSync(d).forEach(f => { const k = (f.match(/^(\d+)_/) || [])[1]; if (k && !m[k]) m[k] = path.join(d, f); }); } catch {} });
  return itemCache = m;
}
function pick(k, m) {
  const hero = +k.slice(0, 3), ids = Object.keys(m).filter(x => +x.slice(0, 3) === hero).sort();
  if (ids.length) { const lower = ids.filter(x => x <= k).pop(); return m[lower || ids[0]]; }
  const race = (ST.heroes[hero] || {}).race, any = Object.keys(m).filter(x => ((ST.heroes[+x.slice(0, 3)] || {}).race) === race).sort();
  return any.length ? m[any[any.length - 1]] : null;
}
function pickItem(k, im) {
  const mapped = ITEM_FALLBACK[k];
  if (mapped && im[mapped]) return im[mapped];
  // Tìm icon gần nhất cùng chữ số đầu/độ dài
  const ids = Object.keys(im).filter(x => x.length === k.length).sort((a, b) => Math.abs(+a - +k) - Math.abs(+b - +k));
  return ids.length ? im[ids[0]] : null;
}
// trả {file} hoặc {buf} hoặc null (không xử lý)
function resolve(f, WEB) {
  if (!CFG.iconFix || !/^\/resource\/.*\.(png|jpg)$/.test(f)) return null;
  const k = (f.match(/\/icon\/head\/pet\/(\d{5})_/) || [])[1];
  if (k) { const m = load(WEB), p = pick(k, m); return p ? { file: p } : { buf: PNG }; }
  const ik = (f.match(/\/icon\/item\/(\d+)_/) || [])[1];
  if (ik) { const im = loadItems(WEB), p = pickItem(ik, im); return p ? { file: p } : { buf: PNG }; }
  if (/\/resource\/assets(_vi)?\/(icon|bg|ui|gameui)\//.test(f)) return { buf: PNG };
  return null;
}
function report(WEB, out) {
  const m = load(WEB), miss = new Set(); Object.values(TB).forEach(r => { if (!m[String(r[10])]) miss.add(r[10]); });
  try { fs.writeFileSync(out, 'Icon đầu pet thiếu (pet_showing_id), đang dùng icon thay:\n' + [...miss].sort().join('\n') + '\n'); } catch {}
  return miss.size;
}
module.exports = { resolve, report, pick, pickItem, load, loadItems, ITEM_FALLBACK };
