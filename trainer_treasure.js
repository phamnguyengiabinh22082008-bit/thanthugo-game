// Thần Thú GO – Backend Bảo Vật Huấn Luyện Viên (Trainer Treasure 4671–4679).
// Dùng đầy đủ 9 bảng gốc: trainer_treasure_basic_json, lev, refine, refine_cost, quality, debris_up, skill_up, resonance, camp.
const C = require('./cfg');
const ST = require('./star_tables.json');
const CFG = { payCost: true, allTypes: [1, 2, 3, 4, 5, 6] };
try { Object.assign(CFG, require('./trainer_treasure.json')); } catch (e) {}

function applyAttrPairs(out, pairs, h, mul = 1) {
  if (!Array.isArray(pairs)) return;
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i];
    if (!Array.isArray(p) || p.length < 2) continue;
    const k = +p[0], v = Math.round((+p[1] || 0) * mul);
    if (!v) continue;
    if (k === 406 && h && h.ref) out[1] = (out[1] || 0) + Math.round((h.ref[1] || 0) * v / 10000);
    else if (k === 407 && h && h.ref) out[2] = (out[2] || 0) + Math.round((h.ref[2] || 0) * v / 10000);
    else if (k === 409 && h && h.ref) out[35] = (out[35] || 0) + Math.round((h.ref[35] || 0) * v / 10000);
    else out[k] = (out[k] || 0) + v;
  }
}

