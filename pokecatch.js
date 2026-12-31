// Thần Thú GO – Công Viên Bắt Pet (6101–6111): dò dấu vết, ném bóng bắt pet, sưu tập, cửa hàng và bảng xếp hạng theo mùa 28 ngày.
const K = require('./kit24');
const { T, rows, now, dayNo, dayStart, pick, wpick } = K;
const LEN = 28;
const seasonNo = () => Math.floor((dayNo() - 20450) / LEN);       // số thứ tự mùa tính từ một mốc cố định
const seasonStart = n => dayStart(20450 + n * LEN);
function make(ctx, kit) {
  const { BAG } = kit;
  const fresh = n => ({ no: n, power: 0, powerDay: 0, score: 0, total: 0, eqm: { 1: 1, 2: 1, 3: 1 }, scene: {}, col: {}, starDraw: 0, star: 0, colDraw: {}, buy: {} });
  let st = Object.assign(fresh(-1), { seen: {} });
  const S = () => ((st.no % 3) + 3) % 3 + 1;
  const eq = (t, l) => (T('poke_catching_eqm')[t] || {})[l || st.eqm[t]];
  const cfg = () => T('poke_catching_basic');
  const maxP = () => { let m = 10; for (let l = 1; l <= st.eqm[1]; l++) { const e = eq(1, l); if (e && e.max_energy) m = e.max_energy; } return m; };
  const eqVal = (t, k) => { let v = 0; for (let l = 1; l <= st.eqm[t]; l++) { const e = eq(t, l); if (e && e[k]) v = e[k]; } return v; };
  const world = () => K.shared(ctx.hub, st, 'pokeRank', () => ({}));
  function roll(send) {
    const n = seasonNo();
    if (st.no !== n) {
      const old = st; if (old.no >= 0 && old.total > 0) { // hết mùa: trả thưởng hạng mùa cũ
        const l = ranks(old.no), i = l.findIndex(x => x.id === kit.myId()), rw = rows(T('poke_catching_rank')[((old.no % 3) + 3) % 3 + 1]).sort((a, b) => a.rank - b.rank).find(x => i >= 0 && i + 1 <= x.rank);
        if (rw) kit.mail('Công Viên Bắt Pet', 'Mùa trước bạn đứng hạng ' + (i + 1) + '. Đây là phần thưởng xếp hạng.', rw.award);
      }
      const seen = old.seen || {}, pr = old.pokeRank; [50005, 50006].forEach(id => { const c = BAG.count(id); if (c > 0) BAG.takeItems([[id, c]], send); });
      if (old.no >= 0) seen[((old.no % 3) + 3) % 3 + 1] = 1;
      st = Object.assign(fresh(n), { seen }); if (pr) st.pokeRank = pr;
    }
    if (st.powerDay !== dayNo()) { st.powerDay = dayNo(); st.power = maxP(); }
  }
  const ranks = no => { const w = world()[no] || {}; return Object.keys(w).map(id => Object.assign({ id: +id }, w[id])).sort((a, b) => b.v - a.v || a.t - b.t); };
  function addScore(n, send) {
    st.score += n; st.total += n; BAG.giveItems([[50006, n]], send);
    const w = world(), m = kit.meProf(); (w[st.no] = w[st.no] || {})[kit.myId()] = { v: st.total, t: now(), name: m.name, lev: m.lev, power: m.power, face_id: m.face_id, frame_id: m.frame_id };
    Object.keys(w).forEach(k => { if (+k < st.no - 1) delete w[k]; }); if (ctx.hub) ctx.hub.touchWorld();
  }
  const book = () => T('poke_catching_handbook')[S()], scenes = () => rows(T('poke_catching_scene')[S()]).sort((a, b) => a.scene - b.scene);
  const minLev = () => Math.min(st.eqm[1], st.eqm[2], st.eqm[3]);
  const evs = e => e ? [{ group_id: e.g, poke_index: e.p, option: e.o || 0, is_new: e.n || 0 }] : [];
  const info = () => ({ result: 0, season: S(), start_time: seasonStart(st.no), end_time: seasonStart(st.no + 1), power: st.power, max_power: maxP(), score: st.score, equip_list: [1, 2, 3].map(t => ({ eqm_type: t, lev: st.eqm[t] })),
    scene_list: scenes().map(s => { const x = st.scene[s.scene] || {}; return { id: s.scene, cur_event: evs(x.cur), last_event: evs(x.last) }; }), is_repeat: (st.seen || {})[S()] ? 1 : 0 });
  const got = (g, p) => (st.col[g] || {})[p] || 0;
  const colInfo = () => ({ result: 0, collect_list: [1, 2, 3, 4].map(g => ({ group_id: g, list: Object.keys(st.col[g] || {}).map(p => ({ poke_index: +p, status: st.col[g][p] })), draw_index: st.colDraw[g] || 0 })), star: st.star, draw_index: st.starDraw });
  const push = send => { send(6101, info()); send(6102, colInfo()); };
  function find(scene) { // gặp gì ở khu này
    const E = T('poke_catching_explore')[S()], all = Object.values(E[1]).filter(x => !x.need_scene || scene >= x.need_scene), pools = [...new Set(all.map(x => x.pool))];
    const nr = Math.random() * 10000 < eqVal(2, 'new_rate') ? 1 : 0;
    if (nr) { const fresh = []; all.forEach(x => [1, 2, 3, 4].forEach(g => { if (!got(g, x.poke_index)) fresh.push({ g, p: x.poke_index, w: ((E[g] || {})[x.poke_index] || {}).weight }); })); if (fresh.length) { const f = wpick(fresh, x => x.w); return { g: f.g, p: f.p, eq: 2 }; } }
    const pool = wpick(pools, k => all.find(x => x.pool === k).pool_weight), p = pick(all.filter(x => x.pool === pool)).poke_index;
    return { g: wpick([1, 2, 3, 4], g => ((E[g] || {})[p] || {}).weight), p };
  }
  const starOf = (g, p) => { const b = book()[p]; return g === 4 ? b.hero_star : b['star_' + g]; };
  const H = {
    6101: (r, send) => { roll(send); send(6101, info()); },
    6102: (r, send) => { roll(send); send(6102, colInfo()); },
    6103: (r, send) => {
      roll(send); const id = +r.scene_id, sc = scenes().find(s => s.scene === id), op = +r.option || 1, x = st.scene[id] = st.scene[id] || {};
      const bad = c => send(6103, { result: c, option: op, is_cost: 0, is_success: 0, trigger_equip_list: [] });
      if (!sc || sc.need_eqm_lev > minLev() || x.cur) return bad(1);
      if (st.power <= 0) return bad(2);
      if (op > 1 && !x.last) return bad(1);
      if (op === 3 && !kit.pay([[cfg().follow_item, 1]], send)) return bad(3);
      const trig = []; let cost = 1, ok = 1, ev;
      if (Math.random() * 10000 < eqVal(1, 'free_explore_rate')) { cost = 0; trig.push(1); }
      if (cost) st.power--;
      if (op === 1) { ev = find(id); if (ev.eq) trig.push(ev.eq); }
      else { ok = op === 3 || Math.random() * 10000 < Math.max(cfg().follow_basic_rate, eqVal(2, 'instead_follow_rate')) ? 1 : 0; ev = ok ? { g: Math.min(4, x.last.g + (op === 3 ? 4 : 1 + Math.floor(Math.random() * 3))), p: x.last.p } : find(id); }
      x.cur = { g: ev.g, p: ev.p, o: op, n: got(ev.g, ev.p) ? 0 : 1 };
      send(6103, { result: 0, option: op, is_cost: cost, is_success: ok, trigger_equip_list: trig }); send(6101, info());
    },
    6104: (r, send) => {
      roll(send); const id = +r.scene_id, x = st.scene[id] || {}, e = x.cur, op = +r.option || 0;
      const bad = c => send(6104, { result: c, option: op, event: {}, is_success: 0, trigger_equip_list: [] });
      if (!e) return bad(1);
      const b = book()[e.p], trig = []; let ok = 1;
      if (e.g === 4) {
        const ball = T('poke_catching_ball')[op]; if (!ball) return bad(1);
        if (op > 1) { const free = op === 2 && Math.random() * 10000 < eqVal(3, 'free_ball_rate'); if (free) { if (BAG.count(ball.item_id) < 1) return bad(3); trig.push(3); } else if (!kit.pay([[ball.item_id, 1]], send)) return bad(3); }
        const ex = (eqVal(3, 'extra_ball_rate') || []).find(z => z[0] === op);
        ok = Math.random() * 10000 < b.basic_rate * (1 + (ball.extra_rate || 0) / 1e4) * (1 + ((ex && ex[1]) || 0) / 1e4) ? 1 : 0;
        if (ok) { if (ctx.givePet) ctx.givePet(b.catch_cardId, send); } else kit.give(b.not_catch_item, send);
        addScore(b.hero_score + (ok ? cfg().catch_score : 0), send);
      } else addScore(b['score_' + e.g] || 5, send);
      if (e.o === 1) BAG.giveItems([[50005, cfg().eqm_exp]], send);
      if (ok && !got(e.g, e.p)) (st.col[e.g] = st.col[e.g] || {})[e.p] = 1;
      x.cur = null; x.last = e.g === 4 ? null : { g: e.g, p: e.p, o: e.o, n: 0 };
      send(6104, { result: 0, option: op, event: evs(e)[0], is_success: ok, trigger_equip_list: trig }); push(send);
    },
    6105: (r, send) => {
      roll(send); const t = +r.eqm_type, n = eq(t, (st.eqm[t] || 0) + 1); if (!n || !kit.pay([[50005, n.need_exp]], send)) return send(6105, { result: 1 });
      const m = maxP(); st.eqm[t]++; st.power += Math.max(0, maxP() - m); send(6105, { result: 0 }); send(6101, info());
    },
    6106: (r, send) => {
      roll(send); const g = +r.group_id, p = +r.poke_index; if (got(g, p) !== 1) return send(6106, { result: 1 });
      st.col[g][p] = 2; st.star += starOf(g, p) || 1; send(6106, { result: 0 }); send(6102, colInfo());
    },
    6107: (r, send) => {
      roll(send); const l = rows(T('poke_catching_handbook_star')[S()]).filter(x => x.collect_star > st.starDraw && x.collect_star <= st.star).sort((a, b) => a.collect_star - b.collect_star);
      if (!l.length) return send(6107, { result: 1 });
      const rep = (st.seen || {})[S()]; st.starDraw = l[l.length - 1].collect_star; kit.give([].concat(...l.map(x => rep ? x.repeat_award : x.award)), send); send(6107, { result: 0 }); send(6102, colInfo());
    },
    6108: (r, send) => {
      roll(send); const g = +r.group_id, n = Object.keys(st.col[g] || {}).length, c = rows((T('poke_catching_handbook_reward')[S()] || {})[g]).find(x => x.collect_num <= n && x.collect_num > (st.colDraw[g] || 0));
      if (!c) return send(6108, { result: 1 });
      st.colDraw[g] = c.collect_num; kit.give((st.seen || {})[S()] ? c.repeat_award : c.award, send); send(6108, { result: 0 }); send(6102, colInfo());
    },
    6109: (r, send) => { roll(send); send(6109, shop()); },
    6110: (r, send) => {
      roll(send); const s = T('poke_catching_shop')[S()][+r.index], n = Math.max(1, +r.num || 1); if (!s || (st.buy[s.index] || 0) + n > s.buy_times) return send(6110, { result: 1 });
      const lv = (s.condition || s.condition_2 || [])[0]; if (lv && minLev() < lv[1] && s.condition) return send(6110, { result: 2 });
      if (s.score_cost) { if (st.score < s.score_cost * n) return send(6110, { result: 3 }); st.score -= s.score_cost * n; kit.pay([[50006, Math.min(BAG.count(50006), s.score_cost * n)]], send); } else if (!kit.pay([[50005, s.exp_cost * n]], send)) return send(6110, { result: 3 });
      st.buy[s.index] = (st.buy[s.index] || 0) + n; kit.give(s.good_item.map(([i, c]) => [i, c * n]), send); send(6110, { result: 0 }); send(6109, shop()); send(6101, info());
    },
    6111: (r, send) => { roll(send); const l = ranks(st.no), i = l.findIndex(x => x.id === kit.myId()); send(6111, { result: 0, rank_list: l.slice(0, 50).map((x, k) => ({ rank_base: kit.rankBase(Object.assign({ role_id: x.id }, x), k + 1, x.v), power: x.power || 0 })), my_rank: i + 1, score: st.total }); },
  };
  const shop = () => ({ result: 0, item_list: rows(T('poke_catching_shop')[S()]).map(s => ({ index: s.index, buy_times: st.buy[s.index] || 0, max_times: s.buy_times })), end_time: seasonStart(st.no + 1) });
  return { handlers: H, dump: () => st, load: d => { st = Object.assign(fresh(-1), { seen: {} }, d || {}); }, pushInit: send => { roll(send); push(send); }, _st: () => st };
}
module.exports = { make };
