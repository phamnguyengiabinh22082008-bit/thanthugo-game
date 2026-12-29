// Thần Thú GO – B10: Thạch bản pet (5040 kích hoạt, 5041 nâng bậc). Chỉ số cộng qua nguồn 'stone' của G.calcHero.
const STAT_PER_STAGE = { 1: 3000, 2: 400, 3: 200, 35: 400, 36: 200 };

function make(ctx) { // ctx: { heroOf, G, heroes }
  const { heroOf, G } = ctx;
  const stones = {}; // uid -> { is_active, stone_stage }

  const ready = h => {
    if (!h) return;
    h.stone = stones[h.uid] || { is_active: 0, stone_stage: 0 };
  };
  G.registerSource('stone', h => {
    const s = stones[h.uid];
    if (!s || !s.is_active) return null;
    const m = {}, mult = Math.max(1, s.stone_stage || 1);
    Object.keys(STAT_PER_STAGE).forEach(k => { m[+k] = STAT_PER_STAGE[k] * mult; });
    return m;
  });

  const setSynced = (uid, isActive, stage) => {
    if (isActive && stage > 0) stones[uid] = { is_active: 1, stone_stage: stage };
    else delete stones[uid];
  };

  const H = {
    5040: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h || (h.hero_id >= 301 && h.hero_id <= 306)) return send(5040, { result: 3, hero_uid: r.hero_uid });
      stones[h.uid] = { is_active: 1, stone_stage: Math.max(1, (stones[h.uid] || {}).stone_stage || 1) };
      h.stone = stones[h.uid]; G.recalc(h);
      send(4001, { hero_list: [h] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5040, { result: 0, hero_uid: h.uid });
    },
    5041: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h || (h.hero_id >= 301 && h.hero_id <= 306)) return send(5041, { result: 3, hero_uid: r.hero_uid });
      const s = stones[h.uid] || (stones[h.uid] = { is_active: 1, stone_stage: 0 });
      s.is_active = 1; s.stone_stage++;
      h.stone = s; G.recalc(h);
      send(4001, { hero_list: [h] });
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
      send(5041, { result: 0, hero_uid: h.uid });
    },
  };
  const dump = () => ({ v: 1, stones });
  const load = d => {
    if (!d) return;
    Object.assign(stones, d.stones || {});
    ctx.heroes().forEach(h => { ready(h); if (h.ref && stones[h.uid]) G.recalc(h); });
  };
  return { handlers: H, ready, setSynced, dump, load, stones };
}
module.exports = { make, STAT_PER_STAGE };
