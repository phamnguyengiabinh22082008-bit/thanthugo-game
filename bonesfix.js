// Thần Thú GO – B2c/E2: pet bị ô tím vì APK thiếu file hình xương (bones/hero). Vá client trong bộ nhớ:
// khi client xin mã hình KHÔNG có file, đổi sang mã gần nhất CÓ file. Quét thư mục thật lúc server chạy => thêm file vào thì tự hết đổi.
// Chỉnh: bones.json  enabled (true/false) | placeholder "race" (pet không có hình nào → mượn hình pet cùng hệ) hoặc "off" hoặc mã cố định vd "h00103" | manual {"h18101":"h18102"} (ghi đè tay)
const fs = require('fs'), path = require('path');
const TB = require('./evo_tables.json').cards, ST = require('./star_tables.json'), IF = require('./iconfix'), C = require('./cfg');
const CFG = { enabled: true, placeholder: 'race', manual: {} };
try { Object.assign(CFG, require('./bones.json')); } catch (e) { console.log('bones.json lỗi, dùng mặc định:', e.message); }
if (process.env.TTG_NOBONESFIX === '1') CFG.enabled = false;
const STUDIO_HERO_BONES = path.join(__dirname, 'studio_assets', 'resource', 'assets', 'bones', 'hero');
const CN24_BONES = path.join(__dirname, 'cn2024', 'bones'); // hình xương của bản Trung 2024
const CUSTOM_HERO_BONES = path.join(__dirname, 'custom_assets', 'bones', 'hero');
const STUDIO_EFFECT_BONES = path.join(__dirname, 'studio_assets', 'resource', 'assets', 'bones', 'effect');
const CUSTOM_EFFECT_BONES = path.join(__dirname, 'custom_assets', 'bones', 'effect');
// Bộ hiệu ứng bị hỏng PNG hoặc thiếu file trên ổ đĩa (hh4007 = tia sét Zapdos bị cụt dữ liệu ở cả APK 1.06 lẫn CDN gốc -> ánh xạ riêng sang tia sét vàng hh1001)
const BROKEN_EFFECTS = new Set(['hh4007', 'm0056', 'm102', 'm116']);
// Ánh xạ chuẩn TỪNG CHIÊU theo đúng hệ & tính chất nguyên bản (KHÔNG ghép theo số gần nhất gây lỗi mọi tướng bắn Nham Thạch Groudon de2049 / Thiên thạch Deoxys bg008!)
const EFFECT_OVERRIDE = {
  // Nền tuyệt kỹ tối/tập trung sạch — TUYỆT ĐỐI không mượn bg008 (thiên thạch vũ trụ) cho tướng khác
  bg005: 'bg003', bg006: 'bg003', bg007: 'bg003', bg009: 'bg003', bg010: 'bg003', bg011: 'bg003',
  bg012: 'bg003', bg012_1: 'bg003', bg013: 'bg003', bg014: 'bg003', bg015: 'bg003', bg016: 'bg003', bg017: 'bg003', bg018: 'bg003',
  // Điện (Zapdos 142, Ash-Pikachu 157/175)
  hh4007: 'hh1001', e0031: 'e0006', de2057: 'de2044',
  // Nước (Kyogre 148/190, Manaphy 154, Greninja 155, Keldeo 162, Starmie 111, Psyduck 188)
  de2050: 'de2047', dhh2056: 'dhh2018', ds2056: 'ds2022', de2015: 'de2018', dhh2015: 'dhh2016',
  de2040: 'de2019', dhh2040: 'dhh2018', dhh2063: 'dhh2016', ds2063: 'ds2022', hh0063: 'hh4005',
  de2091: 'de2019', e2091: 'e0023', hh2091: 'hh4005',
  // Băng (White Kyurem 159, Calyrex 306)
  de2060: 'de2045', dhh2060: 'dhh2027', ds2060: 'ds2022',
  // Lửa (Ho-Oh 150, Infernape 156, Victini 161, Charizard/Torchic/Entei)
  de2052: 'de2046', dhh2052: 'dhh2046', ds2031: 'ds2028',
  dhh2062: 'dhh2028', ds2062: 'ds2028', e0062: 'e0016', hh0062: 'hh0003', s0062: 's0008',
  hh0003_1: 'hh0003',
  // Cỏ / Trị liệu / Lá / Đất (Celebi 153, Shaymin 160, Venusaur 126/180, Zygarde 170, Onix 112, Wobbuffet 186)
  de2003: 'de2001', e0029: 'e0008', hh0029: 'hh0008', s0029: 's0008',
  de2055: 'de2011', dhh2055: 'dhh2011', ds2055: 'ds2011',
  de2061: 'de2001', hh0033: 'hh0008',
  de2084: 'de2043', ds2084: 'ds2034', e2084: 'e0024', hh2084: 'hh1004', s2084: 's0008',
  dhh2038: 'dhh2049', ds2038: 'ds2007',
  de2089: 'de2039', dhh2089: 'dhh2039',
  // Ánh Sáng / Mặt Trăng / Tiên / Siêu Năng (Cresselia 152/183, Jirachi 164, Arceus 169/181, Xerneas 171, Solgaleo 173, Snorlax 158, Abra 108)
  de2054: 'de2042', dhh2054: 'dhh2035',
  de2065: 'de2042', dhh2065: 'dhh2035', ds2065: 'ds2035',
  de2085: 'de2042', dhh2085: 'dhh2035', ds2085: 'ds2035', hh2085: 'hh4005',
  de2087: 'de2042', dhh2087: 'dhh2028', ds2087: 'ds2035', hh2087: 'hh4003', s2087: 's0028',
  dhh2058: 'dhh2008', dhh2059: 'dhh2008',
  e0015: 'e0020', hh0015: 'hh4003', s0015: 's0028',
  f18501: 'e0020', f18502: 'hh4003', f18503: 'f18103', f18504: 'de2042', f18505: 'dhh2035',
  // Bóng Tối / Ma / Không Gian (Deoxys 149, Darkrai 151/182, Meloetta 163, Giratina 167, Palkia 166, Hoopa 168/189, Yveltal 172, Lunala 174, Mimikyu 187)
  de2051: 'de2036', ds2051: 'ds2036', hh0026: 'hh0012',
  de2053: 'de2036', dhh2053: 'dhh2025', hh0027: 'hh0024',
  dhh2064: 'dhh2006', e0064: 'e0019', hh0064: 'hh4003',
  f18201: 'f18202', f18205: 'f18203', f18206: 'f18204',
  f18301: 'f18303', f18302: 'f18304',
  f18403: 'e0019', f18404: 'hh4006', f18405: 'ds2036', f18406: 'de2036', f18407: 'dhh2025',
  de2086: 'de2046', ds2086: 'ds2036', e2086: 'e0014', hh2086: 'hh0014',
  de2088: 'de2036', ds2088: 'ds2036',
  de2090: 'de2007', dhh2090: 'dhh2025', hh2090: 'hh0014',
  // 6 Pet Origin (301-306) — đúng nguyên tố & phong cách từng con
  de30101: 'de2048', dhh30101: 'dhh2007', ds30101: 'ds2036', e30101: 'e0024', hh30101: 'hh0024', s30101: 's2088',
  de30201: 'de2036', dhh30201: 'dhh2018', ds30201: 'ds2036', a30201: 'hh0023', hh30201: 'hh0023',
  de30301: 'de2036', dhh30301: 'dhh2025', ds30301: 'ds2036', a30301: 'hh4006', hh30301: 'hh4006',
  de30401: 'de2042', dhh30401: 'dhh2035', ds30401: 'ds2035', e30401: 'e0020', hh30401: 'hh4003', s30401: 's0028',
  de30501: 'f18104', dhh30501: 'dhh2032', ds30501: 'ds2035', hh30501: 'hh0024', s30501: 's0028',
  de30601: 'de2045', dhh30601: 'dhh2027', ds30601: 'ds2022', hh30601: 'hh4008', s30601: 's0028',
  // Chung
  hh4004_1: 'hh4004', hh4006_1: 'hh4006', m0107: 'm0002',
};

