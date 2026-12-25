// Thần Thú GO – N1: Trainer Châu báu quý giá (4671-4679). Cộng chỉ số toàn đội qua nguồn 'trainer_treasure' của calcHero.
const CFG = { statPerLev: { 1: 2000, 2: 250, 3: 120, 35: 250, 36: 120 }, statPerRefine: { 1: 3000, 2: 400, 35: 400 }, startIds: [1, 2, 3] };
try { Object.assign(CFG, require('./trainer_treasure.json')); } catch (e) { console.log('trainer_treasure.json lỗi:', e.message); }

function make(ctx) { // ctx: { G, heroes, role }
  const { G, role } = ctx;
  const list = {};
  (CFG.startIds || [1]).forEach(id => { list[id] = { type: id, lev: 1, qua: 1, refine_lev: 0, skill_lev: 1, debris_lev: 0, race: 1 }; });
  role.claw_lev = role.claw_lev || 1;

  const ttMsg = t => ({
    type: t.type, lev: t.lev, qua: t.qua, refine_lev: t.refine_lev,
    skill_lev: t.skill_lev, debris_lev: t.debris_lev, race: t.race,
  });
  function totalBonus() {
    const m = {};
    let lv = 0, rf = 0;
    Object.values(list).forEach(t => { lv += Math.max(0, (t.lev || 1) - 1); rf += t.refine_lev || 0; });
    if (!lv && !rf) return null;
    Object.keys(CFG.statPerLev).forEach(k => { m[+k] = (m[+k] || 0) + CFG.statPerLev[k] * lv; });
    Object.keys(CFG.statPerRefine).forEach(k => { m[+k] = (m[+k] || 0) + CFG.statPerRefine[k] * rf; });
    return m;
  }
  G.registerSource('trainer_treasure', () => totalBonus());
  const recalcAll = () => ctx.heroes().forEach(h => { if (h.ref) G.recalc(h); });
  const get = type => list[type] || (list[type] = { type: type || 1, lev: 1, qua: 1, refine_lev: 0, skill_lev: 1, debris_lev: 0, race: 1 });

  const H = {
    4671: (r, send) => { role.claw_lev = (role.claw_lev || 1) + 1; const t = get(1); t.lev++; recalcAll(); send(4671, { result: 0, trainer_treasure: ttMsg(t) }); },
    4672: (r, send) => send(4672, { result: 0, data_list: Object.values(list).map(ttMsg) }),
    4673: (r, send) => { const t = get(r.type || 1); t.lev++; recalcAll(); send(4673, { result: 0, trainer_treasure: ttMsg(t) }); },
    4674: (r, send) => { const t = get(r.type || 1); t.refine_lev++; recalcAll(); send(4674, { result: 0, refine_result: 1, trainer_treasure: ttMsg(t) }); },
    4675: (r, send) => send(4675, { result: 0 }),
    4676: (r, send) => { const t = get(r.type || 1); t.qua++; recalcAll(); send(4676, { result: 0, trainer_treasure: ttMsg(t) }); },
    4677: (r, send) => { const t = get(r.type || 1); t.debris_lev++; recalcAll(); send(4677, { result: 0, trainer_treasure: ttMsg(t) }); },
    4678: (r, send) => { const t = get(r.type || 1); t.skill_lev++; send(4678, { result: 0, trainer_treasure: ttMsg(t) }); },
    4679: (r, send) => { const t = get(r.type || 1); t.race = r.race || 1; send(4679, { result: 0, trainer_treasure: ttMsg(t) }); },
  };
  const dump = () => ({ v: 1, claw: role.claw_lev || 1, list });
  const load = d => {
    if (!d) return;
    role.claw_lev = d.claw || 1;
    Object.assign(list, d.list || {});
    recalcAll();
  };
  return { handlers: H, dump, load, list };
}
module.exports = { make, CFG };
