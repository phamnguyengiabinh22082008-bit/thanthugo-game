// Thần Thú GO – Trái cây (树果) gói 5081–5090 (6.3). Bảng số lấy từ config của client (berry_tables.json).
// Chưa có main.min.js nên: mã result 1-4, giá bón, lượng mỗi lần bón là TỰ ĐẶT (xem mục "giả định" trong THANTHUGO_STATE.md).
const T = require('./berry_tables.json'), FX = require('./berry_fx');   // B6b: kỹ năng bị động quả -> dữ liệu cho trận
const CFG = { startBerries: 8, startItems: [[10012, 200000], [10013, 99], [10014, 99], [10015, 99], [10016, 99], [10017, 99]], raiseSteps: 10, commonRatio: 0.5, ignoreRoleLev: false, giftVersion: 1, giftItems: [[10153, 20]] };
try { Object.assign(CFG, require('./berry.json')); } catch (e) { console.log('berry.json lỗi, dùng mặc định:', e.message); }
const IDS = Object.keys(T.basic).map(Number).sort((a, b) => a - b), ELS = Object.keys(T.attr).map(Number);
const UID0 = 1000000, MAXSTAGE = Object.keys(T.breakup).length, rnd = a => a[Math.floor(Math.random() * a.length)];
const limitOf = (el, st) => { const l = T.attr[el].limit; return l[Math.min(st, l.length - 1)]; };
const canRaise = b => T.basic[b.id].init > 0;
const isBerry = id => !!T.basic[id];

