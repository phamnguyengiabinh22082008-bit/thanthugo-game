// Thần Thú GO – Bang Chiến / Boss Liên Bang (14501–14514): 5 boss chung của cả bang, máu trừ dần qua các lượt đánh, mùa theo tuần.
const K = require('./kit24');
const { T, rows, now, dayNo, dayStart, weekNo, weekStart, clamp } = K;
const LT = 1341, MAXN = 3;
function make(ctx, kit) {
  const { hub } = ctx, me = kit.myId;
  const st = { day: 0, n: 0, extra: 0, week: 0, help: [], drawn: 0, daily: 0 };
  const W = () => K.shared(hub, st, 'gboss', () => ({ week: 0, g: {}, p: {} }));
  const touch = () => { if (hub) hub.touchWorld(); };
  const gid = () => (ctx.GLD ? ctx.GLD.myGuildId() : 0);
  const season = w => ((w === undefined ? weekNo() : w) % 10) + 1;
  const prof = id => (id === me() ? kit.meProf() : hub && hub.getProfile(id)) || { role_id: id, name: 'HLV_' + id, lev: 1, power: 0 };
  const guildOf = id => (hub ? hub.getGuild(id) : id === gid() ? { guild_id: id, name: ctx.GLD.myGuildName(), icon: 1, members: { [me()]: {} } } : null);
  const difs = b => rows((T('cross_guild_boss_dif')[season()] || {})[b]).map(x => (Array.isArray(x) ? { difficulty: x[0], season: x[1], wound_score_rate: x[2], stren_skill: x[3], boss_type: x[5], mon_bag_id: x[7] } : x)).sort((a, b2) => a.difficulty - b2.difficulty);
  const dif = (b, d) => difs(b).find(x => x.difficulty === d) || difs(b)[0];
  const card = (b, d) => { const m = K.DH.getMonsterBag(dif(b, d).mon_bag_id), s = m && m.slots[0]; return K.DH.pickCardForHero((s && s.hero_id) || 146, (s && s.lev) || 120, true); };
  function roll() { // sang tuần: trả thưởng hạng cá nhân, hạng bang qua thư khi từng người vào game
    const w = W(), k = weekNo();
    if (w.week !== k) { w.last = { week: w.week, gr: gRank().map(x => x.guild_id), pr: pRank().map(x => x.id) }; w.week = k; w.g = {}; w.p = {}; touch(); }
    if (st.week !== k) {
      const l = w.last; if (l && st.week && l.week === st.week) { const s = season(l.week), a = l.pr.indexOf(me()), b = l.gr.indexOf(gid());
        const f = (tb, i) => rows(T(tb)[s]).sort((x, y) => x.rank - y.rank).find(x => i + 1 <= x.rank);
        const r1 = a >= 0 && f('cross_guild_boss_per_season_rank', a), r2 = b >= 0 && f('cross_guild_boss_guild_season_rank', b);
        if (r1) kit.mail('Bang Chiến – hạng cá nhân', 'Mùa trước bạn đứng hạng ' + (a + 1) + '.', r1.reward); if (r2) kit.mail('Bang Chiến – hạng Bang', 'Mùa trước Bang của bạn đứng hạng ' + (b + 1) + '.', r2.reward); }
      st.week = k; st.drawn = 0;
    }
    const d = dayNo(); if (st.day !== d) { if (st.day && w.dl && w.dl[st.day]) { const i = w.dl[st.day].indexOf(me()), r = i >= 0 && rows(T('cross_guild_boss_per_daily_rank')[season()]).sort((x, y) => x.rank - y.rank).find(x => i + 1 <= x.rank); if (r) kit.mail('Bang Chiến – hạng ngày', 'Hôm trước bạn đứng hạng ' + (i + 1) + '.', r.reward); } st.day = d; st.n = 0; st.extra = 0; }
    return w;
  }
  const maxHp = (g, d, r) => { const best = Math.max(1e6, ...Object.keys((guildOf(g) || {}).members || { [me()]: 1 }).map(id => prof(+id).power || 0)); return Math.round(best * 6 * Math.pow(1.28, Math.min(d, 16) - 1) * (1 + 0.35 * (r - 1))); };
  function box(w, g) { if (!w.g[g]) { w.g[g] = { boss: {}, score: 0, help: {}, logs: [] }; touch(); } const x = w.g[g]; for (let b = 1; b <= 5; b++) if (!x.boss[b]) { const m = maxHp(g, 1, 1); x.boss[b] = { d: 1, r: 1, hp: m, max: m }; } return x; }
  const gRank = () => { const w = W(); return Object.keys(w.g).map(id => { const g = guildOf(+id); return g ? { srv_id: 1, srv_name: 'S1', guild_id: +id, guild_name: g.name || '', guild_icon: g.icon || 1, score: Math.round(w.g[id].score) } : null; }).filter(x => x && x.score > 0).sort((a, b) => b.score - a.score).map((x, i) => Object.assign(x, { rank: i + 1 })); };
  const pRank = day => { const w = W(); return Object.keys(w.p).map(id => ({ id: +id, v: day ? (w.p[id].d === day ? w.p[id].ds : 0) : w.p[id].s })).filter(x => x.v > 0).sort((a, b) => b.v - a.v); };
  const rankMsg = l => ({ result: 0, my_rank: l.findIndex(x => x.id === me()) + 1, my_score: (l.find(x => x.id === me()) || { v: 0 }).v, rank_list: l.slice(0, 50).map((x, i) => { const p = prof(x.id); return { rank_base: kit.rankBase(p, i + 1, x.v), srv_id: 1, srv_name: 'S1', power: p.power || 0, guild_name: p.guild_name || '', guild_id: p.guild_id || 0 }; }) });
  const info = () => { const w = roll(), g = gid(); if (!g) return { result: 1, season: season(), battle_lev: 0, person_rank: 0, guild_rank: 0, battle_num: 0, battle_max_num: MAXN, is_extra: 0, boss_list: [], help_draw_times: 0, help_select_times: 0, is_help: 0 };
    const x = box(w, g), h = x.help[me()] || { used: 0, uids: [] };
    return { result: 0, season: season(), battle_lev: 200, person_rank: pRank().findIndex(z => z.id === me()) + 1, guild_rank: gRank().findIndex(z => z.guild_id === g) + 1, battle_num: Math.max(0, MAXN - st.n), battle_max_num: MAXN, is_extra: st.extra ? 1 : 0,
      boss_list: [1, 2, 3, 4, 5].map(b => { const s = x.boss[b]; return { boss_type: b, difficulty: s.d, round: s.r, card_id: card(b, s.d), hp: s.hp, max_hp: s.max, is_pass: 0 }; }), help_draw_times: st.drawn, help_select_times: h.used || 0, is_help: (h.uids || []).length ? 1 : 0 }; };
  // pet hỗ trợ của người khác mang uid riêng để không trùng với pet của mình
  const hid = (rid, uid) => 30000000 + (rid % 10000) * 10000 + uid;
  const helpers = x => Object.keys(x.help).filter(id => +id !== me() && (x.help[id].uids || []).length).map(id => ({ rid: +id, list: x.help[id].pets.map(p => ({ uid: hid(+id, p.uid), info: Object.assign({}, p.info, { uid: hid(+id, p.uid) }), unit: p.unit })) }));
  const roleMsg = h => { const p = prof(h.rid); return { role_id: h.rid, role_name: p.name || '', lev: p.lev || 1, role_icon: kit.icon(p), job: ((guildOf(gid()) || { members: {} }).members[h.rid] || {}).job || 4, uid_list: h.list.map(z => z.uid) }; };
  const snap = uid => { const h = ctx.heroOf(uid); if (!h) return null; const a = {}; (h.attr || []).forEach(v => { a[v.key] = v.value; }); return { uid, info: ctx.heroFull(h), unit: { card: h.card_id, hero_id: h.hero_id, lev: h.lev || 1, attr: a, e24: ctx.battleTag(h) } }; };
  const powers = () => ctx.live().map(h => ({ hero_uid: h.uid, hero_power: ((h.attr || []).find(a => a.key === 34) || {}).value || 0 }));
  const bossUnit = (b, s, my) => { const c = card(b, s.d), u = K.DH.buildCustomFormation([{ card_id: c, pos: 2, boss: true, lev: 100 + s.d * 5 }], my, { scaleFactor: clamp(0.75 + Math.min(16, s.d) * 0.05, 0.75, 1.6) })[0]; u.attr[1] = s.max; u.hpPct = s.hp / s.max; return u; };
  const H = {
    14501: (r, send) => { roll(); send(14501, { result: 0, season: season(), stage: 3, stage_end_time: weekStart(weekNo() + 1), is_red: gid() && st.n < MAXN ? 1 : 0 }); },
    14502: (r, send) => send(14502, info()),
    14503: (r, send) => send(14503, { result: 0, group_list: (hub ? hub.listGuilds() : [guildOf(gid())]).filter(Boolean).slice(0, 30).map(g => ({ srv_id: 1, srv_name: 'S1', guild_id: g.guild_id, guild_name: g.name || '', guild_icon: g.icon || 1 })) }),
    14504: (r, send) => { const g = gid(), h = g && box(roll(), g).help[me()]; send(14504, { result: 0, uid_list: (h && h.uids) || [], hero_power: powers() }); },
    14505: (r, send) => { const g = gid(), l = g ? helpers(box(roll(), g)) : []; send(14505, { result: 0, hero_list: [].concat(...l.map(h => h.list.map(z => z.info))), role_list: l.map(roleMsg) }); },
    14506: (r, send) => { const g = gid(), l = g ? helpers(box(roll(), g)) : []; send(14506, { result: 0, hero_power: powers().concat(...l.map(h => h.list.map(z => ({ hero_uid: z.uid, hero_power: z.unit.attr[34] || 0 })))), help_hero_list: [].concat(...l.map(h => h.list.map(z => z.info))), role_list: l.map(roleMsg) }); },
    14507: (r, send) => { const g = gid(); send(14507, { result: 0, battle_log_list: g ? box(roll(), g).logs : [] }); },
    14508: (r, send) => { roll(); const l = gRank(), m = l.find(x => x.guild_id === gid()); send(14508, { result: 0, guild_rank: m ? m.rank : 0, guild_score: m ? m.score : 0, rank_list: l.slice(0, 50) }); },
    14509: (r, send) => { roll(); send(14509, rankMsg(pRank())); },
    14510: (r, send) => { roll(); send(14510, rankMsg(pRank(dayNo()))); },
    14511: (r, send) => {
      const w = roll(), g = gid(), type = +r.type || 1, b = +r.boss_type, bad = n => send(14511, { result: n, type, battle_result: { result: 0, battles: [], stat: [] }, kill_reward: [] });
      if (!g) return bad(1); const x = box(w, g), s = x.boss[b]; if (!s) return bad(1);
      if (+r.difficulty !== s.d || +r.round !== s.r) { bad(2); return send(14502, info()); } // đồng đội vừa hạ boss này
      if (type === 1 && !st.extra && st.n >= MAXN) return bad(3);
      const hs = {}; helpers(x).forEach(h => h.list.forEach(z => { hs[z.uid] = Object.assign({ rid: h.rid }, z); }));
      let used = null; const sq = kit.squads(LT, uid => { const z = hs[uid]; if (!z || (used && used !== z)) return null; used = z; return { uid, card_id: z.unit.card, lev: z.unit.lev, attr: Object.keys(z.unit.attr).map(k => ({ key: +k, value: z.unit.attr[k] })) }; })[0];
      const my = sq ? sq.units : ctx.myTeam(), add = T('cross_guild_boss_star_add')[season()] || {}; if (!my.length) return bad(4);
      const pv = 1 + (ctx.privilege ? ctx.privilege(5) : 0) / 10000; // Thần Thú Bang: tăng sát thương lên boss bang
      my.forEach(u => { const star = ctx.starOf ? ctx.starOf(u.card) : 0, a = rows(add).filter(z => star >= z.star).sort((p, q) => q.star - p.star)[0], m = pv * (a ? 1 + a.attr[0][1] / 10000 : 1); u.attr = Object.assign({}, u.attr, { 2: Math.round((u.attr[2] || 0) * m), 35: Math.round((u.attr[35] || 0) * m) }); });
      const f = kit.fight([bossUnit(b, s, my)], 'bg_103', { report_type: 1, dun_type: 134 }, my), dmg = Math.min(s.hp, Math.max(0, Math.round((f.sim.units.find(u => u.camp === 2) || { hp: 0 }).hp <= 0 ? s.hp : s.hp - f.sim.units.find(u => u.camp === 2).hp)));
      if (type !== 1) { kit.reward(f.id, { dun_type: 134, dun_id: 0, items: [], win: f.win }); return send(14511, { result: 0, type, battle_result: f.br, kill_reward: [] }); }
      if (st.extra) st.extra = 0; else st.n++;
      const rate = dif(b, s.d).wound_score_rate || 20, ps = Math.max(1, Math.round(dmg / s.max * rate * 50)), gs = Math.round(ps * (1 + s.d * 0.1)), p = w.p[me()] = w.p[me()] || { s: 0, d: 0, ds: 0 }, d = dayNo();
      if (p.d !== d) { p.d = d; p.ds = 0; } p.s += ps; p.ds += ps; x.score += gs; w.dl = w.dl || {}; w.dl[d] = pRank(d).map(z => z.id); Object.keys(w.dl).forEach(k => { if (+k < d - 8) delete w.dl[k]; });
      const me1 = kit.meProf(); x.logs.unshift({ battle_id: f.id, battle_time: now(), role_id: me(), role_name: me1.name, role_icon: kit.icon(me1), card_id: card(b, s.d), difficulty: s.d, round: s.r, person_score_change: ps, guid_score_change: gs, battle_result: f.win ? 1 : 0 }); x.logs.length = Math.min(30, x.logs.length);
      let kill = []; s.hp -= dmg;
      if (f.win || s.hp <= 0) { const l = difs(b), i = l.findIndex(z => z.difficulty === s.d); if (i < l.length - 1) { s.d = l[i + 1].difficulty; } else s.r++; s.max = maxHp(g, s.d, s.r); s.hp = s.max; kill = T('cross_guild_boss_basic').kill_reward; if (f.rounds < K_ROUND) st.extra = 1; }
      if (used) { const h = x.help[used.rid]; if (h) h.used = (h.used || 0) + 1; kit.give(T('cross_guild_boss_basic').selected_reward, send); }
      const base = T('cross_guild_boss_basic').battle_reward, more = ctx.privilege ? ctx.privilege(6) : 0; kit.give(base.concat(kill || [], more ? [[base[0][0], more]] : []), send);
      kit.reward(f.id, { dun_type: 134, dun_id: 0, items: K.items(base), win: f.win, skipGive: 1, spe_list: [{ id: 1, num: dmg, desc: 'Sát thương' }, { id: 2, num: ps, desc: 'Điểm' }] });
      touch(); send(14511, { result: 0, type, battle_result: f.br, kill_reward: K.items(kill) }); send(14502, info());
    },
    14512: (r, send) => { const g = gid(); if (!g) return send(14512, { result: 1, uid_list: [] }); const x = box(roll(), g), l = [...new Set((r.uid_list || []).map(Number))].map(snap).filter(Boolean).slice(0, T('cross_guild_boss_basic').select_num || 3), o = x.help[me()] || { used: 0 }; x.help[me()] = { used: o.used || 0, uids: l.map(z => z.uid), pets: l }; touch(); send(14512, { result: 0, uid_list: l.map(z => z.uid) }); send(14502, info()); },
    14513: (r, send) => { const g = gid(), b = difs(+r.boss_type).length ? +r.boss_type : 1, s = g ? box(roll(), g).boss[b] : { d: 1, r: 1, hp: 1e6, max: 1e6 }; send(14513, { result: 0, boss_type: b, hero: K.DH.unitToHeroInfo(bossUnit(b, s, ctx.myTeam())) }); },
    14514: (r, send) => { const g = gid(), h = g && box(roll(), g).help[me()], n = h ? (h.used || 0) - st.drawn : 0; if (n <= 0) return send(14514, { result: 1 }); st.drawn += n; kit.give(T('cross_guild_boss_basic').assist_reward.map(([i, c]) => [i, c * n]), send); send(14514, { result: 0 }); send(14502, info()); },
  };
  const K_ROUND = kit.B.MAX_ROUND || 15;
  return { handlers: H, dump: () => st, load: d => Object.assign(st, d || {}), pushInit: send => { H[14501]({}, send); if (gid()) send(14502, info()); } };
}
module.exports = { make };
