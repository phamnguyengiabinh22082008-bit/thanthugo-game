// Thần Thú GO – Vòng tay (手环, B4): gói 4691 thông tin, 4692 nâng cấp vòng tay, 4694 nâng cấp tinh thể theo hệ (race 1–5), 4693 đặt lại tinh thể.
// Bảng: bracelet_tables.json (rút từ wristband_*_json). Chỉnh: bracelet.json. Chỉ số cộng cho MỌI pet (vòng tay) + pet cùng hệ (tinh thể) qua nguồn 'bracelet' của calcHero.
// Quy ước (tự đặt, CHƯA XÁC MINH): nâng từ cấp L lên L+1 tốn cost ghi ở dòng L; vòng tay tối đa 200, tinh thể tối đa 40; bỏ điều kiện mở (z_lev) của wristband_open_json.
// Mã result tự đặt: 0 ok, 1 thiếu vật phẩm, 2 đã tối đa, 3 hệ không hợp lệ.
const T = require('./bracelet_tables.json'), ST = require('./star_tables.json');
const CFG = { startItems: [[21201, 2000000], [21202, 500000]], startLev: 1, startCrystalLev: 1, payCost: true, resetRefund: 1 };
try { Object.assign(CFG, require('./bracelet.json')); } catch (e) { console.log('bracelet.json lỗi, dùng mặc định:', e.message); }
const KEY = { 1201: 1, 1202: 2, 1204: 35 };   // attr_id bảng -> chỉ số pet (HP, công, đặc công); 125/126 (PVP) giữ nguyên id
const RACES = [1, 2, 3, 4, 5], MAXLEV = Object.keys(T.lev).length, MAXC = 40;

function make(ctx) {
  const { bag, role, G } = ctx;
  const attrOf = id => role.attr_list.find(a => a.key === id), have = id => attrOf(id) ? attrOf(id).value : (bag[id] || 0);
  const canPay = l => (l || []).every(([id, n]) => have(id) >= n);
  const pay = (l, P, s = 1) => (l || []).forEach(([id, n]) => { if (attrOf(id)) attrOf(id).value += s * n; else bag[id] = (bag[id] || 0) + s * n; P.stack(id); });
  let lev = CFG.startLev, cr = {}, started = false;
  RACES.forEach(r => cr[r] = CFG.startCrystalLev);
  const raceOf = h => (ST.heroes[h.hero_id] || {}).race;
  const add = (o, [id, v]) => { const k = KEY[id] || id; o[k] = (o[k] || 0) + v; };
  function stats(h) {   // chỉ số vòng tay cho 1 pet
    const o = {}; if (lev > CFG.startLev) ((T.lev[lev] || [])[1] || []).forEach(a => add(o, a));   // cấp khởi đầu = chưa nâng = chưa cộng (giữ chỉ số gốc heroes.json)
    const r = raceOf(h), c = r && T.crystal[r] && cr[r] > CFG.startCrystalLev && T.crystal[r][cr[r]]; if (c) c[1].forEach(a => add(o, a));
    return o;
  }
  G.registerSource('bracelet', h => stats(h));
  const recalcAll = () => ctx.heroes().forEach(h => { if (h.ref) G.recalc(h); });
  function push() { const it = {}, del = new Set(), at = {};
    return { stack(id) { if (attrOf(id)) at[id] = 1; else if ((bag[id] || 0) > 0) { del.delete(id); it[id] = { uid: id, id, num: bag[id] }; } else { delete bag[id]; delete it[id]; del.add(id); } },
      out(hs) { return { item_list: Object.values(it), del_item_list: [...del], attr_list: Object.keys(at).map(k => ({ key: +k, value: attrOf(+k).value })), hero_list: hs }; } }; }
  const info = () => ({ lev, race_list: RACES.map(r => ({ race: r, lev: cr[r] })) });
  const H = {};
  H[4691] = (r, send) => send(4691, info());
  H[4692] = (r, send) => {   // nâng cấp vòng tay
    if (lev >= MAXLEV) return send(4692, { result: 2, lev });
    const cost = T.lev[lev][0]; if (CFG.payCost && !canPay(cost)) return send(4692, { result: 1, lev });
    const P = push(); if (CFG.payCost) pay(cost, P, -1); lev++; recalcAll();
    console.log('  vòng tay -> Lv.' + lev); send(4001, P.out(ctx.heroes())); send(4692, { result: 0, lev }); };
  H[4694] = (r, send) => {   // nâng cấp tinh thể theo hệ
    const R = r.race; if (!RACES.includes(R)) return send(4694, { result: 3, race: R });
    if (cr[R] >= MAXC) return send(4694, { result: 2, race: R });
    const cost = T.crystal[R][cr[R]][0]; if (CFG.payCost && !canPay(cost)) return send(4694, { result: 1, race: R });
    const P = push(); if (CFG.payCost) pay(cost, P, -1); cr[R]++; recalcAll();
    console.log('  tinh thể hệ', R, '-> Lv.' + cr[R]); send(4001, P.out(ctx.heroes())); send(4694, { result: 0, race: R }); };
  H[4693] = (r, send) => {   // đặt lại tinh thể về cấp đầu: trừ phí re_cost của cấp hiện tại, hoàn resetRefund × vật phẩm đã tiêu
    const R = r.race; if (!RACES.includes(R)) return send(4693, { result: 3, race: R });
    const fee = T.crystal[R][cr[R]][2]; if (CFG.payCost && !canPay(fee)) return send(4693, { result: 1, race: R });
    const P = push(); if (CFG.payCost) pay(fee, P, -1);
    const back = {}; for (let l = CFG.startCrystalLev; l < cr[R]; l++) T.crystal[R][l][0].forEach(([id, n]) => { back[id] = (back[id] || 0) + Math.floor(n * CFG.resetRefund); });
    pay(Object.entries(back).map(([id, n]) => [+id, n]), P, 1); cr[R] = CFG.startCrystalLev; recalcAll();
    console.log('  đặt lại tinh thể hệ', R); send(4001, P.out(ctx.heroes())); send(4693, { result: 0, race: R }); };
  const giftItems = () => (CFG.startItems || []).forEach(([id, n]) => { if (n > 0) bag[id] = (bag[id] || 0) + n; });
  const dump = () => ({ v: 1, lev, cr, gift: started });
  function load(d) { started = true; if (d) { lev = Math.min(MAXLEV, d.lev || lev); Object.assign(cr, d.cr || {}); } if (d && !d.gift) giftItems(); recalcAll(); }
  const start = () => { if (!started) { started = true; giftItems(); } };
  return { handlers: H, dump, load, start, stats, info, setLev: v => { lev = v; recalcAll(); } };
}
module.exports = { make, T, CFG };
