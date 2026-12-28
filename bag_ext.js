// Thần Thú GO – C3: Dùng hộp ngẫu nhiên (4024 từ item_use_json), bán đồ (4027 từ item_sell_json), VIP (4341/4342 từ vip_priv_json).
const C = require('./cfg');
const VIP_CFG = { defaultVipLev: 15, maxVipLev: 20 };
try { Object.assign(VIP_CFG, require('./vip.json')); } catch (e) { console.log('vip.json lỗi:', e.message); }

function make(ctx) { // ctx: { BAG, role }
  const { BAG, role } = ctx;
  const itemUse = () => C.get('item_use_json');
  const itemSell = () => C.get('item_sell_json');
  const vipPriv = () => C.get('vip_priv_json');
  const drawn = new Set();

  function syncVip(lev) {
    const vp = vipPriv(), target = Math.min(VIP_CFG.maxVipLev, Math.max(0, lev !== undefined ? lev : VIP_CFG.defaultVipLev));
    const entry = vp[target] || vp[15] || vp[0];
    const exp = entry ? (entry.charge_gold || 0) : 0;
    role.vip_lev = target;
    const a = BAG.ensureAttr(6);
    if (a && a.value < exp) a.value = exp;
  }
  const vipLevNow = () => {
    const vp = vipPriv(), a = BAG.attrOf(6), exp = a ? a.value : 0;
    let lv = 0;
    for (const k of Object.keys(vp).map(Number).sort((x, y) => x - y)) {
      if (exp >= (vp[k].charge_gold || 0)) lv = vp[k].lev; else break;
    }
    return lv;
  };
  const rollRandom = row => {
    const list = row.rand_item_list || [];
    if (!list.length) return [];
    const total = list.reduce((s, e) => s + (e[2] || 1), 0);
    const out = [];
    for (let i = 0; i < Math.max(1, row.random_num || 1); i++) {
      let r = Math.random() * total, hit = list[list.length - 1];
      for (const e of list) { if ((r -= (e[2] || 1)) < 0) { hit = e; break; } }
      out.push({ id: +hit[0], num: +hit[1] || 1 });
    }
    return out;
  };
  const H = {
    // 4024: hộp ngẫu nhiên/dùng item từ item_use_json
    4024: (r, send) => {
      const it = r.item || {}, id = +it.id, n = Math.max(1, +it.num || 1);
      const row = itemUse()[id];
      if (!row || !BAG.hasItems([[id, n]])) return send(4024, { result: 0, item: [] });
      const tk = BAG.takeItems([[id, n]], send);
      if (!tk.ok) return send(4024, { result: 0, item: [] });
      const give = [];
      for (let i = 0; i < n; i++) rollRandom(row).forEach(g => give.push(g));
      if (!give.length && Array.isArray(row.item_list)) row.item_list.forEach(([gi, gn]) => give.push({ id: +gi, num: (+gn || 1) * n }));
      BAG.giveItems(give, send);
      send(4024, { result: 0, item: give.map(g => ({ type: 1, id: g.id, num: g.num })) });
    },
    // 4027: bán vật phẩm theo item_sell_json (fallback giá defaultSellPrice ở bag.json)
    4027: (r, send) => {
      const req = (r.item_list || []).map(x => ({ id: +x.id, num: Math.max(0, +x.num || 0) })).filter(x => x.id > 0 && x.num > 0);
      if (!req.length) return send(4027, { result: 1 });
      if (!BAG.hasItems(req)) return send(4027, { result: 2 });
      const sellCfg = itemSell(), reward = [];
      req.forEach(({ id, num }) => {
        const sc = sellCfg[id];
        if (sc && Array.isArray(sc.d_item)) sc.d_item.forEach(([rid, rn]) => reward.push({ id: +rid, num: (+rn || 0) * num }));
        else reward.push({ id: 1, num: (BAG.CFG.defaultSellPrice || 100) * num });
      });
      BAG.takeItems(req, send);
      if (reward.length) BAG.giveItems(reward, send);
      send(4027, { result: 0 });
    },
    // 4341 / 4342: VIP gift info & draw
    4341: (r, send) => send(4341, { vip_draw_gift_list: [...drawn].sort((a, b) => a - b) }),
    4342: (r, send) => {
      const lv = +r.vip_lev;
      const vp = vipPriv()[lv];
      if (!vp) return send(4342, { result: 1, vip_lev: lv });
      if (vipLevNow() < lv) return send(4342, { result: 2, vip_lev: lv });
      if (drawn.has(lv)) return send(4342, { result: 3, vip_lev: lv });
      drawn.add(lv);
      if (Array.isArray(vp.vipgift)) BAG.giveItems(vp.vipgift.map(([id, num]) => ({ id: +id, num: +num })), send);
      send(4342, { result: 0, vip_lev: lv });
      send(4341, { vip_draw_gift_list: [...drawn].sort((a, b) => a - b) });
    },
  };
  const start = () => syncVip(VIP_CFG.defaultVipLev);
  const load = d => {
    (d && d.drawn || []).forEach(v => drawn.add(+v));
    const savedLv = (d && d.vipLev !== undefined) ? +d.vipLev : VIP_CFG.defaultVipLev;
    syncVip(Math.max(savedLv, vipLevNow()));
  };
  const dump = () => ({ v: 1, vipLev: vipLevNow(), drawn: [...drawn] });
  return { handlers: H, start, load, dump, syncVip, vipLevNow, canUse: id => !!itemUse()[id] };
}
module.exports = { make, VIP_CFG };
