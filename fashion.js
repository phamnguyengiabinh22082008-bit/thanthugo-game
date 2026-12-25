// Thần Thú GO – B9/B11: Skin, Hình tượng, Trang phục, Thú cưỡi (4551–4555, 4571–4573). Bảng: fashion_info_json, fashion_suit_json.
// Cộng chỉ số toàn đội qua nguồn 'skin' của G.calcHero.
const C = require('./cfg');
const CFG = { statPerStar: { 1: 1500, 2: 200, 3: 100, 35: 200, 36: 100 }, statPerStage: { 1: 2500, 2: 350, 3: 150, 35: 350, 36: 150 } };
try { Object.assign(CFG, require('./fashion.json')); } catch (e) { console.log('fashion.json lỗi:', e.message); }
const TYPES = [1, 2, 3, 4]; // 1: nhân vật, 2: pet theo, 3: trang phục, 4: thú cưỡi (mount)

function make(ctx) { // ctx: { G, heroes }
  const { G } = ctx;
  const infoTbl = () => C.get('fashion_info_json');
  const suitTbl = () => C.get('fashion_suit_json');
  const state = {};
  TYPES.forEach(t => { state[t] = { star: 0, exp: 0, use: 1, stages: {} }; });
  const activeSuits = {}; // suit_id -> finish_num

  const typeMsg = t => {
    const s = state[t];
    return {
      type: t,
      star_info: { index: s.use || 1, star: s.star || 0, star_exp: s.exp || 0 },
      stage_list: Object.keys(s.stages).map(idx => ({ index: +idx, stage: s.stages[idx] })),
      use_index: s.use || 1,
    };
  };
  function totalBonus() {
    const m = {};
    let stars = 0, stages = 0;
    TYPES.forEach(t => {
      stars += state[t].star || 0;
      Object.values(state[t].stages).forEach(v => { stages += v || 0; });
    });
    if (!stars && !stages) return null;
    Object.keys(CFG.statPerStar).forEach(k => { m[+k] = (m[+k] || 0) + CFG.statPerStar[k] * stars; });
    Object.keys(CFG.statPerStage).forEach(k => { m[+k] = (m[+k] || 0) + CFG.statPerStage[k] * stages; });
    return m;
  }
  G.registerSource('skin', () => totalBonus());
  const recalcAll = () => ctx.heroes().forEach(h => { if (h.ref) G.recalc(h); });

  const H = {
    4551: (r, send) => send(4551, { fashion_type_list: TYPES.map(typeMsg) }),
    4552: (r, send) => send(4552, typeMsg(r.type || 1)),
    4553: (r, send) => {
      const t = +r.type || 1;
      if (!state[t]) return send(4553, { result: 1, exp_list: [], fashion_type_info: typeMsg(1) });
      const s = state[t];
      const oldStar = s.star;
      s.exp += (r.op_type === 2 ? 100 : 20);
      while (s.exp >= 100) { s.exp -= 100; s.star++; }
      if (s.star !== oldStar) recalcAll();
      send(4001, { hero_list: s.star !== oldStar ? ctx.heroes().slice(0, 6) : [] });
      send(4553, { result: 0, exp_list: [{ star: s.star, star_exp: s.exp, change_value: 20 }], fashion_type_info: typeMsg(t) });
    },
    4554: (r, send) => {
      const t = +r.type || 1, idx = +r.index || 1;
      if (!state[t]) return send(4554, { result: 1, fashion_type_info: typeMsg(1), type: t, index: idx });
      state[t].stages[idx] = (state[t].stages[idx] || 0) + 1;
      recalcAll();
      send(4554, { result: 0, fashion_type_info: typeMsg(t), type: t, index: idx });
    },
    4555: (r, send) => {
      const t = +r.type || 1, idx = +r.index || 1;
      if (!state[t]) return send(4555, { result: 1, type: t, index: idx });
      state[t].use = idx;
      send(4555, { result: 0, type: t, index: idx });
    },
    4571: (r, send) => {
      const st = suitTbl(), list = Object.keys(st).map(sid => ({
        suit_id: +sid, suit_sub_list: [{ need_num: 2, is_active: activeSuits[sid] >= 2 ? 1 : 0 }],
        finish_num: activeSuits[sid] || 0, skill_group_id: 0,
      }));
      send(4571, { result: 0, suit_list: list });
    },
    4572: (r, send) => {
      const sid = +r.suit_id, num = +r.suit_num || 1;
      activeSuits[sid] = Math.max(activeSuits[sid] || 0, num);
      send(4572, { result: 0, cur_suit_info: { suit_id: sid, suit_sub_list: [{ need_num: num, is_active: 1 }], finish_num: activeSuits[sid], skill_group_id: 0 } });
    },
    4573: (r, send) => send(4573, { result: 0 }),
  };
  const dump = () => ({ v: 1, state, activeSuits });
  const load = d => {
    if (!d) return;
    if (d.state) TYPES.forEach(t => { if (d.state[t]) state[t] = d.state[t]; });
    Object.assign(activeSuits, d.activeSuits || {});
    recalcAll();
  };
  return { handlers: H, dump, load, state, totalBonus, infoTbl };
}
module.exports = { make, CFG };
