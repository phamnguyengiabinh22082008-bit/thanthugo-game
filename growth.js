// Thần Thú GO – lên cấp, tiến hóa pet (GĐ3) + hàm trung tâm chỉ số/lực chiến calcHero (A2). Không có bảng gốc của game nên dùng công thức tự dựng.
// Gốc (chuẩn 1.0): chỉ số trong heroes.json = Lv.100 + thẻ cao nhất trong chuỗi tiến hóa của pet.
const TB = require('./battle_tables.json');
const MAX_LEV = +process.env.TTG_MAXLEV || 200;   // cấp tối đa của pet
const REF_LEV = 100;                              // cấp mà heroes.json đang ghi chỉ số
const DEMOTE = Math.max(0, +process.env.TTG_DEMOTE || 0);   // hạ pet xuống N bậc tiến hóa lúc vào game (để thử tiến hóa)
const SCALE = [1, 2, 3, 35, 36];                  // HP, công, thủ, đặc công, đặc thủ: có co giãn theo cấp/phẩm

// chuỗi thẻ tiến hóa của từng pet: hero_id -> [card_id tăng dần]
const CHAIN = {};
Object.keys(TB.cards).forEach(c => { if (+c >= 1000000) (CHAIN[TB.cards[c][0]] = CHAIN[TB.cards[c][0]] || []).push(+c); });
Object.values(CHAIN).forEach(a => a.sort((x, y) => x - y));

const chainOf = h => CHAIN[h.hero_id] || [];
const posOf = h => chainOf(h).indexOf(h.card_id);                 // -1 nếu thẻ không có trong bảng
const maxPos = h => chainOf(h).length - 1;
const fLev = l => (l + 25) / (REF_LEV + 25);                       // Lv.100 = 1.0, Lv.200 = 1.8
const mQua = (h, p) => maxPos(h) > 0 && p >= 0 ? 0.55 + 0.45 * p / maxPos(h) : 1;   // thẻ cao nhất = 1.0
const get = (h, k) => (h.attr.find(a => a.key === k) || {}).value || 0;

// ===== A2: HÀM TRUNG TÂM calcHero(hero) =====
// Mọi chỉ số/Lực chiến của pet đi qua đây. Mỗi nguồn là 1 hàm con fn(h) trả {attr_id: số cộng}; tắt nguồn: TTG_OFF=orb,star (hoặc SOURCES.x.on=false).
// Module mới (ngọc, tiềm lực...) chỉ cần G.registerSource('orb', h => ({...})) rồi G.recalc(h) khi dữ liệu đổi — không tự cộng chỗ khác.
const PW = require('./power_weight.json');                      // trọng số lực chiến rút từ config gốc (attr_power_weight_json + attr_json)
const TYPE = id => (PW.type[id] !== undefined ? PW.type[id] : +id);   // attr_id (vd 701, 111) -> loại chỉ số (1 HP, 2 công, 4 bạo...)
// Lực chiến theo công thức gốc của client (AttrData.powerCalculate): loại 1 cộng thẳng; loại 2 có hệ số nhân ext_rate
function powerOf(map) {
  let s = 0, ext = 0, add = 0;
  for (const k in map) { const w = PW.w[TYPE(k)]; if (!w) continue; const v = map[k];
    if (w[0] === 1) s += w[1] / 10 * v; else { ext += w[2] / 1e5 * v; add += w[1] / 10 * v; } }
  return Math.floor(s * (1 + ext) + add);
}
const SOURCES = {}, OFF = (process.env.TTG_OFF || '').split(',').map(x => x.trim()).filter(Boolean);
const registerSource = (name, fn, on) => { SOURCES[name] = { fn, on: on !== false && !OFF.includes(name) }; };
// dữ liệu ngoài gắn vào pet theo nguồn: h.src[name] = {attr_id: số}; setSrc(h,'berry',map) rồi recalc(h)
function setSrc(h, name, map) { h.src = h.src || {}; if (!map) { delete h.src[name]; return; }
  const o = {}; Object.keys(map).forEach(k => { const t = TYPE(k); o[t] = (o[t] || 0) + map[k]; }); h.src[name] = o; }
