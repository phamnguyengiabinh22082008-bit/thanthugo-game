// Thần Thú GO – E2 / L2: icon đầu pet & icon vật phẩm 404.
// Khi client xin icon thiếu:
// - /icon/head/pet/NNNNN_*.png -> dùng icon gần nhất cùng pet hoặc cùng hệ.
// - /icon/item/NNNNN_*.png -> dùng icon thay cùng nhóm (phân bón, tinh hoa, rương, ngọc...) để không bị ô màu trơn.
// - ảnh ui/bg/gameui thiếu -> ảnh trong suốt 1x1 (hết lỗi 404 & promise reject null).
// Chỉnh: bones.json  iconFix (true/false). Ghi danh sách thiếu vào thieu_hinh.txt mỗi lần chạy.
const fs = require('fs'), path = require('path');
const ST = require('./star_tables.json'), TB = require('./evo_tables.json').cards, C = require('./cfg');
let CFG = { iconFix: true }; try { Object.assign(CFG, require('./bones.json')); } catch {}
// Ảnh trong suốt 1x1 CHUẨN rgba(0,0,0,0) — trước đây bị lỗi màu tím bán trong suốt gây ô/thanh tím khắp UI!
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIAAAUAAeImBZsAAAAASUVORK5CYII=', 'base64');
const CUSTOM_DIR = path.join(__dirname, 'custom_assets');
const STUDIO_ASSETS = path.join(__dirname, 'studio_assets', 'resource', 'assets');
// Xây bảng tra chuẩn từ hero_evolution_json: head_id (cột 15) <-> hero_id (cột 14) vì 39 pet có mã ảnh khác mã hero_id (vd 123 Pichu -> head 120xx, 168 Hoopa -> head 166xx)
let _headMaps = null;
function getHeadMaps() {
  if (_headMaps) return _headMaps;
  const headToHero = {}, heroToHeads = {};
  try {
    const HE = C.get('hero_evolution_json');
    Object.values(HE).forEach(r => {
      if (!Array.isArray(r) || !r[14] || !r[15]) return;
      const hid = +r[14], hd = String(r[15]);
      if (!headToHero[hd]) headToHero[hd] = hid;
      (heroToHeads[hid] = heroToHeads[hid] || new Set()).add(hd);
    });
  } catch {}
  Object.keys(heroToHeads).forEach(h => { heroToHeads[h] = [...heroToHeads[h]].sort(); });
  return _headMaps = { headToHero, heroToHeads };
}
// Bảng ánh xạ icon vật phẩm thiếu (icon id -> icon id thay có sẵn trong web/resource/assets(_vi)/icon/item)
const ITEM_FALLBACK = {
  '22101': '22001', '22102': '22001', '22103': '22001', '22104': '22001', // phân bón Berry Lam/Tím/Cam/Đỏ -> Tinh Hoa Berry
  '10050': '10057', '10051': '10056', // tinh hoa vòng tay / nước bồi dưỡng pha lê
  '43002': '43003', // hộp ngọc tím 3~5
  '75015': '75023', // ngọc sắc bén -> ngọc an phủ
  '10188': '41003', '10189': '41003', // rương tự chọn thần thú
  '87': '51', // tinh hoa ngọc
};
// Bảng ánh xạ cho pet chưa có file xương/chân dung trên bản APK 1.06 + CDN gốc 2022-01 (tuyệt đối KHÔNG dùng model tự dựng/AI; chỉ dùng 100% file gốc studio!):
// - Wobbuffet (186), Mimikyu (187), Psyduck (188), Origin Rayquaza (301), Origin Lugia (302), Flash Charizard (176): ĐÃ CÓ ĐỦ 100% FILE XƯƠNG GỐC STUDIO trong studio_assets!
const HERO_ALIAS = {
  175: { to: 157 },                    // Flash Ash-Pikachu -> Ash-Pikachu (nguyên bản studio)
  176: { to: 124 },                    // Flash Charizard (đã có xương h501 gốc studio; mượn chân dung Charizard)
  177: { to: 123 },                    // Flash Pichu/Raichu -> Pichu/Raichu (nguyên bản studio)
  178: { to: 122 },                    // Flash Gengar -> Gastly/Gengar (nguyên bản studio)
  179: { to: 125 },                    // Flash Blastoise -> Squirtle/Blastoise (nguyên bản studio)
  180: { to: 126 },                    // Flash Venusaur -> Bulbasaur/Venusaur (nguyên bản studio)
  181: { to: 169 },                    // Flash Arceus -> Arceus (nguyên bản studio)
  182: { to: 151 },                    // Flash Darkrai -> Darkrai (nguyên bản studio)
  183: { to: 152 },                    // Flash Cresselia -> Cresselia (nguyên bản studio)
  184: { to: 141 },                    // Flash Mewtwo -> Mewtwo (nguyên bản studio)
  185: { to: 140 },                    // Flash Mew -> Mew (nguyên bản studio)
  189: { to: 168 },                    // Flash Hoopa -> Hoopa (nguyên bản studio)
  190: { to: 148 },                    // Flash Kyogre -> Kyogre (nguyên bản studio)
  // 6 Pet Origin (301-306): tôn trọng bản gốc tuyệt đối!
  // - 301 Origin Rayquaza & 302 Origin Lugia: dùng ĐÚNG avatar + xương gốc Origin (custom_assets/icon/head/pet/30101.png, 30201.png + studio h30101, h30201)
  // - 303-306 (Dark Mewtwo, Necrozma, Zacian, Calyrex): chưa có file gốc -> để ô đen (origin_black.png), TUYỆT ĐỐI không thay bằng Pokémon khác!
};
const ORIGIN_HEADS = {
  '30101': path.join(CUSTOM_DIR, 'icon', 'head', 'pet', '30101.png'),
  '30201': path.join(CUSTOM_DIR, 'icon', 'head', 'pet', '30201.png'),
  '30301': path.join(CUSTOM_DIR, 'icon', 'head', 'pet', 'origin_black.png'),
  '30401': path.join(CUSTOM_DIR, 'icon', 'head', 'pet', 'origin_black.png'),
  '30501': path.join(CUSTOM_DIR, 'icon', 'head', 'pet', 'origin_black.png'),
  '30601': path.join(CUSTOM_DIR, 'icon', 'head', 'pet', 'origin_black.png'),
};
let cache = null, itemCache = null, skillCache = null;
function load(WEB) {
  if (cache) return cache; const m = {};
  // Ưu tiên 100% ảnh chân dung CHÍNH CHỦ từ APK 1.06 gốc + 4.718 file gốc studio_assets/
  ['assets_vi', 'assets'].forEach(r => { const d = path.join(WEB, 'resource', r, 'icon', 'head', 'pet'); try { fs.readdirSync(d).forEach(f => { const k = (f.match(/^(\d{5})_/) || [])[1]; if (k && !m[k]) m[k] = path.join(d, f); }); } catch {} });
  try { fs.readdirSync(path.join(STUDIO_ASSETS, 'icon', 'head', 'pet')).forEach(f => { const k = (f.match(/^(\d{5})(?:_|\.)/) || [])[1]; if (k && !m[k]) m[k] = path.join(STUDIO_ASSETS, 'icon', 'head', 'pet', f); }); } catch {}
  return cache = m;
}
function loadItems(WEB) {
  if (itemCache) return itemCache; const m = {};
  // Ưu tiên 100% ảnh vật phẩm gốc từ APK 1.06 + studio_assets/ (15 Berry, 18 Soul Heart, 106 Trang bị, 62 Trang sức riêng, 60 Ngọc)
  ['assets_vi', 'assets'].forEach(r => { const d = path.join(WEB, 'resource', r, 'icon', 'item'); try { fs.readdirSync(d).forEach(f => { const k = (f.match(/^(\d+)_/) || [])[1]; if (k && !m[k]) m[k] = path.join(d, f); }); } catch {} });
  try { fs.readdirSync(path.join(STUDIO_ASSETS, 'icon', 'item')).forEach(f => { const k = (f.match(/^(\d+)(?:_|\.)/) || [])[1]; if (k && !m[k]) m[k] = path.join(STUDIO_ASSETS, 'icon', 'item', f); }); } catch {}
  return itemCache = m;
}
function clearCache() { cache = null; itemCache = null; skillCache = null; }
function loadSkills(WEB) {
  if (skillCache) return skillCache; const m = {};
  ['assets_vi', 'assets'].forEach(r => { const d = path.join(WEB, 'resource', r, 'icon', 'skill'); try { fs.readdirSync(d).forEach(f => { const k = (f.match(/^(\d+)_/) || [])[1]; if (k && !m[k]) m[k] = path.join(d, f); }); } catch {} });
  try { fs.readdirSync(path.join(STUDIO_ASSETS, 'icon', 'skill')).forEach(f => { const k = (f.match(/^(\d+)(?:_|\.)/) || [])[1]; if (k && !m[k]) m[k] = path.join(STUDIO_ASSETS, 'icon', 'skill', f); }); } catch {}
  return skillCache = m;
}
function pickForHero(heroId, stageSuffix, m, preferHigh) {
  const { heroToHeads } = getHeadMaps();
  const realHeads = (heroToHeads[heroId] || []).filter(x => m[x]).sort();
  const ids = realHeads.length ? realHeads : Object.keys(m).filter(x => +x.slice(0, 3) === heroId).sort();
  if (!ids.length) return null;
  if (preferHigh) return m[ids[ids.length - 1]];
  const exact = ids.find(x => x.slice(-2) === stageSuffix);
  if (exact) return m[exact];
  const lower = ids.filter(x => x.slice(-2) <= stageSuffix).pop();
  return m[lower || ids[0]];
}
function pick(k, m) {
  const { headToHero } = getHeadMaps();
  const hero = headToHero[k] || +k.slice(0, 3), stage = k.slice(-2) || '01';
  // LUÔN ưu tiên ảnh chân dung CHÍNH CHỦ có sẵn trong APK gốc trước (vd Wobbuffet 18602, Mimikyu 18702, Psyduck 18802)!
  const own = pickForHero(hero, stage, m, false);
  if (own) return own;
  const al = HERO_ALIAS[hero];
  if (al) {
    const aliased = pickForHero(al.to, stage, m, !!al.preferHigh);
    if (aliased) return aliased;
  }
  // Fallback cùng hệ: chọn hero ĐẦU TIÊN cùng hệ có icon thật (khớp với bonesfix.js)
  const race = (ST.heroes[hero] || {}).race;
  const { heroToHeads } = getHeadMaps();
  const sameRace = Object.keys(ST.heroes).map(Number).filter(h => (ST.heroes[h] || {}).race === race).sort((a, b) => a - b);
  for (const h of sameRace) {
    const found = (heroToHeads[h] || []).filter(x => m[x]).sort();
    if (found.length) return m[found[found.length - 1]];
  }
  return null;
}
function pickItem(k, im) {
  // 1. Khớp trực tiếp (ưu tiên ảnh thật trong web/ hoặc custom tạm cho nhóm 0% file trong APK)
  if (im[k]) return im[k];
  // 2. Trang bị thường & Đỏ 5* (72011..72164): DÙNG 100% ẢNH THẬT TRONG APK (72011..72084), GIỮ ĐÚNG Ô (1=Lõi, 2=Rubik, 3=Trang Sức, 4=Cánh)!
  if (/^72\d{2}[1-4]$/.test(k)) {
    const slot = k[4];
    const sameSlot = Object.keys(im).filter(x => /^72\d{2}[1-4]$/.test(x) && x[4] === slot).sort((a, b) => Math.abs(+a - +k) - Math.abs(+b - +k));
    if (sameSlot.length) return im[sameSlot[0]];
  }
  // 3. Thần khí tiến hóa (73[1-3][1-4]x): DÙNG 100% ẢNH THẬT TRONG APK, giữ đúng ô (1..4) và tách 3 bộ bậc theo 3 nghề (Công 7208x / Thủ 7206x / Kỹ năng 7204x)!
  if (/^73([1-3])([1-4])\d$/.test(k)) {
    const career = k[2], slot = k[3];
    const tierByCareer = { '1': '7208', '2': '7206', '3': '7204' };
    const realId = (tierByCareer[career] || '7208') + slot;
    if (im[realId]) return im[realId];
  }
  // 4. Ngọc / Bảo châu (75011..75125): DÙNG 100% 9 ẢNH NGỌC THẬT TRONG APK (không chế ảnh ngọc mới!)
  if (/^75(0[1-9]|1[0-2])[1-5]$/.test(k)) {
    const grp = k.slice(0, 4) + '3';
    if (im[grp]) return im[grp];
    const realOrbFallback = { '7501': '75033', '7504': '75053', '7507': '75083' };
    const fb = realOrbFallback[k.slice(0, 4)];
    if (fb && im[fb]) return im[fb];
  }
  // 5. Soul Heart (90101..90118)
  if (/^901\d{2}$/.test(k) && im[k]) return im[k];
  const mapped = ITEM_FALLBACK[k];
  if (mapped && im[mapped]) return im[mapped];
  // Tìm icon gần nhất cùng chữ số đầu/độ dài
  const ids = Object.keys(im).filter(x => x.length === k.length).sort((a, b) => Math.abs(+a - +k) - Math.abs(+b - +k));
  return ids.length ? im[ids[0]] : null;
}
function resolveCustomUi(f) {
  const m = f.match(/\/gameui\/(9_hero\/hero_origin\/bg_hero_origin_0(?:14|15|21))(?:_[0-9a-f]+)?\.png$/);
  if (!m) return null;
  const p = path.join(CUSTOM_DIR, 'gameui', m[1] + '.png');
  return fs.existsSync(p) ? { file: p } : null;
}
// trả {file} hoặc {buf} hoặc null (không xử lý)
function resolve(f, WEB) {
  if (!CFG.iconFix || !/^\/resource\/.*\.(png|jpg)$/.test(f)) return null;
  const cui = resolveCustomUi(f);
  if (cui) return cui;
  const k = (f.match(/\/icon\/head\/pet\/(\d{5})(?:_|\.)/) || [])[1];
  if (k && ORIGIN_HEADS[k] && fs.existsSync(ORIGIN_HEADS[k])) return { file: ORIGIN_HEADS[k] };
  if (k) { const m = load(WEB), p = pick(k, m); return p ? { file: p } : { buf: PNG }; }
  const ik = (f.match(/\/icon\/item\/(\d+)(?:_|\.)/) || [])[1];
  if (ik && ORIGIN_HEADS[ik] && fs.existsSync(ORIGIN_HEADS[ik])) return { file: ORIGIN_HEADS[ik] };
  if (ik) { const im = loadItems(WEB), p = pickItem(ik, im); return p ? { file: p } : { buf: PNG }; }
  const sk = (f.match(/\/icon\/skill\/(\d+)(?:_|\.)/) || [])[1];
  if (sk) { const sm = loadSkills(WEB), ids = Object.keys(sm).sort((a, b) => Math.abs(+a - +sk) - Math.abs(+b - +sk)); if (ids.length) return { file: sm[ids[0]] }; }
  if (/\/resource\/assets(_vi)?\/(icon|bg|ui|gameui)\//.test(f)) return { buf: PNG };
  return null;
}
function report(WEB, out) {
  const m = load(WEB), miss = new Set(); Object.values(TB).forEach(r => { if (!m[String(r[10])]) miss.add(r[10]); });
  try { fs.writeFileSync(out, 'Icon đầu pet thiếu (pet_showing_id), đang dùng icon thay:\n' + [...miss].sort().join('\n') + '\n'); } catch {}
  return miss.size;
}
// Đồng bộ 100% ảnh đại diện thẻ với ĐÚNG mã xương 3D (bone) mà bonesfix.js sẽ hiển thị (tránh ảnh con này bấm vào ra con khác hoặc lệch bậc tiến hóa)
let _boneMaps = null;
function getBoneMaps() {
  if (_boneMaps) return _boneMaps;
  const headToBone = {}, boneToHeads = {};
  try {
    const HE = C.get('hero_evolution_json');
    Object.values(HE).forEach(r => {
      if (!Array.isArray(r) || !r[15] || !r[23]) return;
      const hd = String(r[15]), bn = String(r[23]);
      if (!headToBone[hd]) headToBone[hd] = bn;
      (boneToHeads[bn] = boneToHeads[bn] || []).includes(hd) || boneToHeads[bn].push(hd);
    });
  } catch {}
  return _boneMaps = { headToBone, boneToHeads };
}
function resolveSyncedHead(urlPath, WEB, boneMap) {
  if (!CFG.iconFix || !boneMap) return null;
  const m = urlPath.match(/\/icon\/head\/pet\/(\d{5})(?:_[0-9a-f]+)?\.png$/);
  if (!m) return null;
  const reqHead = m[1];
  if (ORIGIN_HEADS[reqHead] && fs.existsSync(ORIGIN_HEADS[reqHead])) return { file: ORIGIN_HEADS[reqHead] };
  const files = load(WEB);
  // TÔN TRỌNG BẢN GỐC: nếu APK 1.06 CÓ SẴN file chân dung thật của đúng Pokémon này (vd Wobbuffet 18602, Mimikyu 18702, Psyduck 18802, Zapdos 14201, Celebi 15301...) thì TUYỆT ĐỐI KHÔNG ghi đè bằng hình con khác!
  if (files[reqHead]) return null;
  const { headToHero, heroToHeads } = getHeadMaps();
  const hid = headToHero[reqHead] || +reqHead.slice(0, 3);
  const ownReal = (heroToHeads[hid] || []).filter(h => files[h]).sort();
  if (ownReal.length) return { file: files[ownReal[0]] };
  // Chỉ đồng bộ theo boneMap với các pet hoàn toàn KHÔNG có file chân dung trong APK (Flash 175-185, 189-190 & Origin 301-306)
  const { headToBone, boneToHeads } = getBoneMaps();
  const origBone = headToBone[reqHead];
  if (!origBone) return null;
  const realBone = boneMap[origBone] || origBone;
  const candHeads = boneToHeads[realBone] || [];
  const exactFile = candHeads.map(h => files[h]).find(Boolean);
  if (exactFile) return { file: exactFile };
  if (candHeads.length) {
    const f = pick(candHeads[0], files);
    if (f) return { file: f };
  }
  return null;
}
module.exports = { resolve, resolveSyncedHead, resolveCustomUi, clearCache, report, pick, pickItem, load, loadItems, loadSkills, getHeadMaps, ITEM_FALLBACK, HERO_ALIAS };
