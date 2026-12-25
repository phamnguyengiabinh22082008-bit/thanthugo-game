// Thần Thú GO – B7a/B7b/B7c: Thần khí cổ / cao cấp (5151 ghép, 5152 cường hóa). Bảng: god_adv_json, god_adv_exp_json.
// Cộng chỉ số qua nguồn 'adv_god' của G.calcHero; ghi hiệu ứng thần thoại/kết hợp vào battleData (A4) cho D2c.
const C = require('./cfg');
const CFG = { giftVersion: 1, startIds: [72111, 72121, 72131, 72141], mythicSkill: { type: 'artifact_active', round: 1, dmg_pct: 26, turns: 2 }, comboFx: {} };
try { Object.assign(CFG, require('./adv_god.json')); } catch (e) { console.log('adv_god.json lỗi:', e.message); }
const UID0 = 4000000;

function make(ctx) { // ctx: { BAG, heroOf, G, heroes }
  const { heroOf, G } = ctx;
  const tbl = () => C.get('god_adv_json');
  const expTbl = () => C.get('god_adv_exp_json');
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
    const ls = h.hero_adv_god_list || [];
    if (!ls.length) return null;
    const tb = tbl(), m = {};
    ls.forEach(x => {
      const a = items[x.uid], r = tb[x.item_id];
      if (!r) return;
      const lv = a ? a.lev : 1;
      (r.attr || []).forEach(([aid, val]) => { const t = G.TYPE(aid); m[t] = (m[t] || 0) + val; });
      (r.lev_attr || []).forEach(([aid, val]) => { const t = G.TYPE(aid); m[t] = (m[t] || 0) + val * Math.max(0, lv - 1); });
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

  const H = {
    5151: (r, send) => {
      const id = +r.adv_god_item_id, h = heroOf(r.hero_uid);
      if (!isAdv(id)) return send(5151, { result: 1, adv_god_item_id: id });
      const a = create(id, h ? h.uid : 0);
      send(4001, { item_list: [info(a)], hero_list: h ? [h] : [] });
      send(5151, { result: 0, adv_god_item_id: id });
    },
    5152: (r, send) => {
      const a = items[r.item_uid];
      if (!a) return send(5152, { result: 3, item_uid: r.item_uid });
      const gain = Math.max(100, (r.item_list || []).reduce((s, it) => s + (+it.num || 1) * 100, 0));
      a.exp += gain;
      const need = (expTbl()[a.lev] && expTbl()[a.lev].exp) || 200;
      while (a.exp >= need) { a.exp -= need; a.lev++; }
      const h = a.hero_uid && heroOf(a.hero_uid);
      if (h) G.recalc(h);
      send(4001, { item_list: [info(a)], hero_list: h ? [h] : [] });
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
  return { handlers: H, bagItems, create, ready, battleData, start, dump, load, items, isAdv };
}
module.exports = { make, CFG };
