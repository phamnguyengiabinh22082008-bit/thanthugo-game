// Thần Thú GO – Tiềm lực / Thiên phú (天赋, B5) gói 5191 mở tầng, 5193 nâng cấp, 5192 đặt lại. Bảng: potential_tables.json (rút từ config client). Chỉnh hệ số trong potential.json.
// 9 tầng (class 1–9), mỗi tầng chọn 1 trong 3 dòng (index 1–3), cấp 1–6. Hiệu ứng là chỉ số % (cộng qua G.setSrc(h,'potential') + calcHero);
// loại cần cả đội hình (cùng phe / cùng nghề) tính lại mỗi khi đổi đội hình; loại theo số bạn còn sống và bị động theo lượt để lại cho D2 (battleData).
const T = require('./potential_tables.json');
const CFG = { startItems: [[10056, 20000000]], payCost: true, checkStar: false, checkPotential: true, resetRefund: 0, pushFirst: true };
try { Object.assign(CFG, require('./potential.json')); } catch (e) { console.log('potential.json lỗi, dùng mặc định:', e.message); }
const RATE = new Set([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 22, 23, 29, 72]);   // chỉ số % lưu x100 (1% = 100)
const CLASSES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function make(ctx) {   // ctx: {bag, role, heroOf, G, heroes(), lineup(), starOf(h)}
  const { bag, role, heroOf, G } = ctx;
  const attrOf = id => role.attr_list.find(a => a.key === id), have = id => attrOf(id) ? attrOf(id).value : (bag[id] || 0);
  const canPay = l => (l || []).every(([id, n]) => have(id) >= n);
  const pay = (l, P) => (l || []).forEach(([id, n]) => { if (attrOf(id)) attrOf(id).value -= n; else bag[id] -= n; P.stack(id); });
  const grant = (l, P) => (l || []).forEach(([id, n]) => { if (attrOf(id)) attrOf(id).value += n; else bag[id] = (bag[id] || 0) + n; P.stack(id); });
  let started = false, gifted = false;
  const hInfo = h => T.hero[h.hero_id] || {}, cfgOf = h => T.skill[h.hero_id];
  const eligible = h => !!cfgOf(h) && (!CFG.checkPotential || (hInfo(h).potential || 0) >= (T.basic.need_potential || 0));
  const talents = h => h.talent_list || (h.talent_list = []);
  const skillOf = (h, t) => { const c = cfgOf(h); return c && c[t.class] && c[t.class][t.index] && c[t.class][t.index][t.lv]; };
  const upCost = (cls, lv) => (T.up[cls] || {})[lv];

  // ----- chỉ số -----
  function fxList(h) {   // các hiệu ứng đang có của pet: [{t, sk, fx}]
    return talents(h).map(t => ({ t, sk: skillOf(h, t) })).filter(x => x.sk).map(x => Object.assign(x, { fx: T.fx[x.sk], ps: T.passive[x.sk] }));
  }
  function teamOf(h) {   // pet khác trong đội hình hiện tại (không tính chính nó); rỗng nếu pet không ở trong đội hình
    const ln = ctx.lineup() || []; if (!ln.some(l => l.uid === h.uid)) return null;
    return ln.filter(l => l.uid !== h.uid).map(l => heroOf(l.uid)).filter(Boolean);
  }
  function stats(h) {   // {loại chỉ số: số cộng} đang kích hoạt
    const out = {}, add = (k, v) => { out[k] = (out[k] || 0) + v; }, ref = h.ref || {}, team = teamOf(h);
    fxList(h).forEach(({ fx }) => { if (!fx) return;
      let times = 0;
      if (fx.cond === 'always') times = 1;
      else if (fx.cond === 'camp') times = team ? Math.min(fx.max, team.filter(o => hInfo(o).race === hInfo(h).race).length) : 0;
      else if (fx.cond === 'career') times = team && team.some(o => hInfo(o).career === fx.n) ? 1 : 0;
      if (!times) return;   // alive_lt / alive_ge: theo số bạn còn sống trong trận -> D2
      fx.st.forEach(([k, v]) => { v *= times;
        if (k === 'hp') add(1, Math.round((ref[1] || 0) * v / 100));
        else if (k === 'atk') { add(2, Math.round((ref[2] || 0) * v / 100)); add(35, Math.round((ref[35] || ref[2] || 0) * v / 100)); }
        else if (k === 'spd') add(24, v);
        else if (k === 'heal') { /* hiệu ứng "tăng lượng trị liệu": chưa có chỉ số riêng -> battleData */ }
        else add(k, RATE.has(k) ? Math.round(v * 100) : v); });
    });
    return out;
  }
  function apply(h) { if (!h || !h.ref) return; const m = stats(h); G.setSrc(h, 'potential', Object.keys(m).length ? m : null); G.recalc(h); }
  function applyAll() { ctx.heroes().forEach(h => { if (talents(h).length || (h.src && h.src.potential)) apply(h); }); }
  // dữ liệu cho D2: hiệu ứng theo số bạn còn sống + bị động theo lượt + heal
  const battleData = h => fxList(h).filter(x => (x.fx && (x.fx.cond.startsWith('alive') || x.fx.st.some(s => s[0] === 'heal'))) || x.ps)
    .map(x => x.ps ? { class: x.t.class, index: x.t.index, lv: x.t.lv, skill_group: x.sk, passive: x.ps.desc } : { class: x.t.class, index: x.t.index, lv: x.t.lv, skill_group: x.sk, cond: x.fx.cond, n: x.fx.n, st: x.fx.st });

  // ----- gói tin -----
  function push() { const it = {}, del = new Set(), hs = {}, at = {};
    return { stack(id) { if (attrOf(id)) at[id] = 1; else if ((bag[id] || 0) > 0) { del.delete(id); it[id] = { uid: id, id, num: bag[id] }; } else { delete bag[id]; delete it[id]; del.add(id); } },
      hero(h) { hs[h.uid] = h; },
      out() { return { item_list: Object.values(it), del_item_list: [...del], attr_list: Object.keys(at).map(k => ({ key: +k, value: attrOf(+k).value })), hero_list: Object.values(hs) }; } }; }
  const reply = (send, P, op, res) => { if (CFG.pushFirst) { send(4001, P.out()); send(op, res); } else { send(op, res); send(4001, P.out()); } };
  const H = {};
  // 5191 mở tầng + chọn dòng. result: 0 ok, 1 thiếu vật phẩm, 2 chưa đủ sao, 3 không có pet/dòng, 4 pet không có tiềm lực, 5 tầng đã mở
  H[5191] = (r, send) => { const h = heroOf(r.hero_uid), cls = r.class, idx = r.index, fail = c => send(5191, { result: c, hero_uid: r.hero_uid, class: cls, index: idx });
    if (!h) return fail(3); if (!eligible(h)) return fail(4);
    const c = cfgOf(h); if (!c[cls] || !c[cls][idx]) return fail(3);
    if (talents(h).some(t => t.class === cls)) return fail(5);
    if (CFG.checkStar && ctx.starOf && ctx.starOf(h) < (T.cond[cls] || 0)) return fail(2);
    const cost = upCost(cls, 0); if (CFG.payCost && !canPay(cost)) return fail(1);
    const P = push(); if (CFG.payCost) pay(cost, P);
    talents(h).push({ class: cls, index: idx, lv: 1 }); talents(h).sort((a, b) => a.class - b.class); apply(h); P.hero(h);
    console.log('  tiềm lực mở tầng', cls, 'dòng', idx, '-> pet', h.hero_id, 'lực chiến', (h.attr.find(a => a.key === 34) || {}).value);
    reply(send, P, 5191, { result: 0, hero_uid: h.uid, class: cls, index: idx }); };
  // 5193 nâng cấp tầng đã mở: result 0 ok, 1 thiếu vật phẩm, 2 đã tối đa, 3 không có
  H[5193] = (r, send) => { const h = heroOf(r.hero_uid), cls = r.class, fail = c => send(5193, { result: c, hero_uid: r.hero_uid, class: cls });
    if (!h) return fail(3); const t = talents(h).find(x => x.class === cls); if (!t) return fail(3);
    const cost = upCost(cls, t.lv); if (!cost || !skillOf(h, { class: cls, index: t.index, lv: t.lv + 1 })) return fail(2);
    if (CFG.payCost && !canPay(cost)) return fail(1);
    const P = push(); if (CFG.payCost) pay(cost, P); t.lv++; apply(h); P.hero(h);
    console.log('  tiềm lực nâng tầng', cls, '-> Lv.' + t.lv, 'pet', h.hero_id, 'lực chiến', (h.attr.find(a => a.key === 34) || {}).value);
    reply(send, P, 5193, { result: 0, hero_uid: h.uid, class: cls }); };
  // 5192 đặt lại: xóa hết tầng, trừ phí hero_talent_basic.cost. result 0 ok, 1 thiếu phí, 3 không có pet
  H[5192] = (r, send) => { const h = heroOf(r.hero_uid); if (!h) return send(5192, { result: 3, hero_uid: r.hero_uid });
    const cost = T.basic.cost; if (CFG.payCost && !canPay(cost)) return send(5192, { result: 1, hero_uid: h.uid });
    const P = push(); if (CFG.payCost) pay(cost, P);
    if (CFG.resetRefund > 0) { const back = []; talents(h).forEach(t => { for (let l = 0; l < t.lv; l++) (upCost(t.class, l) || []).forEach(([id, n]) => back.push([id, Math.floor(n * CFG.resetRefund)])); }); grant(back, P); }
    h.talent_list = []; apply(h); P.hero(h); console.log('  tiềm lực đặt lại pet', h.hero_id);
    reply(send, P, 5192, { result: 0, hero_uid: h.uid }); };

  // ----- lưu / khởi tạo -----
  function giftItems() { (CFG.startItems || []).forEach(([id, n]) => { if (n > 0) bag[id] = (bag[id] || 0) + n; }); gifted = true; }
  function start() { if (!started) { started = true; giftItems(); } }
  const dump = () => ({ v: 1, gift: gifted, list: ctx.heroes().filter(h => talents(h).length).map(h => [h.uid, talents(h).map(t => [t.class, t.index, t.lv])]) });
  function load(d) { started = true; gifted = !!d.gift; if (!gifted) giftItems();
    (d.list || []).forEach(([uid, l]) => { const h = heroOf(uid); if (h) h.talent_list = l.map(([c, i, v]) => ({ class: c, index: i, lv: v })).filter(t => skillOf(h, t)); }); applyAll(); }
  const ready = h => { if (h && !h.talent_list) h.talent_list = []; };
  const onHeroGone = uid => { const h = heroOf(uid); if (h) h.talent_list = []; };
  return { handlers: H, start, dump, load, ready, apply, applyAll, onHeroGone, battleData, stats, eligible };
}
module.exports = { make, T, CFG };
