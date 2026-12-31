// Thần Thú GO – Ngọc / Bảo châu (宝珠) gói 5131–5137 (B3). Bảng số rút từ config client (orb_tables.json). Chỉnh hệ số trong orb.json.
// Chỉ số ngọc đi qua G.setSrc(h,'orb',...) + G.recalc (nguồn 'orb' của calcHero, growth.js). Hiệu ứng theo lượt của bộ: chưa có trong config -> xem battleData() (cho D2).
const T = require('./orb_tables.json');
const CFG = { startPerId: 9, startItems: [[51, 100000]], growMain: 1.35, growRand: 1.15, randRange: { 2: [40, 80], 3: [70, 140], 4: [100, 200], 5: [150, 300] },
  unlockGodSlots: true, godItems: [71011, 71012, 71013, 71014], checkSlotLev: true, autoSuit: true, suitPercentOn: 'suit', pushFirst: true };
try { Object.assign(CFG, require('./orb.json')); } catch (e) { console.log('orb.json lỗi, dùng mặc định:', e.message); }
const IDS = Object.keys(T.basic).map(Number).sort((a, b) => a - b), UID0 = 2000000, PCT = { 1006: 1, 1007: 2, 1009: 35 };   // attr % của chỉ số ngọc -> loại chỉ số gốc
const isOrb = id => !!T.basic[id], rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
const SUITS = Object.keys(T.suit).map(Number).sort((a, b) => b - a).sort((a, b) => T.suit[b].groups.length - T.suit[a].groups.length);   // bộ nhiều ô trước
const DEFAULT_POS = {
  1: { need_lev: 60, need_star: 0, t: { 1: [1, 2], 2: [1], 3: [2], 4: [1, 2] } },
  2: { need_lev: 240, need_star: 9, t: { 1: [1], 2: [2], 3: [1], 4: [2] } },
};

