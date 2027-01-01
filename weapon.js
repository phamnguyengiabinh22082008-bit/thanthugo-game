// Thần Thú GO – B4a: Trang sức riêng từng pet (5120 weapon_lev_up). Bảng: hero_weapon_json, hero_weapon_cost_json.
// Chỉ số cộng qua nguồn 'trinket' của G.calcHero (growth.js).
const C = require('./cfg');
const CFG = { payCost: true, giftVersion: 1, startItems: [[23001, 50000]] };
try { Object.assign(CFG, require('./weapon.json')); } catch (e) { console.log('weapon.json lỗi:', e.message); }

function make(ctx) { // ctx: { BAG, heroOf, G, heroes }
  const { BAG, heroOf, G } = ctx;
  const costTbl = () => C.get('hero_weapon_cost_json');
  let giftV = 0;

  function statsOf(h) {
    const lv = h.weapon_lev || 0;
    if (lv <= 0 || !h.ref) return null;
    const row = (costTbl()[h.hero_id] || {})[lv];
    if (!row || !Array.isArray(row[2])) return null;
    const aj = C.get('attr_json') || {};
    const baseMul = G.fLevH(h) * G.fQuaH(h);
    const m = {};
    row[2].forEach(([aid, val]) => {
      const t = G.TYPE(aid);
      const meta = aj[aid];
      if (meta && meta.value_type === 2) {
        const baseStat = (h.ref[t] || 0) * baseMul;
        if (baseStat > 0) m[t] = (m[t] || 0) + Math.round(baseStat * val / 10000);
      } else {
        m[t] = (m[t] || 0) + val;
      }
    });
    return Object.keys(m).length ? m : null;
  }
  G.registerSource('trinket', h => statsOf(h));

  const H = {
    5120: (r, send) => {
      const h = heroOf(r.uid);
      if (!h || (h.hero_id >= 301 && h.hero_id <= 306)) return send(5120, { result: 3, uid: r.uid });
      const cur = h.weapon_lev || 0;
      const tbl = costTbl()[h.hero_id];
      if (!tbl || !tbl[cur + 1]) return send(5120, { result: 1, uid: h.uid });
      const cost = (tbl[cur] && Array.isArray(tbl[cur][0])) ? tbl[cur][0] : [];
      if (CFG.payCost && cost.length && !BAG.hasItems(cost)) return send(5120, { result: 2, uid: h.uid });
      if (CFG.payCost && cost.length) BAG.takeItems(cost, send);
      h.weapon_lev = cur + 1;
      G.recalc(h);
      send(4001, { hero_list: [h] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5120, { result: 0, uid: h.uid });
    },
  };
  function gift() {
    if (giftV >= CFG.giftVersion) return;
    giftV = CFG.giftVersion;
    BAG.giveItems(CFG.startItems || []);
  }
  const start = () => gift();
  const dump = () => ({ v: 1, gift: giftV, list: ctx.heroes().filter(h => (h.weapon_lev || 0) > 0).map(h => [h.uid, h.weapon_lev]) });
  const load = d => {
    if (!d) return start();
    giftV = d.gift || 0;
    (d.list || []).forEach(([uid, lv]) => { const h = heroOf(uid); if (h && h.ref) { h.weapon_lev = lv; G.recalc(h); } });
    gift();
  };
  const battleData = h => {
    const lv = (h && h.weapon_lev) || 0;
    if (lv < 10) return [];
    const tier = Math.min(4, Math.floor(lv / 10));
    return [{ type: 'weapon_skill', lev: lv, tier, dmg_pct: tier * 4 }];
  };
  return { handlers: H, start, dump, load, statsOf, battleData };
}
module.exports = { make, CFG };
