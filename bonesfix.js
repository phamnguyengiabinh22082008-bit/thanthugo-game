// Thần Thú GO – B2c/E2: pet bị ô tím vì APK thiếu file hình xương (bones/hero). Vá client trong bộ nhớ:
// khi client xin mã hình KHÔNG có file, đổi sang mã gần nhất CÓ file. Quét thư mục thật lúc server chạy => thêm file vào thì tự hết đổi.
// Chỉnh: bones.json  enabled (true/false) | placeholder "race" (pet không có hình nào → mượn hình pet cùng hệ) hoặc "off" hoặc mã cố định vd "h00103" | manual {"h18101":"h18102"} (ghi đè tay)
const fs = require('fs'), path = require('path');
const TB = require('./evo_tables.json').cards, ST = require('./star_tables.json');
const CFG = { enabled: true, placeholder: 'race', manual: {} };
try { Object.assign(CFG, require('./bones.json')); } catch (e) { console.log('bones.json lỗi, dùng mặc định:', e.message); }
if (process.env.TTG_NOBONESFIX === '1') CFG.enabled = false;

function scan(WEB) {
  const have = new Set();
  ['assets_vi', 'assets'].forEach(r => { try { fs.readdirSync(path.join(WEB, 'resource', r, 'bones', 'hero')).forEach(f => { const m = /^(h\d+)_ske_/.test(f) && f.match(/^(h\d+)_ske_/); if (m) have.add(m[1]); }); } catch {} });
  return have;
}
function build(have) {
  const map = {}, byHero = {}, report = { thieuMaDuocDoi: 0, petMuonHinh: [], khongCoHinh: [] };
  Object.keys(TB).forEach(c => { const h = Math.floor(c / 10000); (byHero[h] = byHero[h] || []).push({ code: TB[c][9], star: TB[c][1], c: +c }); });
  const race = h => (ST.heroes[h] || {}).race || 0;
  const donor = {};   // hệ -> mã có hình (thẻ cuối chuỗi của pet đầu tiên có hình)
  Object.keys(byHero).sort((a, b) => a - b).forEach(h => { const ok = byHero[h].filter(x => have.has(x.code)); if (ok.length) { const r = race(h); if (!donor[r]) donor[r] = ok[ok.length - 1].code; } });
  const anyDonor = Object.values(donor)[0];
  Object.keys(byHero).forEach(h => {
    const l = byHero[h].sort((a, b) => a.c - b.c), ok = l.filter(x => have.has(x.code));
    l.forEach(x => {
      if (have.has(x.code) || map[x.code]) return;
      let to;
      if (ok.length) { // thẻ gần sao nhất có hình (ưu tiên bậc thấp hơn gần nhất, rồi bậc cao hơn)
        const lower = ok.filter(y => y.star <= x.star).pop(), higher = ok.find(y => y.star > x.star);
        to = (lower || higher).code;
      } else if (CFG.placeholder === 'race') to = donor[race(h)] || anyDonor;
      else if (CFG.placeholder && CFG.placeholder !== 'off') to = CFG.placeholder;
      if (to) { map[x.code] = to; report.thieuMaDuocDoi++; }
    });
    if (!ok.length) report.khongCoHinh.push(+h); else if (ok.length < l.length) report.petMuonHinh.push(+h);
  });
  Object.assign(map, CFG.manual || {});
  return { map, report };
}
const ANCHOR = 'r.prototype.loadRes=function(t,i,n){var a=this;if(t==this._res&&t&&this._bonesFlag==o||this.clean()';
function patch(d, WEB) {
  if (!CFG.enabled) return { d, n: 0, info: 'tắt' };
  const have = scan(WEB); if (!have.size) return { d, n: 0, info: 'không thấy bones/hero trong web\\resource\\assets' };
  const { map, report } = build(have);
  if (d.indexOf(ANCHOR) < 0) return { d, n: 0, info: 'không tìm thấy hàm loadRes trong main.min.js' };
  const js = 'r.prototype.loadRes=function(t,i,n){t=(' + JSON.stringify(map) + ')[t]||t;var a=this;if(t==this._res&&t&&this._bonesFlag==o||this.clean()';
  return { d: d.split(ANCHOR).join(js), n: 1, info: 'đổi ' + Object.keys(map).length + ' mã hình thiếu; pet không có hình nào: ' + report.khongCoHinh.length, map, report };
}
module.exports = { patch, scan, build, CFG };