function make(ctx) {                                    // ctx: {bag, role, heroOf, G}
  const { bag, role, heroOf, G } = ctx, orbs = {}; let nextUid = UID0;
  const attrOf = id => role.attr_list.find(a => a.key === id), have = id => attrOf(id) ? attrOf(id).value : (bag[id] || 0);
  const lvMul = (o, g) => Math.pow(g, o.lev - 1);
  // thuộc tính của 1 viên: [[attr_id, giá trị]] theo cấp
  const attrsOf = o => T.basic[o.id].main.map(([a, v]) => [a, Math.round(v * lvMul(o, CFG.growMain))]).concat(o.rnd.map(([a, v]) => [a, Math.round(v * lvMul(o, CFG.growRand))]));
  const typeMap = list => { const m = {}; list.forEach(([a, v]) => { const t = G.TYPE(a); m[t] = (m[t] || 0) + v; }); return m; };
  const powerOfOrb = o => G.powerOf(typeMap(attrsOf(o)));
  const info = o => ({ uid: o.uid, id: o.id, num: 1, orb_info: [{ lev: o.lev, orb_attr_list: attrsOf(o).map(([key, value]) => ({ key, value })), hero_uid: o.hero_uid || 0, power: powerOfOrb(o), is_lock: o.lock || 0 }] });
  function create(id, lev) {
    const b = T.basic[id], q = id % 10, r = CFG.randRange[q] || [0, 0], o = { uid: nextUid++, id, lev: lev || 1, hero_uid: 0, pos: 0, eqm: 0, rnd: [] };
    const pool = b.pool.slice(); for (let i = 0; i < b.nrand && pool.length; i++) o.rnd.push([pool.splice(Math.floor(Math.random() * pool.length), 1)[0], rnd(r[0], r[1])]);
    orbs[o.uid] = o; return o;
  }
  // ----- ô của pet -----
  const posTblOf = h => (h && T.pos[h.hero_id]) || DEFAULT_POS;
  const slotCfg = (h, pos) => posTblOf(h)[pos];
  function slotType(h, pos, eqm) { const c = slotCfg(h, pos), t = c && c.t[eqm] || [2]; return t.length === 2 ? 3 : t[0] === 1 ? 1 : 2; }
  function ready(h) {                                   // gọi cho mọi pet: tạo danh sách ô + (tùy chọn) mở khóa ô thần khí để ô ngọc dùng được (B7 sẽ thay)
    if (!h) return;
    if (!h.hero_orb_list || !h.hero_orb_list.length) {
      const pt = posTblOf(h);
      h.hero_orb_list = Object.keys(pt).map(Number).sort().map(pos => ({ pos, uid_list: [0, 0, 0, 0] }));
    }
    if (!h.hero_orb_suit_list) h.hero_orb_suit_list = [];
    if (!h.orbPrefer) h.orbPrefer = [];
    if (CFG.unlockGodSlots && !(h.hero_god_item && h.hero_god_item.length)) h.hero_god_item = CFG.godItems.slice();
  }
  const slotOf = (h, pos) => (h.hero_orb_list || []).find(s => s.pos === pos);
  const worn = h => { const r = []; (h.hero_orb_list || []).forEach(s => s.uid_list.forEach(u => { if (u && orbs[u]) r.push(orbs[u]); })); return r; };
  // ----- bộ ngọc: bộ người chơi chọn (5136) giữ lại nếu còn hợp lệ, phần còn lại tự dò -----
  function findSuit(sid, free) {                        // free: ngọc chưa dùng; trả mảng ngọc đủ các nhóm của bộ hoặc null
    const use = [], left = free.slice(); for (const g of T.suit[sid].groups) { const i = left.findIndex(o => T.basic[o.id].group === g); if (i < 0) return null; use.push(left.splice(i, 1)[0]); } return use; }
  function resuit(h) {
    let free = worn(h).sort((a, b) => b.lev - a.lev), res = [];
    const take = (sid) => { const u = findSuit(sid, free); if (u) { res.push({ suit_id: sid, uid_list: u.map(o => o.uid) }); free = free.filter(o => !u.includes(o)); } };
    (h.orbPrefer || []).forEach(take); if (CFG.autoSuit) SUITS.forEach(sid => { if (!res.some(x => x.suit_id === sid)) take(sid); });
    h.hero_orb_suit_list = res; h.orbPrefer = (h.orbPrefer || []).filter(s => res.some(x => x.suit_id === s));
  }
  // ----- cộng chỉ số -----
  function bonus(h) {
    const m = {}, add = (a, v) => { m[a] = (m[a] || 0) + v; };
    worn(h).forEach(o => attrsOf(o).forEach(([a, v]) => add(a, v)));
    (h.hero_orb_suit_list || []).forEach(s => {
      const os = s.uid_list.map(u => orbs[u]).filter(Boolean), mn = Math.min(...os.map(o => o.lev)), src = CFG.suitPercentOn === 'all' ? worn(h) : os, sum = typeMap(src.flatMap(attrsOf));
      Object.keys(T.suit[s.suit_id].lv).forEach(l => { if (mn >= +l) T.suit[s.suit_id].lv[l].forEach(([a, v]) => { if (PCT[a]) add(PCT[a], Math.round((sum[PCT[a]] || 0) * v / 10000)); else add(a, v); }); });
    });
    return m;
  }
  function apply(h) { if (!h || !h.ref) return; resuit(h); const m = bonus(h); G.setSrc(h, 'orb', Object.keys(m).length ? m : null); G.recalc(h); }
  // dữ liệu cho D2 (trận): bộ nào đang kích, cấp nhỏ nhất, các mốc đã đạt, thuộc tính theo mốc. Hiệu ứng theo lượt của video (mỗi 4 lượt +10%...) CHƯA CÓ trong config -> chưa xác minh.
  const battleData = h => (h.hero_orb_suit_list || []).map(s => { const os = (s.uid_list || []).map(u => orbs[u]).filter(Boolean); if (!os.length || !T.suit[s.suit_id]) return null; const mn = Math.min(...os.map(o => o.lev)); return { suit_id: s.suit_id, name: T.suit[s.suit_id].name, stats: Object.keys(T.suit[s.suit_id].lv).filter(l => mn >= +l).flatMap(l => T.suit[s.suit_id].lv[l]), minLev: mn, tiers: Object.keys(T.suit[s.suit_id].lv).map(Number).filter(l => mn >= l) }; }).filter(Boolean);
  // ----- gói gửi về client gom 1 lần (4001) -----
  function push() { const it = {}, del = new Set(), hs = {}, at = {};
    return { stack(id) { if (attrOf(id)) at[id] = 1; else if ((bag[id] || 0) > 0) { del.delete(id); it[id] = { uid: id, id, num: bag[id] }; } else { delete bag[id]; delete it[id]; del.add(id); } },
      orb(o) { del.delete(o.uid); it[o.uid] = info(o); }, delOrb(u) { delete it[u]; del.add(u); }, hero(h) { hs[h.uid] = h; },
      out() { return { item_list: Object.values(it), del_item_list: [...del], attr_list: Object.keys(at).map(k => ({ key: +k, value: attrOf(+k).value })), hero_list: Object.values(hs) }; } }; }
  const canPay = l => l.every(([id, n]) => have(id) >= n);
  const pay = (l, P) => l.forEach(([id, n]) => { if (attrOf(id)) attrOf(id).value -= n; else bag[id] -= n; P.stack(id); });
  const grant = (l, P) => l.forEach(([id, n]) => { if (attrOf(id)) attrOf(id).value += n; else bag[id] = (bag[id] || 0) + n; P.stack(id); });
  const reply = (send, P, op, res) => { if (CFG.pushFirst) { send(4001, P.out()); send(op, res); } else { send(op, res); send(4001, P.out()); } };
  function takeOff(o, P) { const h = heroOf(o.hero_uid); if (h) { const s = slotOf(h, o.pos); if (s && s.uid_list[o.eqm - 1] === o.uid) s.uid_list[o.eqm - 1] = 0; apply(h); P.hero(h); } o.hero_uid = 0; o.pos = 0; o.eqm = 0; P.orb(o); }
  // đặt ngọc o vào ô (pos, eqm) của pet h. Trả mã lỗi hoặc 0. result: 0 ok, 1 ô/loại không hợp lệ, 2 chưa đủ cấp pet, 3 không có pet/ngọc
  function putOn(h, o, pos, eqm, P) {
    const s = slotOf(h, pos); if (!s || eqm < 1 || eqm > 4) return 1;
    const st = slotType(h, pos, eqm), ty = T.basic[o.id].type; if (st !== 3 && st !== ty) return 1;
    if (CFG.checkSlotLev && h.lev < (slotCfg(h, pos).need_lev || 0)) return 2;
    if (o.hero_uid) takeOff(o, P);
    const old = orbs[s.uid_list[eqm - 1]]; if (old) takeOff(old, P);
    s.uid_list[eqm - 1] = o.uid; o.hero_uid = h.uid; o.pos = pos; o.eqm = eqm; return 0;
  }
  const H = {};
  // 5131 mặc: result 0 ok, 1 sai ô/loại, 2 thiếu cấp pet, 3 không có
  H[5131] = (r, send) => { const h = heroOf(r.hero_uid), o = orbs[r.item_uid]; if (!h || !o) return send(5131, { result: 3, hero_uid: r.hero_uid });
    ready(h);
    const P = push(), c = putOn(h, o, r.pos, r.eqm_pos, P); if (c) return send(5131, { result: c, hero_uid: h.uid });
    apply(h); P.hero(h); P.orb(o); console.log('  mặc ngọc', o.id, 'Lv.' + o.lev, '-> pet', h.hero_id, 'ô', r.pos + '/' + r.eqm_pos, 'lực chiến', (h.attr.find(a => a.key === 34) || {}).value); reply(send, P, 5131, { result: 0, hero_uid: h.uid }); };
  H[5132] = (r, send) => { const h = heroOf(r.hero_uid), s = h && slotOf(h, r.pos), o = s && orbs[s.uid_list[r.eqm_pos - 1]]; if (!o) return send(5132, { result: 3, hero_uid: r.hero_uid });
    const P = push(); takeOff(o, P); console.log('  gỡ ngọc', o.id, 'khỏi pet', h.hero_id); reply(send, P, 5132, { result: 0, hero_uid: h.uid }); };
  // 5133 mặc tự động: mỗi ô trống mở được nhận viên tốt nhất (cấp, phẩm) đúng loại
  H[5133] = (r, send) => { const h = heroOf(r.hero_uid); if (!h) return send(5133, { result: 3, hero_uid: r.hero_uid }); const P = push(); let n = 0;
    (h.hero_orb_list || []).forEach(s => { for (let e = 1; e <= 4; e++) { if (s.uid_list[e - 1]) continue;
      const st = slotType(h, s.pos, e), best = Object.values(orbs).filter(o => !o.hero_uid && (st === 3 || T.basic[o.id].type === st)).sort((a, b) => b.lev - a.lev || b.id % 10 - a.id % 10 || a.uid - b.uid)[0];
      if (best && !putOn(h, best, s.pos, e, P)) { n++; P.orb(best); } } });
    apply(h); P.hero(h); console.log('  mặc ngọc tự động', n, 'viên'); reply(send, P, 5133, { result: 0, hero_uid: h.uid }); };
  H[5134] = (r, send) => { const h = heroOf(r.hero_uid); if (!h) return send(5134, { result: 3, hero_uid: r.hero_uid }); const P = push(); worn(h).forEach(o => takeOff(o, P)); h.orbPrefer = [];
    apply(h); P.hero(h); reply(send, P, 5134, { result: 0, hero_uid: h.uid }); };
  // 5135 nâng cấp: item_uid + 2 viên cùng id, cùng cấp, chưa mặc bị tiêu; tốn xu. result 0 ok, 1 không hợp lệ/đã tối đa, 2 thiếu xu, 3 không có
  H[5135] = (r, send) => { const o = orbs[r.item_uid]; if (!o) return send(5135, { result: 3 });
    const mats = [...new Set(r.item_uid_list || [])].map(u => orbs[u]).filter(m => m && m !== o && m.id === o.id && m.lev === o.lev && !m.hero_uid && !m.lock), g = T.grade[o.lev];
    if (o.lev >= T.basic[o.id].limit || !g || mats.length < g.num) return send(5135, { result: 1 });
    if (!canPay(g.cost)) return send(5135, { result: 2 });
    const P = push(); pay(g.cost, P); mats.slice(0, g.num).forEach(m => { delete orbs[m.uid]; P.delOrb(m.uid); }); o.lev++; P.orb(o);
    const h = heroOf(o.hero_uid); if (h) { apply(h); P.hero(h); }
    console.log('  nâng ngọc', o.id, '-> Lv.' + o.lev); reply(send, P, 5135, { result: 0 }); };
  // 5136 chọn bộ: mặc các viên theo danh sách rồi ghi nhớ bộ đã chọn. result 0 ok, 1 sai, 3 không có
  H[5136] = (r, send) => { const h = heroOf(r.hero_uid); if (!h) return send(5136, { result: 3, hero_uid: r.hero_uid }); ready(h); const P = push(); let code = 0;
    (r.orb_suit_choose || []).forEach(ch => { (ch.choose_list || []).forEach(c => { const o = orbs[c.item_uid]; if (!o) { code = 3; return; } const e = putOn(h, o, c.pos, c.eqm_pos, P); if (e) code = e; else P.orb(o); });
      if (T.suit[ch.suit_id] && !h.orbPrefer.includes(ch.suit_id)) h.orbPrefer.unshift(ch.suit_id); });
    apply(h); P.hero(h); console.log('  chọn bộ ngọc', JSON.stringify((r.orb_suit_choose || []).map(x => x.suit_id)), '->', h.hero_orb_suit_list.map(x => x.suit_id).join(',') || 'không có bộ', 'mã', code);
    reply(send, P, 5136, { result: code, hero_uid: h.uid }); };
  // 5137 phân giải: viên chưa mặc -> tinh hoa (item 51) theo bảng hero_orb_decompose. result 0 ok, 1 không có viên hợp lệ
  H[5137] = (r, send) => { const L = [...new Set(r.item_uid_list || [])].map(u => orbs[u]).filter(o => o && !o.hero_uid && !o.lock); if (!L.length) return send(5137, { result: 1 });
    const P = push(); L.forEach(o => { const q = T.basic[o.id].q, tb = T.decomp[q] || T.decomp[5] || {}, it = (tb[o.lev] || []); grant(it, P); delete orbs[o.uid]; P.delOrb(o.uid); });
    console.log('  phân giải', L.length, 'ngọc'); reply(send, P, 5137, { result: 0 }); };
  // ----- hộp ngọc (4024): item_eqm_compound_json + item_use_json 13001/13002; trọng số theo config, cấp theo hộp -----
  const isBox = id => !!(T.box || {})[id];
  const wpick = l => { let t = l.reduce((s, e) => s + e[1], 0), r = Math.random() * t; for (const e of l) { if ((r -= e[1]) < 0) return e; } return l[l.length - 1]; };
  H[4024] = (r, send) => { const it = r.item || {}, b = (T.box || {})[it.id], n = Math.max(1, it.num || 1);
    if (!b || (bag[it.id] || 0) < n) return send(4024, { result: 0, item: [] });
    const P = push(), got = []; bag[it.id] -= n; P.stack(it.id);
    for (let i = 0; i < n * b.n; i++) { const e = wpick(b.list), o = create(e[0], e[2]); P.orb(o); got.push({ type: 1, id: o.id, num: 1 }); }
    console.log('  mở hộp ngọc', it.id, 'x' + n, '->', got.length, 'viên'); send(4024, { result: 0, item: got }); send(4001, P.out()); };
  function giftBoxes() { (CFG.startBoxes || []).forEach(([id, n]) => { if (n > 0) bag[id] = (bag[id] || 0) + n; }); gifted = true; }
  let gifted = false;
  // ----- túi / lưu / khởi tạo -----
  const bagItems = () => Object.values(orbs).map(info), add = (id, lev) => create(id, lev);
  function start() { IDS.forEach(id => { for (let i = 0; i < CFG.startPerId; i++) create(id); }); (CFG.startItems || []).forEach(([id, n]) => { if (n > 0) bag[id] = (bag[id] || 0) + n; });
    giftBoxes(); console.log('Tặng lần đầu:', Object.keys(orbs).length, 'ngọc (' + CFG.startPerId + ' viên mỗi loại)'); }
  const dump = () => ({ list: Object.values(orbs).map(o => ({ uid: o.uid, id: o.id, lev: o.lev, hero_uid: o.hero_uid, pos: o.pos, eqm: o.eqm, rnd: o.rnd })), next: nextUid,
    prefer: Object.keys(prefer()).map(u => [+u, prefer()[u]]), boxGift: gifted });
  const prefer = () => { const m = {}; ctx.heroes().forEach(h => { if (h.orbPrefer && h.orbPrefer.length) m[h.uid] = h.orbPrefer; }); return m; };
  function load(d) { (d.list || []).filter(o => isOrb(o.id)).forEach(o => { orbs[o.uid] = o; });
    nextUid = Math.max(d.next || UID0, ...Object.keys(orbs).map(u => +u + 1), UID0); (d.prefer || []).forEach(([u, p]) => { const h = heroOf(u); if (h) h.orbPrefer = p; });
    const hs = new Set(); Object.values(orbs).forEach(o => { const h = o.hero_uid && heroOf(o.hero_uid), s = h && slotOf(h, o.pos);
      if (h && s && !s.uid_list[o.eqm - 1]) { s.uid_list[o.eqm - 1] = o.uid; hs.add(h); } else { o.hero_uid = 0; o.pos = 0; o.eqm = 0; } });
    hs.forEach(apply); if (!d.boxGift) giftBoxes(); }
  function onHeroGone(uid) { Object.values(orbs).forEach(o => { if (o.hero_uid === uid) { o.hero_uid = 0; o.pos = 0; o.eqm = 0; } }); }
  return { handlers: H, bagItems, add, info, start, dump, load, onHeroGone, ready, apply, battleData, orbs, isOrb, isBox, gradeOf: o => (o.lev < T.basic[o.id].limit ? T.grade[o.lev] : null) };
}
module.exports = { make, isOrb, IDS, T, CFG };
