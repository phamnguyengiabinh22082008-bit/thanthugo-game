// Thần Thú GO – B4c/B12: Trang bị pet 4 ô (Lõi/Rubik/Trang Sức/Cánh) + Bộ Trang Bị (god_eqm_basic_json, god_eqm_suit_json).
// Gói: 5101 mặc, 5102 tháo hết, 5103 mặc nhanh, 5104 ghép, 5105 tháo 1, 5106 xem trước ghép, 5107 ghép nhanh.
// Lưu ý: chỉ cộng chỉ số cho trang bị được mặc chủ động (5101/5103) để không làm lệch chỉ số gốc của ô mở khóa tạm bên orb.js.
const C = require('./cfg');
const CFG = { giftVersion: 1, startItems: [[71011, 6], [71012, 6], [71013, 6], [71014, 6], [71021, 3], [71022, 3], [71023, 3], [71024, 3]] };
try { Object.assign(CFG, require('./god_eqm.json')); } catch (e) { console.log('god_eqm.json lỗi:', e.message); }

function make(ctx) { // ctx: { BAG, bag, heroOf, G, heroes }
  const { BAG, bag, heroOf, G } = ctx;
  const basic = () => C.get('god_eqm_basic_json');
  const suits = () => C.get('god_eqm_suit_json');
  const wornMap = {}; // hero_uid -> [id1, id2, id3, id4]
  let giftV = 0;

  const slotList = h => {
    if (!Array.isArray(h.hero_god_item) || h.hero_god_item.length < 4) h.hero_god_item = [0, 0, 0, 0];
    return h.hero_god_item;
  };
  const realSlots = h => wornMap[h.uid] || [0, 0, 0, 0];
  function statsOf(h) {
    if (h && h.hero_id >= 301 && h.hero_id <= 306) return null; // Origin kế thừa trang bị qua origin.js (tránh cộng trùng)
    const sl = wornMap[h.uid];
    if (!sl) return null;
    const tb = basic(), st = suits(), m = {}, byStage = {};
    sl.forEach(id => {
      const r = tb[id];
      if (!r) return;
      (r.attr || []).forEach(([aid, val]) => { const t = G.TYPE(aid); m[t] = (m[t] || 0) + val; });
      if (r.stage) byStage[r.stage] = (byStage[r.stage] || 0) + 1;
    });
    Object.keys(byStage).forEach(sg => {
      const sr = st[sg];
      if (!sr) return;
      [2, 3, 4].forEach(n => {
        if (byStage[sg] >= n && Array.isArray(sr['attr_' + n])) {
          sr['attr_' + n].forEach(([aid, val]) => { const t = G.TYPE(aid); m[t] = (m[t] || 0) + val; });
        }
      });
    });
    return Object.keys(m).length ? m : null;
  }
  G.registerSource('artifact', h => statsOf(h));

  function activeSuit(h) {
    const tb = basic(), st = suits(), byStage = {};
    realSlots(h).forEach(id => { const r = tb[id]; if (r && r.stage) byStage[r.stage] = (byStage[r.stage] || 0) + 1; });
    const out = [];
    Object.keys(byStage).forEach(sg => {
      const tiers = [2, 3, 4].filter(n => byStage[sg] >= n && st[sg] && st[sg]['attr_' + n]);
      if (tiers.length) out.push({ suit_id: +sg, count: byStage[sg], tiers });
    });
    return out;
  }
  const battleData = h => activeSuit(h).map(s => ({ type: 'god_eqm_suit', suit_id: s.suit_id, tiers: s.tiers }));

  const H = {
    5101: (r, send) => {
      const h = heroOf(r.hero_uid), id = +r.item_uid, info = basic()[id];
      if (!h || !info || (h.hero_id >= 301 && h.hero_id <= 306)) return send(5101, { result: 3, hero_uid: r.hero_uid });
      const sl = slotList(h), rs = wornMap[h.uid] || (wornMap[h.uid] = [0, 0, 0, 0]);
      const pos = Math.min(4, Math.max(1, info.pos)) - 1;
      const prev = rs[pos];
      if (prev && prev !== id) BAG.giveItems([[prev, 1]], send);
      if (id !== prev && !BAG.takeItems([[id, 1]], send).ok) {
        if (prev) BAG.takeItems([[prev, 1]]);
        return send(5101, { result: 2, hero_uid: h.uid });
      }
      sl[pos] = id; rs[pos] = id; G.recalc(h);
      send(4001, { hero_list: [h] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5101, { result: 0, hero_uid: h.uid });
    },
    5105: (r, send) => {
      const h = heroOf(r.hero_uid), pos = (+r.pos || 1) - 1;
      if (!h || pos < 0 || pos > 3 || (h.hero_id >= 301 && h.hero_id <= 306)) return send(5105, { result: 3, hero_uid: r.hero_uid });
      const rs = wornMap[h.uid];
      if (rs && rs[pos]) { BAG.giveItems([[rs[pos], 1]], send); rs[pos] = 0; slotList(h)[pos] = 0; G.recalc(h); }
      send(4001, { hero_list: [h] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5105, { result: 0, hero_uid: h.uid });
    },
    5102: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h || (h.hero_id >= 301 && h.hero_id <= 306)) return send(5102, { result: 3, hero_uid: r.hero_uid });
      const rs = wornMap[h.uid], sl = slotList(h), back = [];
      if (rs) for (let i = 0; i < 4; i++) { if (rs[i]) { back.push([rs[i], 1]); rs[i] = 0; sl[i] = 0; } }
      if (back.length) BAG.giveItems(back, send);
      G.recalc(h);
      send(4001, { hero_list: [h] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5102, { result: 0, hero_uid: h.uid });
    },
    5103: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h || (h.hero_id >= 301 && h.hero_id <= 306)) return send(5103, { result: 3, hero_uid: r.hero_uid });
      const sl = slotList(h), rs = wornMap[h.uid] || (wornMap[h.uid] = [0, 0, 0, 0]), tb = basic();
      for (let p = 1; p <= 4; p++) {
        const best = Object.keys(bag).map(Number).filter(id => bag[id] > 0 && tb[id] && tb[id].pos === p).sort((a, b) => (tb[b].stage || 0) - (tb[a].stage || 0) || b - a)[0];
        if (best && (!rs[p - 1] || best > rs[p - 1])) {
          if (rs[p - 1]) BAG.giveItems([[rs[p - 1], 1]], send);
          if (BAG.takeItems([[best, 1]], send).ok) { sl[p - 1] = best; rs[p - 1] = best; }
        }
      }
      G.recalc(h);
      send(4001, { hero_list: [h] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5103, { result: 0, hero_uid: h.uid });
    },
    5104: (r, send) => {
      const id = +r.item_id, num = Math.max(1, +r.num || 1), info = basic()[id];
      if (!info || !info.compose_id) return send(5104, { result: 1, item_id: id, target_item: [] });
      const need = (info.compose_num || 3) * num;
      if (!BAG.takeItems([[id, need]], send).ok) return send(5104, { result: 2, item_id: id, target_item: [] });
      BAG.giveItems([[info.compose_id, num]], send);
      send(5104, { result: 0, item_id: id, target_item: [{ id: info.compose_id, num }] });
    },
    5106: (r, send) => send(5106, { gain_items: [], cost_items: [] }),
    5107: (r, send) => send(5107, { result: 0, item_id: +r.item_id || 0 }),
  };
  function gift() {
    if (giftV >= CFG.giftVersion) return;
    giftV = CFG.giftVersion;
    BAG.giveItems(CFG.startItems || []);
  }
  const start = () => gift();
  const dump = () => ({ v: 1, gift: giftV, worn: wornMap });
  const load = d => {
    giftV = (d && d.gift) || 0;
    if (d && d.worn) Object.keys(d.worn).forEach(u => {
      const h = heroOf(+u);
      if (h && h.ref) { wornMap[+u] = d.worn[u]; const sl = slotList(h); d.worn[u].forEach((id, i) => { if (id) sl[i] = id; }); G.recalc(h); }
    });
    gift();
  };
  function clearSlot(heroUid, pos) {
    const h = heroOf(heroUid), idx = (+pos || 1) - 1;
    if (!h || idx < 0 || idx > 3) return false;
    const rs = wornMap[h.uid];
    if (rs && rs[idx]) rs[idx] = 0;
    const sl = slotList(h);
    if (sl[idx]) sl[idx] = 0;
    return true;
  }
  return { handlers: H, start, dump, load, statsOf, activeSuit, battleData, clearSlot };
}
module.exports = { make, CFG };
