// Thần Thú GO – Backend Thời Trang / Hình Tượng / Pet Theo / Thú Cưỡi / Cánh / Bộ Sưu Tập (4551–4555, 4571–4573).
// Sử dụng đủ 5 bảng cấu hình gốc: fashion_info_json, fashion_up_star_json, fashion_cos_up_stage_json, fashion_suit_json, fashion_suit_skill_json.
const C = require('./cfg');
const CFG = { payCost: true };
try { Object.assign(CFG, require('./fashion.json')); } catch (e) {}
const TYPES = [1, 2, 3, 4]; // 1: nhân vật, 2: pet theo, 3: thú cưỡi, 4: cánh/balo

function applyAttrPairs(out, pairs, h) {
  if (!Array.isArray(pairs)) return;
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i];
    if (!Array.isArray(p) || p.length < 2) continue;
    const k = +p[0], v = +p[1] || 0;
    if (!v) continue;
    if (k === 406 && h && h.ref) out[1] = (out[1] || 0) + Math.round((h.ref[1] || 0) * v / 10000);
    else if (k === 407 && h && h.ref) out[2] = (out[2] || 0) + Math.round((h.ref[2] || 0) * v / 10000);
    else if (k === 409 && h && h.ref) out[35] = (out[35] || 0) + Math.round((h.ref[35] || 0) * v / 10000);
    else out[k] = (out[k] || 0) + v;
  }
}

