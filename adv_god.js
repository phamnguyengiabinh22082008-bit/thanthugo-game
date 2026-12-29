// Thần Thú GO – B7a/B7b/B7c: Thần khí cổ / cao cấp (5151 ghép, 5152 cường hóa). Bảng: god_adv_json, god_adv_exp_json.
// Cộng chỉ số qua nguồn 'adv_god' của G.calcHero; ghi hiệu ứng thần thoại/kết hợp vào battleData (A4) cho D2c.
const C = require('./cfg');
const CFG = { giftVersion: 1, startIds: [72111, 72121, 72131, 72141], mythicSkill: null, comboFx: {} };
try { Object.assign(CFG, require('./adv_god.json')); } catch (e) { console.log('adv_god.json lỗi:', e.message); }
const UID0 = 4000000;

function make(ctx) { // ctx: { BAG, heroOf, G, heroes, clearGodEqmSlot }
  const { BAG, heroOf, G } = ctx;
  const tbl = () => C.get('god_adv_json');
  const expTbl = () => C.get('god_adv_exp_json');
  const godBasic = () => C.get('god_eqm_basic_json');
  const EXP_STONE = { 72011: 100000, 72012: 1000000 };
  const items = {};
  let nextUid = UID0, giftV = 0;

  const isAdv = id => !!tbl()[id];
  const info = a => ({ uid: a.uid, id: a.id, num: 1, adv_god_info: [{ hero_uid: a.hero_uid || 0, god_lev: a.lev || 1, god_exp: a.exp || 0 }] });
  function create(id, heroUid = 0) {
    if (!isAdv(id)) return null;
    const a = { uid: nextUid++, id: +id, lev: 1, exp: 0, hero_uid: heroUid };
    items[a.uid] = a;
    if (heroUid) { const h = heroOf(heroUid); if (h) { ready(h); h.hero_adv_god_list.push({ item_id: a.id, uid: a.uid }); G.recalc(h); } }
    return a;
  }
  const ready = h => { if (h && !h.hero_adv_god_list) h.hero_adv_god_list = []; };
  function statsOf(h) {
    if (h && h.hero_id >= 301 && h.hero_id <= 306) return null; // Origin kế thừa Thần Khí Cổ qua origin.js
    const ls = h.hero_adv_god_list || [];
    if (!ls.length) return null;
    const tb = tbl(), m = {};
    ls.forEach(x => {
      const a = items[x.uid], r = tb[x.item_id];
      if (!r) return;
      const lv = a ? a.lev : 1;
      (r.attr || []).forEach(([aid, val]) => { const t = G.TYPE(aid); m[t] = (m[t] || 0) + val; });
      (r.lev_attr || []).forEach(([aid, val]) => { const t = G.TYPE(aid); m[t] = (m[t] || 0) + val * Math.max(0, lv); });
    });
    return Object.keys(m).length ? m : null;
  }
  G.registerSource('adv_god', h => statsOf(h));

  const battleData = h => {
    const ls = h && h.hero_adv_god_list || [];
    if (!ls.length) return [];
    const out = [];
    if (CFG.mythicSkill) out.push(Object.assign({ src_ids: ls.map(x => x.item_id) }, CFG.mythicSkill));
    if (ls.length >= 3 && CFG.comboFx && CFG.comboFx.guardian) out.push(Object.assign({ type: 'artifact_combo', combo: 'guardian' }, CFG.comboFx.guardian));
    return out;
  };
  const bagItems = () => Object.values(items).map(info);

  const expOfItem = id => {
    id = +id;
    const expItemCfg = (C.get('god_adv_exp_item_json') || {})[id];
    if (expItemCfg && expItemCfg.exp) return +expItemCfg.exp;
    if (EXP_STONE[id]) return EXP_STONE[id];
    const g = godBasic()[id];
    if (g && g.provide_exp) return +g.provide_exp;
    return 10000;
  };

  const H = {
    // 5151: Tiến hóa Trang bị Đỏ 6★ -> Thần Khí Cổ (trừ đúng Đá Tiến Hóa cost + tiêu hao trang bị gốc trên người hoặc trong túi)
    5151: (r, send) => {
      const id = +r.adv_god_item_id, row = tbl()[id], h = heroOf(r.hero_uid);
      if (!row || (h && h.hero_id >= 301 && h.hero_id <= 306)) return send(5151, { result: 1, adv_god_item_id: id });
      const cost = Array.isArray(row.cost) ? row.cost.map(([cid, cn]) => [+cid, +cn]) : [];
      const wearingBase = !!(h && Array.isArray(h.hero_god_item) && h.hero_god_item[(row.pos || 1) - 1] === row.god_id);
      if (!wearingBase && row.god_id) cost.push([row.god_id, 1]);
      if (BAG && cost.length && !BAG.hasItems(cost)) return send(5151, { result: 2, adv_god_item_id: id });
      if (BAG && cost.length) BAG.takeItems(cost, send);
      if (wearingBase && h) {
        if (ctx.clearGodEqmSlot) ctx.clearGodEqmSlot(h.uid, row.pos);
        else h.hero_god_item[(row.pos || 1) - 1] = 0;
      }
      const pushItems = [];
      if (h) {
        ready(h);
        // Nếu cùng vị trí đã có Thần Khí Cổ cũ -> gỡ về túi trước khi đeo món vừa tiến hóa
        const prevIdx = h.hero_adv_god_list.findIndex(x => (tbl()[x.item_id] || {}).pos === row.pos);
        if (prevIdx >= 0) {
          const prevRef = h.hero_adv_god_list.splice(prevIdx, 1)[0];
          const prevObj = items[prevRef.uid];
          if (prevObj) { prevObj.hero_uid = 0; pushItems.push(info(prevObj)); }
        }
      }
      const a = create(id, h ? h.uid : 0);
      pushItems.push(info(a));
      if (h) G.recalc(h);
      send(4001, { item_list: pushItems, hero_list: h ? [h] : [] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5151, { result: 0, adv_god_item_id: id });
    },
    // 5152: Cường hóa Thần Khí Cổ (tính đúng EXP 72011=100K, 72012=1M, provide_exp trang bị; trừ nguyên liệu + Xu; lên nhiều cấp tới Lv.20)
    5152: (r, send) => {
      const a = items[r.item_uid];
      if (!a) return send(5152, { result: 3, item_uid: r.item_uid });
      const et = expTbl(), curRow = et[a.lev];
      if (!curRow || !curRow.exp) return send(5152, { result: 1, item_uid: a.uid });
      const reqList = Array.isArray(r.item_list) ? r.item_list : [];
      if (!reqList.length) return send(5152, { result: 1, item_uid: a.uid });
      const costMap = {};
      let gain = 0;
      reqList.forEach(it => {
        const iid = +it.id, num = Math.max(1, +it.num || 1);
        if (iid > 0) { costMap[iid] = (costMap[iid] || 0) + num; gain += expOfItem(iid) * num; }
      });
      if (gain <= 0) return send(5152, { result: 1, item_uid: a.uid });
      const coinCost = Math.ceil(gain * (curRow.coin || 0.01));
      const takeList = Object.keys(costMap).map(k => [+k, costMap[k]]);
      if (coinCost > 0) takeList.push([1, coinCost]);
      if (BAG && !BAG.hasItems(takeList)) return send(5152, { result: 2, item_uid: a.uid });
      if (BAG) BAG.takeItems(takeList, send);
      a.exp += gain;
      let row = et[a.lev];
      while (row && row.exp && a.exp >= row.exp) {
        a.exp -= row.exp;
        a.lev++;
        row = et[a.lev];
      }
      if (!row || !row.exp) a.exp = 0;
      const h = a.hero_uid && heroOf(a.hero_uid);
      if (h) G.recalc(h);
      send(4001, { item_list: [info(a)], hero_list: h ? [h] : [] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5152, { result: 0, item_uid: a.uid });
    },
  };
  function gift() {
    if (giftV >= CFG.giftVersion) return;
    giftV = CFG.giftVersion;
    (CFG.startIds || []).forEach(id => create(id, 0));
  }
  const start = () => gift();
  const dump = () => ({ v: 1, next: nextUid, gift: giftV, list: Object.values(items) });
  function load(d) {
    if (!d) return start();
    giftV = d.gift || 0;
    (d.list || []).forEach(a => { items[a.uid] = a; });
    nextUid = Math.max(d.next || UID0, ...Object.keys(items).map(u => +u + 1), UID0);
    Object.values(items).forEach(a => {
      const h = a.hero_uid && heroOf(a.hero_uid);
      if (h) { ready(h); if (!h.hero_adv_god_list.some(x => x.uid === a.uid)) h.hero_adv_god_list.push({ item_id: a.id, uid: a.uid }); G.recalc(h); }
    });
    gift();
  }
  return { handlers: H, bagItems, create, info, ready, battleData, start, dump, load, items, isAdv };
}
module.exports = { make, CFG };