function scan(WEB) {
  const have = new Set();
  ['assets_vi', 'assets'].forEach(r => { try { fs.readdirSync(path.join(WEB, 'resource', r, 'bones', 'hero')).forEach(f => { const m = /^(h\d+)_ske_/.test(f) && f.match(/^(h\d+)_ske_/); if (m) have.add(m[1]); }); } catch {} });
  try { fs.readdirSync(STUDIO_HERO_BONES).forEach(f => { const m = f.match(/^(h\d+)_ske\./); if (m) have.add(m[1]); }); } catch {}
  try { fs.readdirSync(path.join(CN24_BONES, 'hero')).forEach(f => { const m = f.match(/^(h\d+)_ske\./); if (m) have.add(m[1]); }); } catch {}
  try { fs.readdirSync(CUSTOM_HERO_BONES).forEach(f => { const m = f.match(/^(h\d+)_ske\./); if (m) have.add(m[1]); }); } catch {}
  return have;
}
function scanEffects(WEB) {
  const have = new Set();
  ['assets_vi', 'assets'].forEach(r => {
    try {
      const files = fs.readdirSync(path.join(WEB, 'resource', r, 'bones', 'effect'));
      const parts = {};
      files.forEach(f => {
        const m = f.match(/^(.+)_(ske|tex)_[0-9a-f]+\.(dbbin|json|png)$/);
        if (!m) return;
        const code = m[1], kind = m[2] + '.' + m[3];
        (parts[code] = parts[code] || new Set()).add(kind);
      });
      Object.keys(parts).forEach(code => {
        if (BROKEN_EFFECTS.has(code)) return;
        const s = parts[code];
        const hasSke = s.has('ske.dbbin') || s.has('ske.json');
        if (hasSke && s.has('tex.json') && s.has('tex.png')) have.add(code);
      });
    } catch {}
  });
  try {
    const ls = d => { try { return fs.readdirSync(d); } catch { return []; } };
    const sFiles = ls(STUDIO_EFFECT_BONES).concat(ls(path.join(CN24_BONES, 'effect')));
    const sParts = {};
    sFiles.forEach(f => {
      const m = f.match(/^(.+)_(ske|tex)\.(dbbin|json|png)$/);
      if (!m) return;
      (sParts[m[1]] = sParts[m[1]] || new Set()).add(m[2] + '.' + m[3]);
    });
    Object.keys(sParts).forEach(code => {
      if (BROKEN_EFFECTS.has(code)) return;
      const s = sParts[code];
      if ((s.has('ske.dbbin') || s.has('ske.json')) && s.has('tex.json') && s.has('tex.png')) have.add(code);
    });
  } catch {}
  try {
    const cFiles = fs.readdirSync(CUSTOM_EFFECT_BONES);
    const cParts = {};
    cFiles.forEach(f => {
      const m = f.match(/^(.+)_(ske|tex)\.(dbbin|json|png)$/);
      if (!m) return;
      (cParts[m[1]] = cParts[m[1]] || new Set()).add(m[2] + '.' + m[3]);
    });
    Object.keys(cParts).forEach(code => {
      const s = cParts[code];
      if ((s.has('ske.dbbin') || s.has('ske.json')) && s.has('tex.json') && s.has('tex.png')) have.add(code);
    });
  } catch {}
  return have;
}
function buildEffectMap(WEB) {
  const have = scanEffects(WEB), map = {};
  if (!have.size) return map;
  const byPref = {};
  [...have].sort().forEach(b => { const p = b.replace(/\d+.*$/, ''); (byPref[p] = byPref[p] || []).push(b); });
  const fallbackByPref = {
    hh: 'hh1001', e: 'e0006', s: 's0007', b: 'b0004', bg: 'bg003',
    de: 'de2044', dhh: 'dhh2026', ds: 'ds2026', dsh: 'ds2026',
    m: 'm0002', f: 'f2001', hj: 'hj009', x: 'b0005', a: 'a0001',
  };
  const hasEff = code => have.has(code) || (/_[1-9]$/.test(code) && have.has(code.slice(0, -2)));
  // Chỉ áp dụng EFFECT_OVERRIDE khi mã gốc (hoặc file gốc của biến thể _1/_2 như bg012_1, b0022_2) chưa có file thực
  Object.keys(EFFECT_OVERRIDE).forEach(k => { if (!hasEff(k) && hasEff(EFFECT_OVERRIDE[k])) map[k] = EFFECT_OVERRIDE[k]; });
  BROKEN_EFFECTS.forEach(k => {
    if (map[k]) return;
    const p = k.replace(/\d+.*$/, ''), list = byPref[p] || [];
    map[k] = (fallbackByPref[p] && have.has(fallbackByPref[p])) ? fallbackByPref[p] : (list[0] || 'hh1001');
  });
  const mapOne = cell => {
    if (typeof cell !== 'string' || /\.(png|jpg)$/i.test(cell) || !/^[a-z]+\d+/i.test(cell)) return;
    if (hasEff(cell) || map[cell]) return;
    const p = cell.replace(/\d+.*$/, ''), list = byPref[p] || [];
    const base = cell.replace(/_\d+$/, '');
    if (have.has(base)) { map[cell] = base; return; }
    const num = parseInt(cell.replace(/^\D+/, ''), 10) || 0;
    if (list.length) {
      const near = list.slice().sort((a, b) => Math.abs((parseInt(a.replace(/^\D+/, ''), 10) || 0) - num) - Math.abs((parseInt(b.replace(/^\D+/, ''), 10) || 0) - num))[0];
      map[cell] = near;
    } else if (fallbackByPref[p] && have.has(fallbackByPref[p])) {
      map[cell] = fallbackByPref[p];
    }
  };
  try {
    const FE = C.get('fight_effect_json');
    Object.values(FE).forEach(row => { if (Array.isArray(row)) row.forEach(mapOne); });
  } catch {}
  try {
    const rm = fs.readFileSync(path.join(WEB, 'resource', 'resourceManifest.json'), 'utf8');
    for (const m of rm.matchAll(/([a-z]+\d+(?:_\d+)?)_ske_[0-9a-f]+\.dbbin/gi)) {
      if (!/^h\d+$/i.test(m[1])) mapOne(m[1]);
    }
  } catch {}
  return map;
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
    const al = IF.HERO_ALIAS && IF.HERO_ALIAS[+h];
    const alOk = al && byHero[al.to] ? byHero[al.to].slice().sort((a, b) => a.c - b.c).filter(x => have.has(x.code)) : [];
    l.forEach(x => {
      if (have.has(x.code) || map[x.code]) return;
      let to;
      if (ok.length) { // thẻ gần sao nhất có hình (ưu tiên bậc thấp hơn gần nhất, rồi bậc cao hơn)
        const lower = ok.filter(y => y.star <= x.star).pop(), higher = ok.find(y => y.star > x.star);
        to = (lower || higher).code;
      } else if (alOk.length) { // dùng đúng Pokémon gốc khớp 1-1 với iconfix.js, ưu tiên khớp ĐÚNG bậc tiến hóa (01/02/03)
        if (al.preferHigh) to = alOk[alOk.length - 1].code;
        else {
          const wantSt = x.code.slice(-2);
          const exactSt = alOk.find(y => y.code.slice(-2) === wantSt);
          if (exactSt) to = exactSt.code;
          else {
            const lowerSt = alOk.filter(y => y.code.slice(-2) <= wantSt).pop();
            const higherSt = alOk.find(y => y.code.slice(-2) > wantSt);
            to = (lowerSt || higherSt || alOk[0]).code;
          }
        }
      } else if (CFG.placeholder === 'race') to = donor[race(h)] || anyDonor;
      else if (CFG.placeholder && CFG.placeholder !== 'off') to = CFG.placeholder;
      if (to) { map[x.code] = to; report.thieuMaDuocDoi++; }
    });
    if (!ok.length) report.khongCoHinh.push(+h); else if (ok.length < l.length) report.petMuonHinh.push(+h);
  });
  Object.assign(map, CFG.manual || {});
  // 303-306 chưa có file gốc: dùng ảnh tạm h30x01 trong custom_assets (chỉ phóng to); thiếu cả ảnh tạm thì dùng bóng đen h30000, KHÔNG thay bằng model Pokémon khác!
  if (have.has('h30000')) {
    ['h30301', 'h30401', 'h30501', 'h30601'].forEach(code => { if (!have.has(code)) map[code] = 'h30000'; });
  }
  return { map, report };
}
const ANCHOR = 'r.prototype.loadRes=function(t,i,n){var a=this;if(t==this._res&&t&&this._bonesFlag==o||this.clean()';
const ANCHOR_CREATE = 'r.CreateBones=function(t,o){if(!t)return e.Logger.error("不能创建空的龙骨");';
const ANCHOR_PRELOAD = 'r.PreLoadRes=function(t){if(t&&t.indexOf("png")<0&&t.indexOf("jpg")<0){t="_"==t.charAt(t.length-2)?t.slice(0,-2):t;';
const ANCHOR_PARSE = 'l.parseTextureAtlasData(v,C),l.parseDragonBonesData(T)';
function patch(d, WEB) {
  if (!CFG.enabled) return { d, n: 0, info: 'tắt' };
  const have = scan(WEB); if (!have.size) return { d, n: 0, info: 'không thấy bones/hero trong web\\resource\\assets' };
  const { map, report } = build(have);
  const effMap = buildEffectMap(WEB);
  const fullMap = Object.assign({}, effMap, map);
  if (d.indexOf(ANCHOR) < 0) return { d, n: 0, info: 'không tìm thấy hàm loadRes trong main.min.js' };
  const js = '(r._ttgMap=' + JSON.stringify(fullMap) + '),r.prototype.loadRes=function(t,i,n){t=r._ttgMap[t]||t;if("ds30501"===t||"de30501"===t||"bg016"===t||"dhh30501"===t||"dhh30101"===t||"dhh30201"===t)window.__ttgTriggerFxShake&&window.__ttgTriggerFxShake(t);var a=this;if(t==this._res&&t&&this._bonesFlag==o||this.clean()';
  let out = d.split(ANCHOR).join(js);
  if (out.indexOf('o.prototype.playMovie=function(e){') >= 0) {
    out = out.split('o.prototype.playMovie=function(e){').join('o.prototype.playMovie=function(e){window.__ttgInBattle=!0;');
  }
  if (out.indexOf('this.speed<=0||(e*=this.speed,') >= 0) {
    out = out.split('this.speed<=0||(e*=this.speed,').join('this.speed<=0||(window.__ttgFightSpeed=this.speed,e*=this.speed,');
  }
  if (out.indexOf('this._sceneEffect.clean(),this._base.onClean()') >= 0) {
    out = out.split('this._sceneEffect.clean(),this._base.onClean()').join('this._sceneEffect.clean(),this._base.onClean(),window.__ttgInBattle=!1,window.__ttgStopOriginCutscene&&window.__ttgStopOriginCutscene()');
  }
  if (out.indexOf(ANCHOR_CREATE) >= 0) {
    out = out.split(ANCHOR_CREATE).join('r.CreateBones=function(t,o){t=(r._ttgMap&&r._ttgMap[t])||t;if(!t)return e.Logger.error("不能创建空的龙骨");');
  }
  if (out.indexOf(ANCHOR_PRELOAD) >= 0) {
    out = out.split(ANCHOR_PRELOAD).join(ANCHOR_PRELOAD + 't=(r._ttgMap&&r._ttgMap[t])||t;');
  }
  if (out.indexOf(ANCHOR_PARSE) >= 0) {
    out = out.split(ANCHOR_PARSE).join('l.parseTextureAtlasData(v,C),l.parseDragonBonesData(T instanceof ArrayBuffer&&123===new Uint8Array(T)[0]?JSON.parse(new TextDecoder().decode(T)):T)');
  }
  return { d: out, n: 1, info: 'đổi ' + Object.keys(map).length + ' mã pet + ' + Object.keys(effMap).length + ' mã hiệu ứng (đúng hệ, không còn de2049/bg008 sai loài); pet không có hình: ' + report.khongCoHinh.length, map, effMap, report };
}
let _cachedMap = null;
function getMap(WEB) {
  if (_cachedMap) return _cachedMap;
  if (!CFG.enabled) return _cachedMap = {};
  const have = scan(WEB);
  return _cachedMap = have.size ? build(have).map : {};
}
function clearCache() { _cachedMap = null; }
module.exports = { patch, scan, scanEffects, build, buildEffectMap, getMap, clearCache, CFG };