function make(ctx) { // ctx: { G, heroes, BAG, role, unlockTitle }
  const { G, BAG, role } = ctx;
  const infoTbl = () => C.get('fashion_info_json') || {};
  const starTbl = () => C.get('fashion_up_star_json') || {};
  const stageTbl = () => C.get('fashion_cos_up_stage_json') || {};
  const suitTbl = () => C.get('fashion_suit_json') || {};
  const suitSkillTbl = () => C.get('fashion_suit_skill_json') || {};

  const state = {};
  TYPES.forEach(t => { state[t] = { star: 0, exp: 0, use: 1, stages: {} }; });
  // activeSuits: suit_id -> [need_num, ...] (hoặc dạng cũ suit_id -> finish_num vẫn tương thích ngược!)
  const activeSuits = {};

  function syncRoleFashion() {
    if (!role) return;
    role.fashion_use_list = TYPES.map(t => {
      const idx = (state[t] && state[t].use) || 1;
      const stg = (state[t] && state[t].stages && state[t].stages[idx]) || 0;
      return { type: t, index: idx, stage: stg };
    });
  }

  function isOwned(t, idx) {
    const s = state[t];
    if (!s) return false;
    if ((s.stages && (s.stages[idx] || 0) > 0)) return true;
    const inf = (infoTbl()[t] || {})[idx];
    if (!inf) return idx === 1;
    if (inf.unlock_star >= 0) return (s.star || 0) >= inf.unlock_star;
    return false;
  }

  function suitActiveNums(sid) {
    const v = activeSuits[sid];
    if (Array.isArray(v)) return v;
    if (typeof v === 'number' && v > 0) {
      const grp = suitTbl()[sid] || {};
      return Object.keys(grp).map(Number).filter(n => n > 0 && n <= v);
    }
    return [];
  }

  function suitMsg(sid) {
    const grp = suitTbl()[sid];
    if (!grp) return null;
    const nums = Object.keys(grp).map(Number).filter(n => n > 0).sort((a, b) => a - b);
    const first = grp[nums[0]];
    const conds = (first && Array.isArray(first.suit_condition)) ? first.suit_condition : [];
    let finishNum = 0;
    let minStage = 999;
    conds.forEach(([t, idx]) => {
      if (isOwned(t, idx)) {
        finishNum++;
        const stg = (state[t] && state[t].stages && state[t].stages[idx]) || 1;
        if (stg < minStage) minStage = stg;
      }
    });
    const act = suitActiveNums(sid);
    const subList = nums.map(n => ({ need_num: n, is_active: act.includes(n) ? 1 : 0 }));
    let skillGroupId = 0;
    if (conds.length > 0 && finishNum >= conds.length && act.length > 0) {
      const skMap = suitSkillTbl()[sid] || {};
      const stages = Object.keys(skMap).map(Number).filter(n => n > 0).sort((a, b) => a - b);
      for (let i = 0; i < stages.length; i++) {
        if (minStage >= stages[i]) skillGroupId = (skMap[stages[i]] && skMap[stages[i]].skill_group_id) || skillGroupId;
      }
    }
    return {
      suit_id: +sid,
      suit_sub_list: subList,
      finish_num: finishNum,
      skill_group_id: skillGroupId,
    };
  }

  const typeMsg = t => {
    const s = state[t] || { star: 0, exp: 0, use: 1, stages: {} };
    return {
      type: t,
      star_info: { index: s.use || 1, star: s.star || 0, star_exp: s.exp || 0 },
      stage_list: Object.keys(s.stages || {}).filter(idx => s.stages[idx] > 0).map(idx => ({ index: +idx, stage: s.stages[idx] })),
      use_index: s.use || 1,
    };
  };

  function totalBonus(h) {
    const out = {};
    const stTbl = starTbl(), cosTbl = stageTbl(), sTbl = suitTbl();
    let hasAny = false;
    TYPES.forEach(t => {
      const s = state[t];
      if (!s) return;
      if (s.star > 0 && stTbl[t] && stTbl[t][s.star]) {
        applyAttrPairs(out, stTbl[t][s.star][1], h);
        hasAny = true;
      }
      const cMap = cosTbl[t] || {};
      Object.keys(s.stages || {}).forEach(idx => {
        const lv = s.stages[idx] || 0;
        if (lv > 0 && cMap[idx] && cMap[idx][lv] && cMap[idx][lv].attr) {
          applyAttrPairs(out, cMap[idx][lv].attr, h);
          hasAny = true;
        }
      });
    });
    Object.keys(activeSuits).forEach(sid => {
      const grp = sTbl[sid];
      if (!grp) return;
      suitActiveNums(sid).forEach(n => {
        if (grp[n] && grp[n].attrs) {
          applyAttrPairs(out, grp[n].attrs, h);
          hasAny = true;
        }
      });
    });
    return hasAny ? out : null;
  }

  G.registerSource('skin', h => totalBonus(h));
  const recalcAll = send => {
    const hs = ctx.heroes();
    const updated = [];
    hs.forEach(h => { if (h.ref) { G.recalc(h); updated.push(h); } });
    if (send && updated.length) send(4001, { hero_list: updated.slice(0, 30) });
  };

  function getUseList() {
    return TYPES.map(t => {
      const idx = (state[t] && state[t].use) || 1;
      const stg = (state[t] && state[t].stages && state[t].stages[idx]) || 0;
      return { type: t, index: idx, stage: stg };
    });
  }

  const H = {
    4551: (r, send) => send(4551, { fashion_type_list: TYPES.map(typeMsg) }),
    4552: (r, send) => send(4552, { fashion_type_info: typeMsg(+r.type || 1) }),
    4553: (r, send) => {
      const t = +r.type || 1;
      const s = state[t];
      const tbl = starTbl()[t];
      if (!s || !tbl) return send(4553, { result: 1, exp_list: [], fashion_type_info: typeMsg(1) });
      const row = tbl[s.star];
      const nextRow = tbl[s.star + 1];
      if (!row || !nextRow) return send(4553, { result: 2, exp_list: [], fashion_type_info: typeMsg(t) });

      const maxSteps = r.op_type === 2 ? 20 : 1;
      const expList = [];
      const oldStar = s.star;
      for (let step = 0; step < maxSteps; step++) {
        const cur = tbl[s.star];
        const nxt = tbl[s.star + 1];
        if (!cur || !nxt) break;
        const cost = cur[2] || [];
        if (CFG.payCost && BAG && cost.length) {
          const pay = BAG.takeItems(cost, send);
          if (!pay.ok) {
            if (step === 0) return send(4553, { result: 1, exp_list: [], fashion_type_info: typeMsg(t) });
            break;
          }
        }
        const needExp = Math.max(1, +cur[3] || 100);
        const addExp = Math.max(1, +cur[4] || 100);
        // Cơ hội bạo kích nhẹ x1.5 / x2 giống bản gốc
        const crit = Math.random() < 0.15 ? 2 : 1;
        const gain = addExp * crit;
        s.exp += gain;
        let leveled = false;
        while (s.exp >= needExp && tbl[s.star + 1]) {
          s.exp -= needExp;
          s.star++;
          leveled = true;
          break;
        }
        expList.push({ star: s.star, star_exp: s.exp, change_value: Math.min(255, gain) });
        if (leveled && r.op_type === 2) break;
      }
      if (s.star !== oldStar) recalcAll(send);
      send(4553, { result: 0, exp_list: expList, fashion_type_info: typeMsg(t) });
    },
    4554: (r, send) => {
      const t = +r.type || 1, idx = +r.index || 1;
      const s = state[t];
      if (!s) return send(4554, { result: 1, fashion_type_info: typeMsg(1), type: t, index: idx });
      const curStage = s.stages[idx] || 0;
      const cfgMap = (stageTbl()[t] || {})[idx] || {};
      const curCfg = cfgMap[curStage];
      const nextCfg = cfgMap[curStage + 1];
      if (!curCfg || !nextCfg) return send(4554, { result: 2, fashion_type_info: typeMsg(t), type: t, index: idx });
      const cost = curCfg.cost || [];
      if (CFG.payCost && BAG && cost.length) {
        const pay = BAG.takeItems(cost, send);
        if (!pay.ok) return send(4554, { result: 1, fashion_type_info: typeMsg(t), type: t, index: idx });
      }
      s.stages[idx] = curStage + 1;
      recalcAll(send);
      send(4554, { result: 0, fashion_type_info: typeMsg(t), type: t, index: idx });
      send(4571, { result: 0, suit_list: Object.keys(suitTbl()).map(suitMsg).filter(Boolean) });
    },
    4555: (r, send) => {
      const t = +r.type || 1, idx = +r.index || 1;
      if (!state[t]) return send(4555, { result: 1, type: t, index: idx });
      if (!isOwned(t, idx)) return send(4555, { result: 2, type: t, index: idx });
      state[t].use = idx;
      syncRoleFashion();
      send(4555, { result: 0, type: t, index: idx });
      send(4552, { fashion_type_info: typeMsg(t) });
    },
    4571: (r, send) => {
      const st = suitTbl();
      const list = Object.keys(st).map(suitMsg).filter(Boolean);
      send(4571, { result: 0, suit_list: list });
    },
    4572: (r, send) => {
      const sid = +r.suit_id, num = +r.suit_num || 2;
      const grp = suitTbl()[sid];
      if (!grp || !grp[num]) return send(4572, { result: 1, cur_suit_info: { suit_id: sid, suit_sub_list: [], finish_num: 0, skill_group_id: 0 } });
      const info = suitMsg(sid);
      if (info.finish_num < num) return send(4572, { result: 2, cur_suit_info: info });
      const cur = new Set(suitActiveNums(sid));
      cur.add(num);
      activeSuits[sid] = [...cur].sort((a, b) => a - b);
      // Mở khóa danh hiệu đi kèm bộ sưu tập nếu đạt mốc cao nhất
      const maxNum = Math.max(...Object.keys(grp).map(Number));
      if (num >= maxNum && grp[num].suit_title && ctx.unlockTitle) {
        ctx.unlockTitle(grp[num].suit_title, send);
      }
      recalcAll(send);
      send(4572, { result: 0, cur_suit_info: suitMsg(sid) });
    },
    4573: (r, send) => {
      const sid = +r.suit_id;
      const grp = suitTbl()[sid];
      if (!grp) return send(4573, { result: 1 });
      const first = Object.values(grp)[0];
      const conds = (first && Array.isArray(first.suit_condition)) ? first.suit_condition : [];
      conds.forEach(([t, idx]) => {
        if (state[t] && isOwned(t, idx)) state[t].use = idx;
      });
      syncRoleFashion();
      send(4573, { result: 0 });
      send(4551, { fashion_type_list: TYPES.map(typeMsg) });
    },
  };

  function pushInit(send) {
    syncRoleFashion();
    send(4551, { fashion_type_list: TYPES.map(typeMsg) });
    send(4571, { result: 0, suit_list: Object.keys(suitTbl()).map(suitMsg).filter(Boolean) });
  }

  const dump = () => ({ v: 2, state, activeSuits });
  const load = d => {
    if (!d) return;
    if (d.state) {
      TYPES.forEach(t => {
        if (d.state[t]) {
          state[t] = Object.assign({ star: 0, exp: 0, use: 1, stages: {} }, d.state[t]);
          if (!state[t].stages || typeof state[t].stages !== 'object') state[t].stages = {};
        }
      });
    }
    if (d.activeSuits && typeof d.activeSuits === 'object') {
      Object.keys(d.activeSuits).forEach(k => { activeSuits[k] = d.activeSuits[k]; });
    }
    syncRoleFashion();
    recalcAll();
  };
  const suitCampMsg = sid => {
    const s = sid ? suitMsg(sid) : null;
    return s && s.skill_group_id > 0 ? { suit_id: s.suit_id, skill_group_id: s.skill_group_id } : { suit_id: 0, skill_group_id: 0 };
  };
  return { handlers: H, dump, load, pushInit, state, totalBonus, infoTbl, getUseList, suitCampMsg };
}
module.exports = { make, CFG };