function make(ctx) {                                      // ctx: {bag, role, heroOf, G, send}
  const { bag, role, heroOf, G } = ctx;
  const berries = {}; let nextUid = UID0;
  const attrOf = id => role.attr_list.find(a => a.key === id);
  const have = id => attrOf(id) ? attrOf(id).value : (bag[id] || 0);
  const info = b => ({ uid: b.uid, id: b.id, num: 1, berry_info: [{ stage: b.stage, star: b.star, raise: b.raise, hero_uid: b.hero_uid,
    berry_attr_list: b.rows.map(r => ({ pos: r.pos, element_id: r.el, attr_id: T.attr[r.el].attr_id, attr_value: r.v })) }] });
  function bonus(b) {                                    // trả {loại chỉ số: số}: mọi nguyên tố (HP, công, bạo, né...) đều cộng qua G.calcHero
    const o = {}, put = (id, v) => { const t = G.TYPE(id); o[t] = (o[t] || 0) + v; }, add = l => (l || []).forEach(([id, v]) => put(id, v));
    b.rows.forEach(r => put(T.attr[r.el].attr_id, r.v));
    add(((T.breakup[b.stage] || {}).attr)); add((((T.star[b.id] || {})[b.star] || {}).attr)); return o;
  }
  const bPower = b => G.powerOf(bonus(b));
  function create(id) {
    const bs = T.basic[id], b = { uid: nextUid++, id, stage: 0, star: bs.init, raise: bs.init > 0 ? 0 : -1, hero_uid: 0, rows: [], spent: {} };
    if (bs.init > 0) b.rows.push({ pos: 1, el: rnd(ELS), v: 0 });
    else { const el = id - 70000; b.rows.push({ pos: 1, el, v: Math.round(limitOf(el, 0) * CFG.commonRatio) }); }   // trái cây thường: cố định
    berries[b.uid] = b; return b;
  }
  // ----- gói gửi về client gom 1 lần (4001) -----
  function push() {
    const it = {}, del = new Set(), hs = {}, at = {};
    return { stack(id) { if (attrOf(id)) at[id] = 1; else if ((bag[id] || 0) > 0) { del.delete(id); it[id] = { uid: id, id, num: bag[id] }; } else { delete bag[id]; delete it[id]; del.add(id); } },
      berry(b) { del.delete(b.uid); it[b.uid] = info(b); }, delBerry(u) { delete it[u]; del.add(u); }, hero(h) { hs[h.uid] = h; },
      out() { return { item_list: Object.values(it), del_item_list: [...del], attr_list: Object.keys(at).map(k => ({ key: +k, value: attrOf(+k).value })), hero_list: Object.values(hs) }; } };
  }
  const canPay = l => l.every(([id, n]) => have(id) >= n);
  function pay(l, P) { l.forEach(([id, n]) => { if (attrOf(id)) attrOf(id).value -= n; else bag[id] -= n; P.stack(id); }); }
  function grant(l, P) { l.forEach(([id, n]) => { if (attrOf(id)) attrOf(id).value += n; else bag[id] = (bag[id] || 0) + n; P.stack(id); }); }
  const track = (b, l) => l.forEach(([id, n]) => { if (!attrOf(id)) b.spent[id] = (b.spent[id] || 0) + n; });   // để hoàn lại khi tái sinh
  function apply(h) { if (!h || !h.ref) return; const b = berries[h.berry_eqm]; G.setSrc(h, 'berry', b ? bonus(b) : null); G.recalc(h); }
  function touchHero(b, P) { const h = heroOf(b.hero_uid); if (h) { apply(h); P.hero(h); } }
  function unequip(b, P) { const h = heroOf(b.hero_uid); if (h && h.berry_eqm === b.uid) { h.berry_eqm = 0; apply(h); P.hero(h); } b.hero_uid = 0; P.berry(b); }
  function onHeroGone(uid) { Object.values(berries).forEach(b => { if (b.hero_uid === uid) b.hero_uid = 0; }); }
  const free = b => !b.hero_uid;
  const H = {};
  // 5081 phân giải: xóa trái cây, nhận tinh hoa theo berry_basic.decompose. result 0 ok, 3 không có
  H[5081] = (r, send) => { const P = push(), L = [...new Set(r.uid_list || [])].map(u => berries[u]).filter(Boolean);
    if (!L.length) return send(5081, { result: 3 });
    L.forEach(b => { if (b.hero_uid) unequip(b, P); grant(T.basic[b.id].decomp, P); delete berries[b.uid]; P.delBerry(b.uid); });
    console.log('  phân giải', L.length, 'trái cây'); send(4001, P.out()); send(5081, { result: 0 }); };
  // 5082 mặc: mỗi pet 1 trái cây; trái cây đang ở pet khác thì chuyển sang. result 0 ok, 3 không có
  // BẮT BUỘC gửi 4001 TRƯỚC 5082 để HeroModel/BagModel cập nhật hero.berry_eqm trước khi UI vẽ lại!
  H[5082] = (r, send) => { const b = berries[r.uid], h = heroOf(r.hero_uid); if (!b || !h) return send(5082, { result: 3, uid: r.uid, hero_uid: r.hero_uid });
    const P = push(); if (h.berry_eqm && h.berry_eqm !== b.uid && berries[h.berry_eqm]) unequip(berries[h.berry_eqm], P);
    if (b.hero_uid && b.hero_uid !== h.uid) unequip(b, P);
    b.hero_uid = h.uid; h.berry_eqm = b.uid; apply(h); P.hero(h); P.berry(b);
    console.log('  mặc trái cây', b.id, '-> pet', h.hero_id, 'lực chiến', (h.attr.find(a => a.key === 34) || {}).value); send(4001, P.out()); send(5082, { result: 0, uid: b.uid, hero_uid: h.uid }); };
  H[5090] = (r, send) => { const b = berries[r.uid]; if (!b) return send(5090, { result: 3, uid: r.uid, hero_uid: r.hero_uid });
    const P = push(); unequip(b, P); send(4001, P.out()); send(5090, { result: 0, uid: b.uid, hero_uid: r.hero_uid }); };
  // 5084 bón (num lần): mỗi lần tốn single_cost (100 tinh hoa), mọi dòng +giới hạn/raiseSteps. result 0 ok, 1 không bón được, 2 thiếu tinh hoa, 3 không có, 4 đã đầy
  H[5084] = (r, send) => { const b = berries[r.uid]; if (!b) return send(5084, { result: 3, uid: r.uid, num: 0 });
    if (!canRaise(b)) return send(5084, { result: 1, uid: r.uid, num: 0 });
    const P = push(), one = T.reborn.single_cost; let n = 0, code = 0;
    for (let i = 0; i < Math.max(1, r.num || 1); i++) {
      if (b.rows.every(x => x.v >= limitOf(x.el, b.stage))) { code = n ? 0 : 4; break; }
      if (!canPay(one)) { code = n ? 0 : 2; break; }
      pay(one, P); track(b, one); b.rows.forEach(x => { const l = limitOf(x.el, b.stage); x.v = Math.min(l, x.v + Math.ceil(l / CFG.raiseSteps)); }); b.raise = 1; b.raiseN = (b.raiseN || 0) + 1; n++;   // client coi raise===1 là "đã bón" (isRaise): giữ cờ 0/1, số lần bón nằm ở raiseN
    }
    if (n) { P.berry(b); touchHero(b, P); }
    console.log('  bón trái cây', b.id, n, 'lần', code ? '(mã ' + code + ')' : ''); if (n) send(4001, P.out()); send(5084, { result: code, uid: r.uid, num: n }); };
  // 5085 đột phá: tốn phân bón, +1 bậc, thêm 1 dòng thuộc tính. result 0 ok, 1 đã tối đa/không được, 2 thiếu đồ, 3 không có, 5 thiếu cấp nhân vật
  H[5085] = (r, send) => { const b = berries[r.uid]; if (!b) return send(5085, { result: 3, uid: r.uid });
    const nx = T.breakup[b.stage + 1]; if (!canRaise(b) || !nx) return send(5085, { result: 1, uid: r.uid });
    if (!CFG.ignoreRoleLev && (role.lev || 1) < (nx.lev || 0)) return send(5085, { result: 5, uid: r.uid });
    if (!canPay(nx.cost)) return send(5085, { result: 2, uid: r.uid });
    const P = push(); pay(nx.cost, P); track(b, nx.cost); b.stage++;
    const used = b.rows.map(x => x.el), pool = ELS.filter(e => !used.includes(e)); for (let i = 0; i < nx.rows && b.rows.length < 5; i++) b.rows.push({ pos: b.rows.length + 1, el: rnd(pool), v: 0 });
    P.berry(b); touchHero(b, P); console.log('  đột phá trái cây', b.id, '-> +' + b.stage); send(4001, P.out()); send(5085, { result: 0, uid: r.uid }); };
  // 5086 lên sao: tốn xu + cost_num_1 trái cây cùng loại (list_1) + cost_num_2 trái cây bất kỳ (list_2) theo đúng dòng sao HIỆN TẠI T.star[b.id][b.star] của client!
  H[5086] = (r, send) => { const b = berries[r.uid]; if (!b) return send(5086, { result: 3, uid: r.uid });
    const starTbl = T.star[b.id] || {};
    const nextStarRow = starTbl[b.star + 1]; if (!nextStarRow) return send(5086, { result: 1, uid: r.uid });
    const costRow = starTbl[b.star] || nextStarRow;
    const c1 = costRow.c1 || 0, c2 = costRow.c2 || 0, coin = costRow.coin || 0;
    const ok = u => { const x = berries[u]; return x && x.uid !== b.uid && free(x); };
    const l1 = [...new Set(r.cost_uid_list_1 || [])].filter(u => ok(u) && berries[u].id === b.id), l2 = [...new Set(r.cost_uid_list_2 || [])].filter(u => ok(u) && !l1.includes(u));
    if (l1.length < c1 || l1.length + l2.length < c1 + c2 || (coin > 0 && !canPay([[1, coin]]))) return send(5086, { result: 2, uid: r.uid });
    const P = push(), use = [...l1.slice(0, c1), ...l2.concat(l1.slice(c1)).slice(0, c2)]; if (coin > 0) pay([[1, coin]], P);
    use.forEach(u => { delete berries[u]; P.delBerry(u); }); b.star++; P.berry(b); touchHero(b, P);
    console.log('  lên sao trái cây', b.id, '->', b.star, '(tiêu', use.length, 'trái)'); send(4001, P.out()); send(5086, { result: 0, uid: r.uid }); };
  // 5087 tẩy luyện (xem trước): đổi nguyên tố dòng pos sang nguyên tố khác, giữ tỉ lệ bón. 5089 xác nhận thay. result 0 ok, 1 không được, 2 thiếu thuốc, 3 không có
  H[5087] = (r, send) => { const b = berries[r.uid]; if (!b) return send(5087, { result: 3, uid: r.uid, rf_attr: {}, rf_power: 0 });
    const row = b.rows.find(x => x.pos === r.pos), cost = T.reborn.rf_cost.find(x => x[0] === r.pos);
    if (!canRaise(b) || !row || !cost) return send(5087, { result: 1, uid: r.uid, rf_attr: {}, rf_power: 0 });
    if (!canPay([[cost[1], cost[2]]])) return send(5087, { result: 2, uid: r.uid, rf_attr: {}, rf_power: 0 });
    const P = push(); pay([[cost[1], cost[2]]], P); track(b, [[cost[1], cost[2]]]);
    const el = rnd(ELS.filter(e => !b.rows.some(x => x.el === e))), v = Math.round(limitOf(el, b.stage) * row.v / limitOf(row.el, b.stage));
    b.pend = { pos: r.pos, el, v }; const keep = b.rows.map(x => x.pos === r.pos ? b.pend : x), old = b.rows; b.rows = keep; const pw = bPower(b); b.rows = old;
    send(4001, P.out()); send(5087, { result: 0, uid: r.uid, rf_attr: { pos: r.pos, element_id: el, attr_id: T.attr[el].attr_id, attr_value: v }, rf_power: pw }); };
  H[5089] = (r, send) => { const b = berries[r.uid]; if (!b || !b.pend || b.pend.pos !== r.pos) return send(5089, { result: b ? 1 : 3, uid: r.uid });
    const P = push(), row = b.rows.find(x => x.pos === r.pos); row.el = b.pend.el; row.v = b.pend.v; b.pend = null;
    P.berry(b); touchHero(b, P); send(4001, P.out()); send(5089, { result: 0, uid: r.uid }); };
  // 5088/5083 tái sinh: hoàn lại tinh hoa/phân bón/thuốc đã dùng, đưa về bậc 0, sao gốc, chưa bón; tốn reborn_cost (kim cương). Trái cây dùng làm nguyên liệu lên sao KHÔNG hoàn lại
  const refund = b => Object.keys(b.spent).map(k => [+k, b.spent[k]]);
  H[5088] = (r, send) => { const b = berries[r.uid]; send(5088, { result: b ? 0 : 3, uid: r.uid, item_list: b ? refund(b).map(([id, num]) => ({ id, num })) : [] }); };
  H[5083] = (r, send) => { const b = berries[r.uid]; if (!b) return send(5083, { result: 3, uid: r.uid });
    if (!canRaise(b)) return send(5083, { result: 1, uid: r.uid }); if (!canPay(T.reborn.reborn_cost)) return send(5083, { result: 2, uid: r.uid });
    const P = push(); pay(T.reborn.reborn_cost, P); grant(refund(b), P);
    b.stage = 0; b.star = T.basic[b.id].init; b.raise = 0; b.raiseN = 0; b.spent = {}; b.pend = null; b.rows = [{ pos: 1, el: b.rows[0].el, v: 0 }]; P.berry(b); touchHero(b, P);
    console.log('  tái sinh trái cây', b.id); send(4001, P.out()); send(5083, { result: 0, uid: r.uid }); };
  // ----- túi đồ / lưu / khởi tạo -----
  const bagList = () => ({ bag_list: Object.keys(bag).filter(k => bag[k] > 0 && !attrOf(+k)).map(k => ({ uid: +k, id: +k, num: bag[k] })).concat(Object.values(berries).map(info)) });
  const add = id => create(id);
  let giftV = 0;   // phiên bản quà bổ sung đã nhận (giftVersion/giftItems trong berry.json: tăng giftVersion để tặng thêm 1 lần)
  function gift() { if (giftV >= CFG.giftVersion) return; giftV = CFG.giftVersion; (CFG.giftItems || []).forEach(([id, n]) => { bag[id] = (bag[id] || 0) + n; }); console.log('Tặng thêm (berry.json giftItems):', JSON.stringify(CFG.giftItems)); }
  function start() { if (CFG.startBerries > 0) IDS.forEach(id => { for (let i = 0; i < CFG.startBerries; i++) create(id); });
    (CFG.startItems || []).forEach(([id, n]) => { bag[id] = (bag[id] || 0) + n; });
    gift(); console.log('Tặng lần đầu:', Object.keys(berries).length, 'trái cây + vật phẩm nuôi trái cây'); }
  const dump = () => ({ list: Object.values(berries).map(b => ({ uid: b.uid, id: b.id, stage: b.stage, star: b.star, raise: b.raise, raiseN: b.raiseN || 0, hero_uid: b.hero_uid, rows: b.rows, spent: b.spent })), next: nextUid, gift: giftV });
  function load(d) { giftV = d.gift || 0; (d.list || []).filter(b => isBerry(b.id)).forEach(b => { if (b.raiseN === undefined) { b.raiseN = Math.max(0, b.raise); if (b.raise > 1) b.raise = 1; } berries[b.uid] = b; });   // save cũ: raise từng là số lần bón -> đổi sang cờ 0/1
    gift(); nextUid = Math.max(d.next || UID0, ...Object.keys(berries).map(u => +u + 1), UID0);
    Object.values(berries).forEach(b => { const h = b.hero_uid && heroOf(b.hero_uid); if (h) { h.berry_eqm = b.uid; apply(h); } else b.hero_uid = 0; }); }
  // B6b: dữ liệu hiệu ứng cho trận (D2b): quả đang mang của pet h -> kỹ năng bị động theo sao
  const battleData = h => { const b = h && berries[h.berry_eqm]; return b ? FX.fxOfBerry(b.id, b.star, h.uid) : []; };
  return { handlers: H, bagList, add, info, start, dump, load, onHeroGone, berries, bonus, isBerry, battleData };
}
module.exports = { make, isBerry, IDS, T, CFG };