const fromSrc = name => h => (h.src && h.src[name]) || null;
const fLevH = h => fLev(h.lev) / fLev(REF_LEV), fQuaH = h => mQua(h, posOf(h)) / mQua(h, h.refPos);
const scaleOf = (h, f) => { const o = {}; SCALE.forEach(k => { if (h.ref[k] !== undefined) o[k] = h.ref[k] * f; }); return o; };
registerSource('base', h => Object.assign({}, h.ref));                                  // chỉ số gốc (Lv.100 + thẻ cao nhất)
registerSource('lev', h => { const o = scaleOf(h, fLevH(h) - 1); return o; });          // theo cấp pet
registerSource('evo', h => scaleOf(h, fLevH(h) * (fQuaH(h) - 1)));                      // theo bậc tiến hóa (thẻ)
['star', 'trinket', 'potential', 'orb', 'artifact', 'bracelet', 'skin', 'resonance'].forEach(n => registerSource(n, fromSrc(n)));   // chưa làm: rỗng (B1, B4, B5, B3, B7, B4, B9, B8)
registerSource('berry', fromSrc('berry'));                                              // trái cây (berry.js)

// trả về { attrs:{loại:giá trị}, power, by:{nguồn:{loại:số}} } (không sửa hero)
function calcHero(h) {
  const attrs = {}, by = {};
  Object.keys(SOURCES).forEach(n => { const S = SOURCES[n]; if (!S.on) return; const m = S.fn(h) || {}, t = {};
    Object.keys(m).forEach(k => { const ty = TYPE(k); t[ty] = (t[ty] || 0) + m[k]; attrs[ty] = (attrs[ty] || 0) + m[k]; }); by[n] = t; });
  Object.keys(attrs).forEach(k => { attrs[k] = SCALE.includes(+k) ? Math.max(1, Math.round(attrs[k])) : Math.round(attrs[k]); if (!attrs[k] && !SCALE.includes(+k)) delete attrs[k]; });
  attrs[24] = attrs[24] || 100;
  return { attrs, power: powerOf(attrs), by };
}
const power = h => powerOf(Object.fromEntries(h.attr.filter(a => a.key !== 34).map(a => [a.key, a.value])));
// ghi kết quả calcHero vào pet (h.attr) + Lực chiến (attr 34); gọi mỗi khi cấp/thẻ/nguồn nào đó đổi
function recalc(h) {
  const r = calcHero(h); h.attr.length = 0;
  Object.keys(r.attrs).forEach(k => h.attr.push({ key: +k, value: r.attrs[k] }));
  h.attr.push({ key: 34, value: r.power }); return r;
}

// gọi 1 lần lúc nạp pet: ghi nhớ chỉ số gốc, (tùy chọn) hạ phẩm để thử tiến hóa
function init(h) {
  if (!h.attr.length) return;
  h.ref = {}; h.attr.forEach(a => { if (a.key !== 34 && a.key !== 24) h.ref[a.key] = a.value; });
  h.refPos = Math.max(0, posOf(h));
  const c = chainOf(h);
  if (DEMOTE && c.length > 1) h.card_id = c[Math.max(0, posOf(h) - DEMOTE)];
  recalc(h);
}

let capFn = null; const setCapFn = f => { capFn = f; }; const capOf = h => (capFn ? capFn(h) : MAX_LEV);   // B2: trần cấp theo thẻ (evo.js đặt hàm này)
const levelCost = h => 1000 * h.lev;                // xu cho mỗi cấp
// kết quả: {ok, code, cost}  code: 1 = đã tối đa, 2 = không đủ xu
function levelUp(h, coins) {
  if (h.lev >= capOf(h)) return { ok: false, code: 1 };
  const cost = levelCost(h);
  if (coins < cost) return { ok: false, code: 2 };
  h.lev++; h.real_lev = h.lev; recalc(h);
  return { ok: true, code: 0, cost };
}
// kết quả: {ok, code}  code: 1 = pet không thể tiến hóa nữa (đã đạt thẻ cao nhất hoặc không có trong bảng)
function evolve(h) {
  const p = posOf(h);
  if (p < 0 || p >= maxPos(h)) return { ok: false, code: 1 };
  h.card_id = chainOf(h)[p + 1]; recalc(h);
  return { ok: true, code: 0 };
}

// tạo pet mới (vd: rút từ hộp) giống mẫu tpl nhưng cấp/thẻ khác; chỉ số gốc lấy từ mẫu rồi tính lại
function spawn(tpl, uid, lev, card) {
  const h = { uid, hero_id: tpl.hero_id, lev, real_lev: lev, card_id: card, attr: tpl.attr.map(a => ({ key: a.key, value: a.value })), src: {},
              ref: Object.assign({}, tpl.ref), refPos: tpl.refPos };
  recalc(h); return h;
}

module.exports = { SCALE, fLevH, fQuaH, setCapFn, capOf, MAX_LEV, DEMOTE, chainOf, posOf, maxPos, power, powerOf, TYPE, calcHero, registerSource, setSrc, SOURCES, recalc, init, levelCost, levelUp, evolve, spawn };
