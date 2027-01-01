// Thần Thú GO – Chiến Trường Di Tích (14461–14490): bản đồ 91 ô, mỗi người 3 đội; hạ lính canh chiếm cứ điểm, cho đội trấn thủ, đánh bang khác, thám hiểm di tích.
const K = require('./kit24');
const { T, rows, now, dayNo, dayStart, weekNo, weekStart, clamp, pick, wpick } = K;
const PHY = 150, LT = 132;
function make(ctx, kit) {
  const { hub } = ctx, me = kit.myId, st = { week: 0 };
  const B = () => T('cross_ancient_battle_basic');
  const W = () => K.shared(hub, st, 'anc', () => ({ week: 0, grids: {}, p: {}, g: {} }));
  const touch = () => { if (hub) hub.touchWorld(); };
  const gid = () => (ctx.GLD ? ctx.GLD.myGuildId() : 0);
  const prof = id => (id === me() ? kit.meProf() : hub && hub.getProfile(id)) || { role_id: id, name: 'HLV_' + id, lev: 1, power: 0, guild_name: '' };
  const guildOf = id => (hub ? hub.getGuild(id) : id && id === gid() ? { guild_id: id, name: ctx.GLD.myGuildName(), icon: 1, members: { [me()]: { role_id: me(), job: 1 } } } : null);
  const season = () => (weekNo() % 21) + 1, mapId = () => (weekNo() % 2) + 1;
  const start = w => weekStart(w === undefined ? weekNo() : w) + 86400 + 9 * 3600, end = () => weekStart(weekNo()) + 6 * 86400 + 22 * 3600; // thứ Ba 9h tới Chủ nhật 22h
  const live = () => now() >= start() && now() < end();
  const cells = () => T('cross_ancient_battle_grid')[mapId()], cell = i => cells()[i], kind = i => (cell(i) || {}).type;
  const openAt = i => start() + ((cell(i).open_day || 1) - 1) * 86400;
  const near = i => (cell(i).neighbor_grid_list || []);
  const MON = (() => { let l = null; return () => l || (l = Object.keys(T('dun_monster')).filter(x => x.length === 8 && /^(1[01]|546)/.test(x)).map(Number)); })();
  const avg = () => { const l = ctx.live().map(h => h.lev || 1).sort((a, b) => b - a).slice(0, 12); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 100; };
  function mobId(seed) { // lấy gói quái có cấp gần với người chơi
    const w = W(); if (!w.pool) { const a = Math.max(60, avg()), lv = m => { const s = (K.DH.getMonsterBag(m) || { slots: [] }).slots[0]; return s ? s.lev : 999; }; w.pool = MON().map(m => [m, Math.abs(lv(m) - a)]).sort((x, y) => x[1] - y[1]).slice(0, 24).map(x => x[0]); }
    return w.pool[Math.abs(seed) % w.pool.length];
  }
  const newMon = i => { const t = T('cross_ancient_battle_grid_type')[kind(i)] || { mon_num: 0, boss_num: 0 }, o = {}; for (let n = 1; n <= t.mon_num + t.boss_num; n++) o[n] = { mid: mobId(i * 7 + n * 3), type: n > t.mon_num ? 2 : 1, dead: 0 }; return o; };
  const G = i => { const w = W(); return w.grids[i] || (w.grids[i] = { own: 0, sh: 0, mon: newMon(i), kill: {}, gd: {}, rec: 0 }); };
  const blank = () => ({ phy: PHY, pt: now(), teams: {}, inh: {}, rel: 0, rd: 0, s: 0, w: 0, ex: {}, day: 0, cnt: {}, tk: {}, drawn: [], logs: { 1: [], 2: [] }, note: [], bub: 0 });
  const P = id => { const w = W(); return w.p[id || me()] || (w.p[id || me()] = blank()); };
  const GD = id => { const w = W(); return w.g[id] || (w.g[id] = { s: 0, t: now(), logs: [], sh: 0, cd: 0, cap: {}, tg: [] }); };
  const owned = g => Object.keys(W().grids).map(Number).filter(i => W().grids[i].own === g);
  const relicOwn = (i, g) => !!g && near(i).some(n => (W().grids[n] || {}).own === g); // di tích thuộc về bang đang giữ cứ điểm sát bên
  function reset(w) { w.last = { week: w.week, g: gRank(w).map(x => x.guild_id), p: pRank('s').map(x => x.id), gs: Object.fromEntries(Object.keys(w.g).map(k => [k, w.g[k].s])) }; w.week = weekNo(); w.grids = {}; w.p = {}; w.g = {}; delete w.pool; touch(); }
  const gRank = w => Object.keys((w || W()).g).map(id => { const g = guildOf(+id); return g ? { rank: 0, srv_id: 1, srv_name: 'S1', guild_id: +id, guild_name: g.name || '', guild_icon: g.icon || 1, score: Math.round((w || W()).g[id].s) } : null; }).filter(x => x && x.score > 0).sort((a, b) => b.score - a.score).map((x, i) => Object.assign(x, { rank: i + 1 }));
  const pRank = k => { const w = W(); return Object.keys(w.p).map(id => ({ id: +id, v: w.p[id][k] || 0 })).filter(x => x.v > 0).sort((a, b) => b.v - a.v); };
  const prize = (tb, i) => (rows(T(tb)[season()]).sort((a, b) => a.rank - b.rank).find(x => i + 1 <= x.rank) || {}).reward;
  function tick() {
    const w = W(); if (w.week !== weekNo()) reset(w);
    Object.keys(w.g).forEach(id => { const g = w.g[id], n = Math.floor((Math.min(now(), end()) - g.t) / 1800); if (n > 0) { g.t += n * 1800; owned(+id).forEach(i => { g.s += n * ((cell(i).grip_score || [[30, 0]])[0][1]); }); touch(); } });
    Object.values(w.grids).forEach(c => { if (c.rec && c.rec < now() && !c.own) { Object.values(c.mon).forEach(m => { m.dead = 0; delete m.hp; }); c.rec = 0; } });
    const p = P(); const n = Math.floor((now() - p.pt) / 300); if (n > 0) { p.pt += n * 300; if (p.phy < PHY) p.phy = Math.min(PHY, p.phy + n); }
    if (p.day !== dayNo()) { p.day = dayNo(); p.rel = 0; p.rd = 0; }
    if (st.week !== w.week) { const l = w.last; if (l && st.week === l.week) { const a = l.p.indexOf(me()), b = l.g.indexOf(gid()); if (a >= 0) kit.mail('Chiến Trường Di Tích – cá nhân', 'Mùa trước bạn đứng hạng ' + (a + 1) + '.', prize('cross_ancient_battle_personal_rank', a)); if (b >= 0) kit.mail('Chiến Trường Di Tích – Bang', 'Mùa trước Bang của bạn đứng hạng ' + (b + 1) + '.', prize('cross_ancient_battle_guild_rank_json', b)); st.title = b === 0 ? 1 : 0; } else st.title = 0; st.week = w.week; }
    return w;
  }
  const bump = (k, n) => { const p = P(); p.tk[k] = (p.tk[k] || 0) + (n || 1); };
  const capVal = t => { const g = gid() && GD(gid()), l = g ? Object.keys(g.cap).map(Number) : []; return t === 4 ? l.filter(i => kind(i) < 4).length : t === 5 ? l.filter(i => kind(i) === 2 || kind(i) === 3).length : t === 6 ? l.filter(i => kind(i) === 3).length : t === 7 ? l.filter(i => kind(i) === 5).length : l.includes(46) ? 1 : 0; };
  const tasks = () => rows(T('cross_ancient_battle_task')).map(c => { const v = c.type === 2 ? capVal(c.event_type) : P().tk[c.event_type] || 0; return { id: c.id, finish_num: Math.min(v, c.event_val), need_num: c.event_val, status: P().drawn.includes(c.id) ? 1 : 0 }; }); // client: 1 là đã nhận
  const glog = (g, type, o) => { const x = GD(g); x.logs.unshift(Object.assign({ log_id: x.nl = (x.nl || 0) + 1, type, log_time: now(), role_name: '', pos: 0, score: 0, enemy_guild_name: '', enemy_role_name: '', battle_result: 0 }, o)); x.logs.length = Math.min(60, x.logs.length); };
  function capture(i, g, by) {
    const c = G(i), old = c.own; if (old) { Object.values(c.gd).forEach(d => { const t = P(d.rid).teams[d.team]; if (t) t.grid = 0; }); }
    c.own = g; c.gd = {}; c.kill = {}; c.sh = now() + (B().protect_time || 600); GD(g).cap[i] = 1; near(i).filter(n => kind(n) === 5).forEach(n => { GD(g).cap[n] = 1; }); glog(g, 1, { role_name: prof(by).name, pos: i }); touch();
  }
  const release = i => { const c = G(i); c.own = 0; c.gd = {}; c.kill = {}; c.mon = newMon(i); c.sh = 0; touch(); };
  const shieldOf = i => { const c = W().grids[i]; if (!c || !c.own) return 0; return Math.max(c.sh || 0, GD(c.own).sh || 0); };
  const gridMsg = i => { const c = W().grids[i], g = gid(), rel = kind(i) === 5, own = rel ? (relicOwn(i, g) ? g : 0) : (c && c.own) || 0, x = own && guildOf(own), n = c ? Object.values(c.gd).length : 0, sh = shieldOf(i), t = openAt(i);
    return { grid_id: i, srv_id: own ? 1 : 0, srv_name: own ? 'S1' : '', guild_name: x ? x.name || '' : '', guild_icon: x ? x.icon || 1 : 0, role_num: n, belong_guild_id: own, is_target: g && GD(g).tg.includes(i) ? 1 : 0, shield_time: sh > now() ? sh : 0, explore_time: rel && (P().ex[i] || 0) > now() ? P().ex[i] : 0, open_time: t > now() ? t : 0, survival_num: c && !c.own ? Object.values(c.mon).filter(m => !m.dead).length : n, is_me_guarding: c && Object.values(c.gd).some(d => d.rid === me()) ? 1 : 0 }; };
  const basic = () => { tick(); const g = gid(), on = live(); return { result: 0, season: season(), stage: on ? 4 : 2, start_time: now() < end() ? start() : start(weekNo() + 1), register_status: g ? 2 : 0, is_red: g && on && tasks().some(t => !t.status && t.finish_num >= t.need_num) ? 1 : 0, reg_guild_id: g, end_remain_time: Math.max(0, end() - now()) }; };
  const info = () => { const w = tick(), p = P(), g = gid(), x = g ? GD(g) : { sh: 0, cd: 0 }; return { result: 0, season: season(), map_id: mapId(), group_id: 1, group_lev: Math.round(avg()), physical: p.phy, shield_time: x.sh > now() ? x.sh : 0, shield_cd: x.cd > now() ? x.cd : 0, team_set_num: 0, relive_num: p.rel, end_time: end(), is_battle: 0, physical_speed: 300, grid_list: Object.keys(cells()).filter(k => k !== '_adapter_').map(Number).filter(i => kind(i) !== 4 && (w.grids[i] || kind(i) === 5 || openAt(i) > now() || (x.tg || []).includes(i))).map(gridMsg), is_quick_fight: p.quick ? 1 : 0 }; };
  // ===== Đội =====
  // Thông tin pet đầy đủ của từng đội chỉ giữ trong RAM (nặng), mất thì dựng lại từ chỉ số đã lưu
  const SN = (hub || st).ancSnap || ((hub || st).ancSnap = {}), snap = n => { const t = P().teams[n]; if (!t) return; const o = SN[me()] || (SN[me()] = {}), l = t.list.filter(x => ctx.heroOf(x.uid)); l.strat = t.strat; o[n] = { heroes: l.map(x => ctx.heroFull(ctx.heroOf(x.uid))), units: unitOf(l), camp: t.camp, power: powerOf(t.list) }; };
  const heroesOf = (d, n, units) => ((SN[d] || {})[n] || {}).heroes || units.map(u => Object.assign(K.DH.unitToHeroInfo(u), { uid: u.uid }));
  const foeTeams = id => { const o = {}; [1, 2, 3].forEach(n => { const s = (SN[id] || {})[n]; if (s && P(id).teams[n]) o[n] = s; }); if (!Object.keys(o).length) { const p = prof(id), t = p.teamSnapshot; if (t && (t.battleUnits || []).length) o[1] = { heroes: t.heroInfos || [], units: t.battleUnits.map((u, i) => Object.assign({}, u, { uid: ((t.heroInfos || [])[i] || {}).uid || i + 1 })), camp: (t.campGroup || [])[0] || { group: 1, hero_list: [] }, power: p.power || 0 }; } return o; };
  const aliveUnits = (id, s) => s.units.filter(u => !(P(id).inh[u.uid] && P(id).inh[u.uid].hp <= 0)).map(u => { const h = P(id).inh[u.uid], x = Object.assign({}, u, { pvp: 1 }); if (h) x.hpPct = clamp(h.hp / Math.max(1, u.attr[1]), 0.001, 1); return x; });
  const unitOf = l => ctx.buildTeamFromHeroList(l).map((u, k) => Object.assign(u, { uid: l.filter(x => ctx.heroOf(x.uid))[k].uid }));
  const teamUnits = n => { const p = P(), t = p.teams[n]; if (!t) return []; const l = t.list.filter(x => ctx.heroOf(x.uid)); l.strat = t.strat; return unitOf(l).filter(u => !(p.inh[u.uid] && p.inh[u.uid].hp <= 0)).map(u => { const h = p.inh[u.uid]; if (h) u.hpPct = clamp(h.hp / Math.max(1, u.attr[1]), 0.001, 1); return u; }); };
  const powerOf = l => l.reduce((s, x) => { const h = ctx.heroOf(x.uid); return s + (h ? ((h.attr || []).find(a => a.key === 34) || {}).value || 0 : 0); }, 0);
  const teamMsg = n => { const t = P().teams[n]; return { team_id: n, hero_list: t.list.map(x => ctx.heroOf(x.uid)).filter(Boolean).map(ctx.heroFull), camp_list: [t.camp], power: powerOf(t.list), grid_id: t.grid || 0 }; };
  const teamList = () => ({ result: 0, team_list: Object.keys(P().teams).map(Number).sort().map(teamMsg) });
  const inhMsg = p => Object.keys(p.inh).map(u => ({ uid: +u, hp: Math.min(2147483000, p.inh[u].hp), hero_id: p.inh[u].hid }));
  const keep = (p, my, us) => us.forEach(u => { const t = my.find(z => z.pos === u.pos); if (t) p.inh[t.uid] = { hp: u.hp <= 0 ? 0 : Math.max(1, Math.round((t.attr[1] || 1) * u.hp / u.hpMax)), hid: t.hero_id || Math.floor(t.card / 10000) }; });
  function ensure() { const p = P(); if (Object.keys(p.teams).length) return; const l = ctx.lineup().filter(x => ctx.heroOf(x.uid)).map(x => ({ uid: x.uid, pos: x.pos })); if (l.length) p.teams[1] = { list: l, grid: 0, camp: Object.assign({}, ctx.getCampGroups(1)[0], { group: 1, hero_list: l }) }; if (l.length) snap(1); }
  const detail = i => { const c = G(i), g = guildOf(c.own) || {}; return { grid_id: i, guild_id: c.own, guild_name: g.name || '', guild_icon: g.icon || 0, is_target: gid() && GD(gid()).tg.includes(i) ? 1 : 0, shield_time: shieldOf(i) > now() ? shieldOf(i) : 0, role_list: Object.keys(c.gd).map(k => { const d = c.gd[k], r = prof(d.rid); return { role_id: d.rid, role_icon: kit.icon(r), name: r.name || '', pos: +k, hero_list: heroesOf(d.rid, d.team, d.units), camp_list: [d.camp], power: d.power, inherit_list: d.units.map(u => ({ uid: u.uid, hp: Math.min(2147483000, Math.round((u.attr[1] || 1) * (u.hpPct === undefined ? 1 : u.hpPct))), hero_id: u.hero_id || Math.floor(u.card / 10000) })), token_list: [] }; }) }; };
  const neutral = i => { const c = G(i); return { grid_id: i, recovery_time: c.rec || 0, mon_list: Object.keys(c.mon).map(k => ({ index: +k, mproduct_id: c.mon[k].mid, type: c.mon[k].type, is_dead: c.mon[k].dead ? 1 : 0 })), kill_list: Object.keys(c.kill).sort((a, b) => c.kill[b] - c.kill[a]).map((id, k) => { const g = guildOf(+id) || {}; return { rank: k + 1, guild_id: +id, guild_name: g.name || '', guild_icon: g.icon || 1, srv_id: 1, srv_name: 'S1', kill_num: c.kill[id] }; }) }; };
  const canGo = i => { const g = gid(), l = owned(g); return !l.length || near(i).some(n => l.includes(n)); };
  const station = (i, k, n, us) => { const p = P(), t = p.teams[n], c = G(i); t.grid = i; snap(n); c.gd[k] = { rid: me(), team: n, units: us || teamUnits(n), camp: t.camp, power: powerOf(t.list) }; touch(); };
  const noB = { battle_result: { result: 0, battles: [], stat: [] } };
  const spend = n => { const p = P(); p.phy -= n; bump(1, n); };
  const log = (id, type, o) => { const p = P(id); p.logs[type].unshift(Object.assign({ battle_type: type }, o)); p.logs[type].length = Math.min(30, p.logs[type].length); };
  const points = (win, f, i, tg, atk) => { const p = P(), r = win ? B().win_score : B().fail_score, b = win ? B().battle_win_score : B().battle_fail_score; p.s += r; p.w += b; GD(gid()).s += r; if (win) { bump(3, 1); if (ctx.bump) ctx.bump('ancient_battle_win', 1); } log(me(), tg ? 2 : 1, { battle_id: f.id, battle_time: now(), target_role_id: tg || 0, target_role_name: tg ? prof(tg).name : 'Lính canh', role_icon: tg ? kit.icon(prof(tg)) : { face_id: 1, frame_id: 0 }, battle_score_change: b, score_change: r, battle_result: win ? 1 : 0, grid: i, atk_type: 1 }); return { role_score: r, battle_score: b }; };
  const rob = id => { const q = P(id), g = Math.min(B().honor_fight_score || 2000, Math.floor(q.s * 0.2)); q.s -= g; P().s += g; touch(); return g; };
  const honorLog = (id, win, bid, g) => { const a = prof(me()), b = prof(id), t = now(); log(me(), 2, { battle_id: bid, battle_time: t, target_role_id: id, target_role_name: b.name, role_icon: kit.icon(b), battle_score_change: 0, score_change: g, battle_result: win ? 1 : 0, grid: 0, atk_type: 1 }); log(id, 2, { battle_id: bid, battle_time: t, target_role_id: me(), target_role_name: a.name, role_icon: kit.icon(a), battle_score_change: 0, score_change: -g, battle_result: win ? 0 : 1, grid: 0, atk_type: 2 }); if (gid()) glog(gid(), win ? 6 : 8, { role_name: a.name, enemy_guild_name: b.guild_name || '', enemy_role_name: b.name, battle_result: win ? 1 : 0 }); if (b.guild_id) glog(b.guild_id, win ? 7 : 9, { role_name: b.name, enemy_guild_name: a.guild_name || '', enemy_role_name: a.name, battle_result: win ? 0 : 1 }); };
  const drops = () => { const l = []; for (let k = 0; k < (B().battle_drop ? B().battle_drop[0][2] : 1); k++) l.push(pick([[1, 25000], [72011, 1], [72011, 2], [72011, 5]])); return l; };
  const need = (op, bad, f) => (r, send) => { tick(); ensure(); if (!gid() || !live()) return send(op, Object.assign({ result: 1 }, bad)); return f(r, send, n => send(op, Object.assign({}, bad, { result: n }))); };
  const end1 = (send, i) => { send(14462, info()); send(14467, { result: 0, inherit_list: inhMsg(P()) }); send(14479, teamList()); if (i) { const c = G(i); if (c.own) send(14466, { result: 0, grid_id: i, grid_detail_info: detail(i) }); else send(14472, { result: 0, grid_id: i, grid_neutral: neutral(i) }); } };
  const H = {
    14461: (r, send) => send(14461, basic()),
    14462: (r, send) => { ensure(); send(14462, info()); },
    14463: (r, send) => send(14463, { result: 0, log_list: gid() ? GD(gid()).logs : [] }),
    14464: (r, send) => { tick(); const l = W().last, g = l && l.g[0] ? guildOf(l.g[0]) : null, m = g ? Object.values(g.members || {}) : [], role = j => { const x = m.find(z => z.job === j), p = x && prof(x.role_id); return { name: p ? p.name : '', role_icon: kit.icon(p) }; }; send(14464, { result: g ? 0 : 1, srv_id: 1, guild_icon: g ? g.icon || 1 : 0, guild_name: g ? g.name || '' : '', guild_president: role(1), guild_vice_president: role(2), title_status: st.title || 0 }); },
    14465: need(14465, { team_list: [] }, (r, send, bad) => { const p = P(), used = {}; (r.team_list || []).forEach(t => { const n = +t.team, c = (t.camp_group_list || [])[0] || {}; if (n < 1 || n > 3 || (p.teams[n] && p.teams[n].grid)) return; const l = (c.hero_list || []).filter(x => ctx.heroOf(+x.uid) && +x.pos > 0 && !used[x.uid] && (used[x.uid] = 1)).map(x => ({ uid: +x.uid, pos: +x.pos })); if (l.length) p.teams[n] = { list: l, strat: (c.strategy || {}).type, grid: 0, camp: { group: n, hero_list: l, trainer_treasure: c.trainer_treasure || {}, suit_camp: c.suit_camp || {}, strategy: c.strategy || {} } }; else delete p.teams[n]; if (p.teams[n]) snap(n); else if (SN[me()]) delete SN[me()][n]; }); touch(); send(14465, teamList()); send(14479, teamList()); }),
    14466: (r, send) => { tick(); const i = +r.grid_id; if (!cell(i)) return send(14466, { result: 1, grid_id: i, grid_detail_info: { grid_id: i, role_list: [] } }); send(14466, { result: 0, grid_id: i, grid_detail_info: detail(i) }); },
    14467: (r, send) => { tick(); send(14467, { result: 0, inherit_list: inhMsg(P()) }); },
    14468: need(14468, { team_id: 0, relive_num: 0 }, (r, send, bad) => { const p = P(), n = +r.team_id, t = p.teams[n], c = T('cross_ancient_battle_revive')[p.rel + 1]; if (!t || t.grid || !c) return bad(1); if (c.cost && !kit.pay(c.cost, send)) return bad(2); p.rel++; t.list.forEach(x => { delete p.inh[x.uid]; }); touch(); send(14468, { result: 0, team_id: n, relive_num: p.rel }); end1(send); }),
    14469: need(14469, { grid_id: 0, team_id: 0, pos: 0 }, (r, send, bad) => { const i = +r.grid_id, n = +r.team_id, k = +r.pos || 1, c = cell(i) && G(i), t = P().teams[n]; if (!c || !t || t.grid || c.own !== gid() || c.gd[k] || k > ((T('cross_ancient_battle_grid_type')[kind(i)] || {}).total_num || 6) || Object.values(c.gd).some(d => d.rid === me())) return bad(1); if (!teamUnits(n).length) return bad(2); station(i, k, n); send(14469, { result: 0, grid_id: i, team_id: n, pos: k }); end1(send, i); }),
    14470: need(14470, { grid_id: 0, explore_type: 0, reward: [], mproductid: 0, hp: 0, physical: 0 }, (r, send, bad) => {
      const i = +r.grid_id, p = P(), c = B().explore_phy_cost; if (kind(i) !== 5 || !relicOwn(i, gid()) || openAt(i) > now()) return bad(1); if (p.phy < c) return bad(2); if ((p.ex[i] || 0) > now()) return bad(3);
      const e = wpick(rows(T('cross_ancient_battle_battle_event')).filter(x => !(x.daily_limit && p.rd)), x => (x.type === 2 ? 800 : (x.weight || 0) + (x.new_weight || 0))); if (e.daily_limit) p.rd = 1;
      spend(c); p.ex[i] = now() + (B().explore_cd || 120); bump(2, 1); if (ctx.bump) ctx.bump('ancient_battle_explore', 1); let rw = [], mid = 0;
      const free = [1, 2, 3].filter(n => p.teams[n] && !p.teams[n].grid), hurt = f => free.forEach(n => teamUnits(n).forEach(u => { const m = u.attr[1], h = p.inh[u.uid] ? p.inh[u.uid].hp : m; p.inh[u.uid] = { hp: clamp(Math.round(f(h, m)), 1, m), hid: u.hero_id || Math.floor(u.card / 10000) }; }));
      if (e.type === 1) { rw = e.reward; kit.give(rw, send); } else if (e.type === 2) { mid = mobId(i + Math.floor(Math.random() * 99)); p.fight = mid; } else if (e.type === 3) hurt(h => h * (1 - e.value / 100)); else if (e.type === 4) hurt((h, m) => h + m * e.value / 100); else p.phy += e.value;
      touch(); send(14470, { result: 0, grid_id: i, explore_type: e.index, reward: K.items(rw), mproductid: mid, hp: 0, physical: p.phy }); end1(send);
    }),
    14471: need(14471, Object.assign({ team_id: 0, physical: 0, role_score: 0, battle_score: 0 }, noB), (r, send, bad) => {
      const p = P(), n = +r.team_id || [1, 2, 3].find(k => p.teams[k] && !p.teams[k].grid && teamUnits(k).length), my = n && !(p.teams[n] || {}).grid ? teamUnits(n) : []; if (!p.fight || !my.length) return bad(1);
      const f = kit.fight(kit.mobs(p.fight, 0.85), 'bg_104', { report_type: 1, dun_type: 132 }, my); keep(p, my, f.mine); p.fight = 0; const s = points(f.win, f, 0), l = f.win ? [[72011, 50], [26003, 100], [26001, 400]] : []; kit.give(l, send); kit.reward(f.id, { dun_type: 132, dun_id: 0, items: K.items(l), win: f.win, skipGive: 1 }); touch();
      send(14471, Object.assign({ result: 0, team_id: n, physical: p.phy, battle_result: f.br }, s)); end1(send);
    }),
    14472: (r, send) => { tick(); const i = +r.grid_id; if (!cell(i)) return send(14472, { result: 1, grid_id: i, grid_neutral: { grid_id: i, recovery_time: 0, mon_list: [], kill_list: [] } }); send(14472, { result: 0, grid_id: i, grid_neutral: neutral(i) }); },
    14473: need(14473, Object.assign({ pos: 0, team_id: 0, physical: 0, role_score: 0, battle_score: 0 }, noB), (r, send, bad) => {
      const i = +r.grid_id, k = +r.pos, n = +r.team_id, p = P(), g = gid(), c = cell(i) && G(i), m = c && c.mon[k]; if (!m || m.dead || c.own || kind(i) > 3 || openAt(i) > now() || !canGo(i)) return bad(1);
      if (p.phy < B().atk_physical) return bad(2); const t = p.teams[n], my = t && !t.grid ? teamUnits(n) : []; if (!my.length) return bad(3); if (owned(g).filter(x => kind(x) < 4).length >= B().occupy_num) return bad(4);
      spend(B().atk_physical); const f = kit.fight(kit.mobs(m.mid, clamp(0.55 + kind(i) * 0.1 + (m.type === 2 ? 0.12 : 0), 0.5, 1.1)), 'bg_104', { report_type: 1, dun_type: 132 }, my); keep(p, my, f.mine); const s = points(f.win, f, i);
      if (f.win) { m.dead = 1; c.kill[g] = (c.kill[g] || 0) + 1; c.rec = now() + (B().rf_guard_time || 7200); if (Object.values(c.mon).every(x => x.dead)) { const top = Object.keys(c.kill).sort((a, b) => c.kill[b] - c.kill[a])[0]; c.rec = 0; capture(i, +top, me()); if (+top === g && teamUnits(n).length) station(i, 1, n); } }
      const l = f.win ? drops() : []; kit.give(l, send); kit.reward(f.id, { dun_type: 132, dun_id: 0, items: K.items(l), win: f.win, skipGive: 1 }); touch(); send(14473, Object.assign({ result: 0, pos: k, team_id: n, physical: p.phy, battle_result: f.br }, s)); end1(send, i);
    }),
    14474: need(14474, Object.assign({ team_id: 0, role_score: 0, battle_score: 0, physical: 0 }, noB), (r, send, bad) => {
      const i = +r.grid_id, k = +r.pos, n = +r.team_id, p = P(), g = gid(), c = cell(i) && G(i), foe = c && c.own; if (!foe || foe === g || shieldOf(i) > now() || !canGo(i)) return bad(1);
      if (p.phy < B().atk_physical) return bad(2); const t = p.teams[n], my = t && !t.grid ? teamUnits(n) : []; if (!my.length) return bad(3); if (owned(g).filter(x => kind(x) < 4).length >= B().occupy_num) return bad(4);
      const d = c.gd[k] || Object.values(c.gd)[0], dk = d ? Object.keys(c.gd).find(x => c.gd[x] === d) : 0, m = Object.values(c.mon)[0]; spend(B().atk_physical);
      const them = d ? d.units.filter(u => (u.hpPct === undefined ? 1 : u.hpPct) > 0).map(u => Object.assign({}, u, { pvp: 1 })) : kit.mobs(m ? m.mid : mobId(i), 0.7), q = d ? prof(d.rid) : null; if (d) my.forEach(u => { u.pvp = 1; });
      const f = kit.fight(them, 'bg_104', { report_type: 1, dun_type: 132, def_icon: { power: d ? d.power : 0, type: 1, id: d ? d.rid : 0, role_icon: kit.icon(q), name: q ? q.name : 'Lính canh' } }, my); keep(p, my, f.mine); const s = points(f.win, f, i, d ? d.rid : 0), nm = kit.meProf().name, gn = (guildOf(g) || {}).name || '', fn = (guildOf(foe) || {}).name || '';
      if (d) { const dp = P(d.rid); f.foes.forEach(u => { const z = d.units.find(y => y.pos === u.pos); if (z) { z.hpPct = Math.max(0, u.hp / u.hpMax); dp.inh[z.uid] = { hp: Math.round((z.attr[1] || 1) * z.hpPct), hid: z.hero_id || Math.floor(z.card / 10000) }; } });
        log(d.rid, 2, { battle_id: f.id, battle_time: now(), target_role_id: me(), target_role_name: nm, role_icon: kit.meIcon(), battle_score_change: 0, score_change: 0, battle_result: f.win ? 0 : 1, grid: i, atk_type: 2 }); dp.bub = 1;
        if (f.win) { delete c.gd[dk]; if (dp.teams[d.team]) dp.teams[d.team].grid = 0; dp.note.unshift({ role_id: me(), role_icon: kit.meIcon(), name: nm, srv_id: 1, srv_name: 'S1', guild_name: gn, grid_id: i }); dp.note.length = Math.min(10, dp.note.length); }
        glog(g, 3, { role_name: nm, pos: i, enemy_guild_name: fn, enemy_role_name: q.name, battle_result: f.win ? 1 : 0 }); glog(foe, 4, { role_name: q.name, pos: i, enemy_guild_name: gn, enemy_role_name: nm, battle_result: f.win ? 0 : 1 }); if (hub) hub.sendTo(d.rid, 14490, { result: 0 }); }
      if (f.win && !Object.keys(c.gd).length) { glog(foe, 2, { pos: i, enemy_guild_name: gn, enemy_role_name: nm }); capture(i, g, me()); if (teamUnits(n).length) station(i, 1, n); }
      const l = f.win ? drops() : []; kit.give(l, send); kit.reward(f.id, { dun_type: 132, dun_id: 0, items: K.items(l), win: f.win, skipGive: 1 }); touch(); send(14474, Object.assign({ result: 0, team_id: n, physical: p.phy, battle_result: f.br }, s)); end1(send, i);
    }),
    14475: (r, send) => { const t = +r.type || 1; send(14475, { result: 0, type: t, log_list: P().logs[t] || [] }); },
    14476: (r, send) => { tick(); const l = gRank(), m = l.find(x => x.guild_id === gid()); send(14476, { result: 0, guild_rank: m ? m.rank : 0, guild_score: m ? m.score : 0, rank_list: l.slice(0, 50) }); },
    14477: (r, send) => { tick(); const t = +r.type, l = pRank(t === 16 ? 'w' : 's'), i = l.findIndex(x => x.id === me()); send(14477, { result: 0, type: t, my_rank: i + 1, my_score: i >= 0 ? l[i].v : 0, rank_list: l.slice(0, 50).map((x, k) => { const p = prof(x.id); return { rank_base: kit.rankBase(p, k + 1, x.v), srv_id: 1, srv_name: 'S1', power: p.power || 0, guild_name: p.guild_name || '', guild_id: p.guild_id || 0 }; }) }); },
    14478: need(14478, { shield_time: 0 }, (r, send, bad) => { const g = GD(gid()); if (ctx.GLD.myJob() > 2 || g.cd > now()) return bad(1); g.sh = now() + B().guild_shiled_time; g.cd = now() + B().guild_shiled_cd; touch(); send(14478, { result: 0, shield_time: g.sh }); end1(send); }),
    14479: (r, send) => { tick(); ensure(); send(14479, teamList()); },
    14480: (r, send) => { tick(); send(14480, { result: 0, task_list: tasks() }); },
    14481: (r, send) => { tick(); const c = T('cross_ancient_battle_task')[+r.task_id], x = c && tasks().find(t => t.id === c.id); if (!c || x.status || x.finish_num < x.need_num) return send(14481, { result: 1, task_id: +r.task_id }); P().drawn.push(c.id); kit.give(c.reward, send); touch(); send(14481, { result: 0, task_id: c.id }); H[14480]({}, send); },
    14482: (r, send) => { if (st.title !== 1) return send(14482, { result: 1 }); st.title = 2; const j = ctx.GLD.myJob(), c = T('cross_ancient_battle_summary_reward')[j] || T('cross_ancient_battle_summary_reward')[4]; kit.give(c.reward, send); if (ctx.SP && ctx.SP.unlockTitle) ctx.SP.unlockTitle(c.title_id, send); send(14482, { result: 0 }); H[14464]({}, send); },
    14483: need(14483, { grid_id: 0 }, (r, send, bad) => { const i = +r.grid_id, c = cell(i) && G(i); if (!c || c.own !== gid() || ctx.GLD.myJob() > 2) return bad(1); Object.values(c.gd).forEach(d => { const t = P(d.rid).teams[d.team]; if (t) t.grid = 0; }); release(i); send(14483, { result: 0, grid_id: i }); end1(send); }),
    14484: need(14484, { grid_id: 0 }, (r, send, bad) => { const i = +r.grid_id, c = cell(i) && G(i), k = c && Object.keys(c.gd).find(x => c.gd[x].rid === me()); if (!k) return bad(1); const t = P().teams[c.gd[k].team]; if (t) t.grid = 0; delete c.gd[k]; touch(); send(14484, { result: 0, grid_id: i }); end1(send, i); }),
    14485: need(14485, { grid_id: 0 }, (r, send, bad) => { const i = +r.grid_id, g = GD(gid()); if (!cell(i) || ctx.GLD.myJob() > 2) return bad(1); const k = g.tg.indexOf(i); if (k >= 0) g.tg.splice(k, 1); else { if (g.tg.length >= (B().guild_target_max || 3)) return bad(2); g.tg.push(i); } touch(); send(14485, { result: 0, grid_id: i }); end1(send); }),
    14486: (r, send) => send(14486, { result: 0, hero_list: ctx.live() }),
    14487: (r, send) => { const m = +r.mproduct_id, u = kit.mobs(m, 0.7); send(14487, { result: 0, mproduct_id: m, monster_list: u.map(x => K.DH.unitToHeroInfo(x)), camp_list: K.DH.unitsToCamp(u) }); },
    14488: (r, send) => send(14488, { result: 0, guard_list: P().note }),
    14489: (r, send) => { P().note = []; P().bub = 0; touch(); send(14489, { result: 0 }); },
    14490: (r, send) => send(14490, { result: P().bub ? 0 : 1 }),
    14492: (r, send) => { P().quick = +r.quick_fight ? 1 : 0; touch(); send(14492, { result: 0 }); },
    // Quyết Đấu Vinh Quang: dùng Cờ Vinh Quang thách người có điểm cá nhân cao, thắng cướp 20% điểm
    14493: (r, send) => { tick(); send(14493, { result: 0, rank_list: pRank('s').filter(x => x.id !== me()).slice(0, 10).map((x, k) => { const p = prof(x.id); return { rank_base: kit.rankBase(p, k + 1, x.v), srv_id: 1, srv_name: 'S1', power: p.power || 0, guild_name: p.guild_name || '', guild_id: p.guild_id || 0 }; }) }); },
    14494: (r, send) => { tick(); const id = +r.target_id, p = prof(id), o = foeTeams(id); send(14494, { result: Object.keys(o).length ? 0 : 1, guild_id: p.guild_id || 0, guild_name: p.guild_name || '', guild_icon: 1, role_id: id, role_icon: kit.icon(p), name: p.name || '', target: Object.keys(o).map(n => ({ team_id: +n, pos: +n, grid_id: ((P(id).teams[n] || {}).grid) || 0, hero_list: o[n].heroes, camp_list: [o[n].camp], power: o[n].power, inherit_list: o[n].units.map(u => ({ uid: u.uid, hp: Math.min(2147483000, P(id).inh[u.uid] ? P(id).inh[u.uid].hp : u.attr[1]), hero_id: u.hero_id || Math.floor(u.card / 10000) })), token_list: [] })) }); },
    14495: need(14495, Object.assign({ target_role_id: 0, role_score: 0, battle_score: 0 }, noB), (r, send, bad) => {
      const id = +r.target_role_id, q = P(id), s = foeTeams(id)[+r.target_team_id], n = +r.team_id, p = P(), t = p.teams[n], my = t && !t.grid ? teamUnits(n) : []; if (!s || id === me() || !q.s || !my.length) return bad(1);
      const them = aliveUnits(id, s); my.forEach(u => { u.pvp = 1; }); if (!kit.pay([[B().honor_fight_item || 20216, 1]], send)) return bad(2);
      const f = kit.fight(them.length ? them : kit.mobs(mobId(1), 0.3), 'bg_104', { report_type: 1, dun_type: 132, def_icon: { power: s.power, type: 1, id, role_icon: kit.icon(prof(id)), name: prof(id).name } }, my); keep(p, my, f.mine);
      if (them.length) f.foes.forEach(u => { const z = them.find(y => y.pos === u.pos); if (z) q.inh[z.uid] = { hp: u.hp <= 0 ? 0 : Math.max(1, Math.round(z.attr[1] * u.hp / u.hpMax)), hid: z.hero_id || Math.floor(z.card / 10000) }; });
      const g = f.win ? rob(id) : 0; kit.reward(f.id, { dun_type: 132, dun_id: 0, items: [], win: f.win, skipGive: 1 }); honorLog(id, f.win, f.id, g); send(14495, Object.assign({ result: 0, target_role_id: id, role_score: g, battle_score: 0, battle_result: f.br })); end1(send);
    }),
    14496: need(14496, { target_role_id: 0, role_score: 0, battle_score: 0 }, (r, send, bad) => { const id = +r.target_role_id, s = foeTeams(id)[+r.target_team_id]; if (!s || id === me() || !P(id).s || aliveUnits(id, s).length) return bad(1); if (!kit.pay([[B().honor_fight_item || 20216, 1]], send)) return bad(2); const g = rob(id); honorLog(id, 1, 0, g); send(14496, { result: 0, target_role_id: id, role_score: g, battle_score: 0 }); end1(send); }),
    14491: (r, send) => { P().bub = 0; touch(); send(14491, { result: 0 }); },
  };
  return { handlers: H, dump: () => st, load: d => Object.assign(st, d || {}), pushInit: send => { send(14461, basic()); if (gid() && live()) H[14480]({}, send); } };
}
module.exports = { make };