function make(ctx) { // ctx: { G, heroes, role, BAG }
  const { G, role, BAG } = ctx;
  const levTbl = () => C.get('trainer_treasure_lev_json') || {};
  const refineTbl = () => C.get('trainer_treasure_refine_json') || {};
  const refineCostTbl = () => C.get('trainer_treasure_refine_cost_json') || {};
  const quaTbl = () => C.get('trainer_treasure_quality_json') || {};
  const debrisTbl = () => C.get('trainer_treasure_debris_up_json') || {};
  const skillTbl = () => C.get('trainer_treasure_skill_up_json') || {};
  const resoTbl = () => C.get('trainer_treasure_resonance_json') || {};
  const campTbl = () => C.get('trainer_treasure_camp_json') || {};

  const list = {};
  (CFG.allTypes || [1, 2, 3, 4, 5, 6]).forEach(id => {
    list[id] = {
      type: id,
      lev: id === 1 ? 1 : 0,
      refine_lev: 0,
      qua: 0,
      debris: 0,
      skill_lev: id === 1 ? 1 : 0,
      race_list: id === 1 ? [1] : [],
    };
  });
  role.claw_lev = role.claw_lev || 1;

  // Chuẩn struct packets.json: { type, lev, refine_lev, qua, debris, skill_lev, race_list }
  const ttMsg = t => ({
    type: +t.type,
    lev: +t.lev || 0,
    refine_lev: +t.refine_lev || 0,
    qua: +t.qua || 0,
    debris: +t.debris || 0,
    skill_lev: +t.skill_lev || 0,
    race_list: Array.isArray(t.race_list) ? t.race_list.map(Number).filter(x => x > 0) : [],
  });

  const get = type => {
    const id = +type || 1;
    if (!list[id]) list[id] = { type: id, lev: 0, refine_lev: 0, qua: 0, debris: 0, skill_lev: 0, race_list: [] };
    return list[id];
  };

  function raceOf(h) {
    return (h && ST.heroes[h.hero_id] && ST.heroes[h.hero_id].race) || 0;
  }

  function maxRaceShare() {
    const openNum = Object.values(list).filter(t => (t.lev || 0) > 0).length;
    const ct = campTbl();
    let maxPerRace = 1;
    Object.values(ct).forEach(r => {
      if (r && openNum >= (r.open_num || 1) && (r.race_num || 1) > maxPerRace) maxPerRace = r.race_num;
    });
    return maxPerRace;
  }

  function totalBonus(h) {
    const out = {};
    const lT = levTbl(), rT = refineTbl(), qT = quaTbl(), resT = resoTbl();
    const hRace = raceOf(h);
    let hasAny = false;

    Object.values(list).forEach(t => {
      if (!t || (t.lev || 0) <= 0) return;
      // Nếu bảo vật có chọn hệ (race_list), chỉ số chính của bảo vật buff cho hệ đó (nếu chưa chọn hoặc pet Origin không thuộc 5 hệ thì vẫn nhận phần cơ bản)
      const races = Array.isArray(t.race_list) ? t.race_list : [];
      const raceMatch = !races.length || !hRace || hRace > 5 || races.includes(hRace);

      if (raceMatch) {
        const lRow = (lT[t.type] || {})[t.lev];
        const rRow = (rT[t.type] || {})[t.refine_lev || 0];
        const refineMul = 1 + ((rRow && rRow.refine_rate) || 0) / 10000;
        if (lRow && Array.isArray(lRow[2])) {
          applyAttrPairs(out, lRow[2], h, refineMul);
          hasAny = true;
        }
      }
      if ((t.qua || 0) > 0) {
        const qRow = (qT[t.type] || {})[t.qua];
        if (qRow && Array.isArray(qRow.quality_attr)) {
          applyAttrPairs(out, qRow.quality_attr, h, 1);
          hasAny = true;
        }
      }
    });

    // Cộng hưởng Bảo Vật (trainer_treasure_resonance_json): đủ N bảo vật đạt skill_lev_need -> buff % HP/ATK toàn đội!
    Object.keys(resT).forEach(numKey => {
      const needNum = +numKey || 5;
      const levels = Object.values(resT[numKey] || {}).sort((a, b) => (a.share_lev || 0) - (b.share_lev || 0));
      let best = null;
      levels.forEach(cfg => {
        const okCount = Object.values(list).filter(t => (t.skill_lev || 0) >= (cfg.skill_lev_need || 1)).length;
        if (okCount >= needNum) best = cfg;
      });
      if (best && Array.isArray(best.attr)) {
        applyAttrPairs(out, best.attr, h, 1);
        hasAny = true;
      }
    });

    return hasAny ? out : null;
  }

  G.registerSource('trainer_treasure', h => totalBonus(h));
  const recalcAll = send => {
    const hs = ctx.heroes();
    const updated = [];
    hs.forEach(h => { if (h.ref) { G.recalc(h); updated.push(h); } });
    if (send && updated.length) send(4001, { hero_list: updated.slice(0, 30) });
  };

  function doLevUp(type, send, op) {
    const t = get(type);
    const tbl = levTbl()[t.type] || {};
    const nextLev = (t.lev || 0) + 1;
    const nextRow = tbl[nextLev];
    if (!nextRow) return send(op, { result: 2, trainer_treasure: ttMsg(t) });
    const cost = nextRow[0] || [];
    if (CFG.payCost && BAG && Array.isArray(cost) && cost.length) {
      const pay = BAG.takeItems(cost, send);
      if (!pay.ok) return send(op, { result: 1, trainer_treasure: ttMsg(t) });
    }
    t.lev = nextLev;
    if (t.skill_lev < 1) t.skill_lev = 1;
    if (t.type === 1) role.claw_lev = t.lev;
    recalcAll(send);
    send(op, { result: 0, trainer_treasure: ttMsg(t) });
  }

  const H = {
    4671: (r, send) => doLevUp(+r.type || 1, send, 4671),
    4672: (r, send) => send(4672, { result: 0, data_list: Object.values(list).sort((a, b) => a.type - b.type).map(ttMsg) }),
    4673: (r, send) => doLevUp(+r.type || 1, send, 4673),
    4674: (r, send) => {
      const t = get(+r.type || 1);
      const nextCfg = (refineTbl()[t.type] || {})[(t.refine_lev || 0) + 1];
      if (!nextCfg) return send(4674, { result: 2, refine_result: 0, trainer_treasure: ttMsg(t) });
      if ((t.lev || 0) < (nextCfg.refine_lev_need || 0)) {
        return send(4674, { result: 3, refine_result: 0, trainer_treasure: ttMsg(t) });
      }
      const rawCosts = Array.isArray(r.item_cost) ? r.item_cost : [];
      const merged = {};
      rawCosts.forEach(x => {
        const id = +(x && x.id) || 0, num = Math.max(1, +(x && x.num) || 1);
        if (id) merged[id] = (merged[id] || 0) + num;
      });
      const costPairs = Object.entries(merged).map(([id, n]) => [+id, n]);
      if (!costPairs.length) return send(4674, { result: 1, refine_result: 0, trainer_treasure: ttMsg(t) });
      const rcTbl = refineCostTbl();
      let pts = 0;
      costPairs.forEach(([id, n]) => { pts += ((rcTbl[id] && rcTbl[id].refine) || 5) * n; });
      if (CFG.payCost && BAG) {
        const pay = BAG.takeItems(costPairs, send);
        if (!pay.ok) return send(4674, { result: 1, refine_result: 0, trainer_treasure: ttMsg(t) });
      }
      const need = Math.max(1, +nextCfg.refine_need || 30);
      const rate = Math.min(1, pts / need);
      const ok = Math.random() < rate ? 1 : 0;
      if (ok) {
        t.refine_lev = (t.refine_lev || 0) + 1;
        recalcAll(send);
      }
      send(4674, { result: 0, refine_result: ok, trainer_treasure: ttMsg(t) });
    },
    4675: (r, send) => {
      const itemId = +r.item_id || 0;
      const num = Math.max(1, +r.item_num || 1);
      const cfg = refineCostTbl()[itemId];
      if (!cfg || !Array.isArray(cfg.refine_compose) || !cfg.refine_compose.length) {
        return send(4675, { result: 1, item_id: itemId });
      }
      const costPairs = cfg.refine_compose.map(([id, c]) => [+id, (+c || 1) * num]);
      if (CFG.payCost && BAG) {
        const pay = BAG.takeItems(costPairs, send);
        if (!pay.ok) return send(4675, { result: 1, item_id: itemId });
      }
      if (BAG) BAG.giveItems([[itemId, num]], send);
      send(4675, { result: 0, item_id: itemId });
    },
    4676: (r, send) => {
      const t = get(+r.type || 1);
      const nextCfg = (quaTbl()[t.type] || {})[(t.qua || 0) + 1];
      if (!nextCfg) return send(4676, { result: 2, trainer_treasure: ttMsg(t) });
      const cost = nextCfg.quality_cost || [];
      if (CFG.payCost && BAG && cost.length) {
        const pay = BAG.takeItems(cost, send);
        if (!pay.ok) return send(4676, { result: 1, trainer_treasure: ttMsg(t) });
      }
      t.qua = (t.qua || 0) + 1;
      recalcAll(send);
      send(4676, { result: 0, trainer_treasure: ttMsg(t) });
    },
    4677: (r, send) => {
      const t = get(+r.type || 1);
      const nextCfg = (debrisTbl()[t.type] || {})[(t.debris || 0) + 1];
      if (!nextCfg) return send(4677, { result: 2, trainer_treasure: ttMsg(t) });
      const cost = nextCfg.debris_cost || [];
      if (CFG.payCost && BAG && cost.length) {
        const pay = BAG.takeItems(cost, send);
        if (!pay.ok) return send(4677, { result: 1, trainer_treasure: ttMsg(t) });
      }
      t.debris = (t.debris || 0) + 1;
      recalcAll(send);
      send(4677, { result: 0, trainer_treasure: ttMsg(t) });
    },
    4678: (r, send) => {
      const t = get(+r.type || 1);
      const nextCfg = (skillTbl()[t.type] || {})[(t.skill_lev || 0) + 1];
      if (!nextCfg) return send(4678, { result: 2, trainer_treasure: ttMsg(t) });
      if ((t.lev || 0) < (nextCfg.lev || 0) || (t.refine_lev || 0) < (nextCfg.refine || 0) || (t.debris || 0) < (nextCfg.debris || 0)) {
        return send(4678, { result: 3, trainer_treasure: ttMsg(t) });
      }
      t.skill_lev = (t.skill_lev || 0) + 1;
      recalcAll(send);
      send(4678, { result: 0, trainer_treasure: ttMsg(t) });
    },
    4679: (r, send) => {
      const t = get(+r.type || 1);
      const race = +r.race || 0;
      if (race < 1 || race > 5) return send(4679, { result: 1, trainer_treasure: ttMsg(t) });
      const limit = maxRaceShare();
      // Kiểm tra số bảo vật khác đang chọn cùng hệ race
      const others = Object.values(list).filter(x => x.type !== t.type && Array.isArray(x.race_list) && x.race_list.includes(race));
      if (others.length >= limit) {
        // Giải phóng bảo vật cũ nhất đang chọn hệ này để người chơi đổi mượt
        others[0].race_list = others[0].race_list.filter(x => x !== race);
      }
      t.race_list = [race];
      recalcAll(send);
      send(4679, { result: 0, trainer_treasure: ttMsg(t) });
      send(4672, { result: 0, data_list: Object.values(list).sort((a, b) => a.type - b.type).map(ttMsg) });
    },
  };

  function pushInit(send) {
    send(4672, { result: 0, data_list: Object.values(list).sort((a, b) => a.type - b.type).map(ttMsg) });
  }

  const dump = () => ({ v: 2, claw: role.claw_lev || 1, list });
  const load = d => {
    if (!d) return;
    role.claw_lev = d.claw || 1;
    if (d.list && typeof d.list === 'object') {
      Object.keys(d.list).forEach(k => {
        const src = d.list[k];
        if (!src) return;
        const id = +src.type || +k;
        list[id] = {
          type: id,
          lev: +src.lev || 0,
          refine_lev: +src.refine_lev || 0,
          qua: +src.qua || 0,
          debris: src.debris !== undefined ? +src.debris : (+src.debris_lev || 0),
          skill_lev: +src.skill_lev || 0,
          race_list: Array.isArray(src.race_list) ? src.race_list.map(Number) : (src.race ? [+src.race] : []),
        };
      });
    }
    if (list[1] && list[1].lev > 0) role.claw_lev = list[1].lev;
    recalcAll();
  };
  const getMsg = type => ttMsg(get(type || 1));
  return { handlers: H, dump, load, pushInit, list, getMsg };
}
module.exports = { make, CFG };
