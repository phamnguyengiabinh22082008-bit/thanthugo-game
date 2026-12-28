// Thần Thú GO – B8a/B8b/B8c: Cộng hưởng cấp (5161/5162), Origin pet (5221-5229), dữ liệu ấn ký (B8b -> A4).
const C = require('./cfg');
const CFG = { strengthPctPerLev: 3, breakPctPerLev: 8, devPctPerLev: 5, skillPctPerLev: 4, marks: {} };
try { Object.assign(CFG, require('./origin.json')); } catch (e) { console.log('origin.json lỗi:', e.message); }

function make(ctx) { // ctx: { heroOf, G, heroes, BAG, spawnOrigin }
  const { heroOf, G, BAG } = ctx;
  const originMap = {}; // uid -> origin_hero_info
  const shareMap = {};  // uid -> { share_type, share_pos }

  const ensureOrigin = h => {
    if (!originMap[h.uid]) originMap[h.uid] = { state: 0, dev_lev: 0, dev_chips: 0, strengthen_lev: 0, break_lev: 0, origin_lev: 0, skill_list: [], talent_list: [], origin_item_info: [], coop_herouid_list: [] };
    h.origin_info = originMap[h.uid];
    return h.origin_info;
  };
  const activateOrigin = h => {
    if (!h) return null;
    const o = ensureOrigin(h);
    o.state = 1;
    o.origin_lev = Math.max(1, o.origin_lev || 1);
    return o;
  };
  const ready = h => {
    if (!h) return;
    if (originMap[h.uid]) h.origin_info = originMap[h.uid];
    else if (h.hero_id >= 301 && h.hero_id <= 306) h.origin_info = ensureOrigin(h);
    if (shareMap[h.uid]) { h.share_type = shareMap[h.uid].share_type; h.share_pos = shareMap[h.uid].share_pos; }
  };

  G.registerSource('resonance', h => {
    const o = originMap[h.uid];
    if (!o || !o.state) return null;
    const pct = (o.strengthen_lev || 0) * CFG.strengthPctPerLev + (o.break_lev || 0) * CFG.breakPctPerLev + (o.dev_lev || 0) * CFG.devPctPerLev;
    if (!pct) return null;
    const ref = h.ref || {}, m = {};
    [1, 2, 3, 35, 36].forEach(k => { if (ref[k]) m[k] = Math.round(ref[k] * pct / 100); });
    return Object.keys(m).length ? m : null;
  });

  const battleData = h => {
    if (!h) return [];
    const out = [];
    const mk = (CFG.marks || {})[h.hero_id];
    if (mk) out.push(Object.assign({}, mk));
    const o = originMap[h.uid];
    if (o && o.state) out.push({ type: 'origin_bonus', strengthen_lev: o.strengthen_lev, break_lev: o.break_lev, dev_lev: o.dev_lev });
    return out;
  };

  // cấp chiêu cho trận đấu: { 1: đại chiêu, 2: tiểu kỹ, 3: EXC, 7: thiên phú 4 } (chưa nâng = cấp 1)
  const skillLevels = h => {
    const o = h && originMap[h.uid];
    if (!o || !o.skill_list || !o.skill_list.length) return undefined;
    const lv = {}; o.skill_list.forEach(x => { lv[x.type] = x.skill_lev; });
    return lv;
  };

  const H = {
    5161: (r, send) => {
      const h = heroOf(r.uid);
      if (!h) return send(5161, { result: 3, uid: r.uid });
      h.share_type = 1; h.share_pos = r.pos || 1;
      shareMap[h.uid] = { share_type: h.share_type, share_pos: h.share_pos };
      G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5161, { result: 0, uid: h.uid });
    },
    5162: (r, send) => {
      const h = heroOf(r.uid);
      if (!h) return send(5162, { result: 3, uid: r.uid });
      h.share_type = 0; h.share_pos = 0;
      delete shareMap[h.uid];
      G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5162, { result: 0, uid: h.uid });
    },
    5221: (r, send) => {
      const hid = +r.hero_id;
      let h = ctx.heroes().find(x => x.hero_id === hid && heroOf(x.uid));
      if (!h) {
        // Triệu hồi Pet Origin từ 50 mảnh (41001..41006) trực tiếp trong tab Pet Origin
        const hb = (C.get('hero_basic_json') || {})[hid] || {};
        const chipId = hb.chipitemid || (hid >= 301 && hid <= 306 ? 41000 + (hid - 300) : 0);
        const need = hb.item_num || 50;
        if (BAG && chipId) {
          if (!BAG.hasItems([[chipId, need]])) return send(5221, { result: 2, hero_id: hid, hero_uid: 0, card_id: 0 });
          BAG.takeItems([[chipId, need]], send);
        }
        if (ctx.spawnOrigin) h = ctx.spawnOrigin(hid);
      }
      if (!h) return send(5221, { result: 3, hero_id: hid, hero_uid: 0, card_id: 0 });
      activateOrigin(h);
      G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5221, { result: 0, hero_id: h.hero_id, hero_uid: h.uid, card_id: h.card_id });
    },
    5222: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5222, { result: 3, hero_uid: r.hero_uid, skill_type: r.skill_type });
      const o = ensureOrigin(h); o.state = 1;
      let sk = o.skill_list.find(x => x.type === r.skill_type);
      if (!sk) { sk = { type: r.skill_type, skill_lev: 1, skill_id: [] }; o.skill_list.push(sk); }   // client coi chưa nâng là cấp 1
      const up = ((C.get('hero_origin_skill_up_json')[h.hero_id] || {})[r.skill_type]) || {};
      const next = up[sk.skill_lev + 1];
      if (!next) return send(5222, { result: 1, hero_uid: h.uid, skill_type: r.skill_type });           // đã tối đa
      const cost = (Array.isArray(next.uplevel_cost) ? next.uplevel_cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5222, { result: 2, hero_uid: h.uid, skill_type: r.skill_type });
        BAG.takeItems(cost, send);
      }
      sk.skill_lev++; sk.skill_id = Array.isArray(next.skill_id) ? next.skill_id.slice() : [];
      send(4001, { hero_list: [h] });
      send(5222, { result: 0, hero_uid: h.uid, skill_type: r.skill_type });
    },
    5223: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5223, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h); o.coop_herouid_list = (r.coop_herouid_list || []).slice(0, 6);
      send(4001, { hero_list: [h] });
      send(5223, { result: 0, hero_uid: h.uid });
    },
    5225: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5225, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h);
      let t = o.talent_list.find(x => x.node === r.coop_node_id);
      const curLev = t ? (t.talent_lev || 0) : 0;
      const tbl = ((C.get('hero_origin_talent_json') || {})[h.hero_id] || {})[r.coop_node_id] || {};
      const next = tbl[curLev + 1];
      if (!next) return send(5225, { result: 1, hero_uid: h.uid });
      if (next.need_development_lev && (o.dev_lev || 0) < next.need_development_lev) return send(5225, { result: 4, hero_uid: h.uid });
      const cost = (Array.isArray(next.uplevel_cost) ? next.uplevel_cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5225, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      if (!t) { t = { node: r.coop_node_id, talent_lev: 0 }; o.talent_list.push(t); }
      t.talent_lev++;
      send(4001, { hero_list: [h] });
      send(5225, { result: 0, hero_uid: h.uid });
    },
    5226: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5226, { result: 3, hero_uid: r.hero_uid, dev_exp: 0 });
      const itemId = +r.item_id || 0, itemNum = Math.max(1, +r.item_num || 1);
      if (!itemId) return send(5226, { result: 1, hero_uid: h.uid, dev_exp: 0 });
      if (!BAG || !BAG.hasItems([[itemId, itemNum]])) return send(5226, { result: 2, hero_uid: h.uid, dev_exp: (ensureOrigin(h).dev_chips || 0) });
      BAG.takeItems([[itemId, itemNum]], send);
      const o = ensureOrigin(h); o.dev_chips = (o.dev_chips || 0) + itemNum;
      send(4001, { hero_list: [h] });
      send(5226, { result: 0, hero_uid: h.uid, dev_exp: o.dev_chips });
    },
    5227: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5227, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h); o.state = 1;
      const tbl = (C.get('hero_origin_develop_json') || {})[h.hero_id] || {};
      const next = tbl[(o.dev_lev || 0) + 1];
      if (!next) return send(5227, { result: 1, hero_uid: h.uid });
      if (next.need_total_chips && (o.dev_chips || 0) < next.need_total_chips) return send(5227, { result: 2, hero_uid: h.uid });
      const cost = (Array.isArray(next.node_cost) ? next.node_cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5227, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      o.dev_lev = (o.dev_lev || 0) + 1; G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5227, { result: 0, hero_uid: h.uid });
    },
    5228: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5228, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h); o.state = 1;
      const tbl = (C.get('hero_origin_strengthen_json') || {})[h.hero_id] || {};
      const next = tbl[(o.strengthen_lev || 0) + 1];
      if (!next) return send(5228, { result: 1, hero_uid: h.uid });
      const rawCost = Array.isArray(next) ? next[0] : next.cost;
      const cost = (Array.isArray(rawCost) ? rawCost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5228, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      o.strengthen_lev = (o.strengthen_lev || 0) + 1; G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5228, { result: 0, hero_uid: h.uid });
    },
    5229: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5229, { result: 3, hero_uid: r.hero_uid });
      const o = ensureOrigin(h); o.state = 1;
      const tbl = (C.get('hero_origin_break_json') || {})[h.hero_id] || {};
      const next = tbl[(o.break_lev || 0) + 1];
      if (!next) return send(5229, { result: 1, hero_uid: h.uid });
      if (next.need_stren && (o.strengthen_lev || 0) < next.need_stren) return send(5229, { result: 4, hero_uid: h.uid });
      const cost = (Array.isArray(next.cost) ? next.cost : []).filter(x => x && x[1] > 0);
      if (cost.length) {
        if (!BAG || !BAG.hasItems(cost)) return send(5229, { result: 2, hero_uid: h.uid });
        BAG.takeItems(cost, send);
      }
      o.break_lev = (o.break_lev || 0) + 1; G.recalc(h);
      send(4001, { hero_list: [h] });
      send(5229, { result: 0, hero_uid: h.uid });
    },
  };
  const dump = () => ({ v: 1, origin: originMap, share: shareMap });
  function load(d) {
    if (d) {
      Object.assign(originMap, d.origin || {});
      Object.assign(shareMap, d.share || {});
    }
    ctx.heroes().forEach(h => {
      // Mọi Pet Origin (301-306) đang sở hữu (không nằm trong del) luôn giữ trạng thái đã triệu hồi (state=1) khi load lại save!
      if (heroOf(h.uid) && h.hero_id >= 301 && h.hero_id <= 306) activateOrigin(h);
      ready(h);
      if (h.ref && originMap[h.uid]) G.recalc(h);
    });
  }
  return { handlers: H, ready, ensureOrigin, activateOrigin, battleData, skillLevels, dump, load, originMap, shareMap };
}
module.exports = { make, CFG };
