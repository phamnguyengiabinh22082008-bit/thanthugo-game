// Thần Thú GO – Công Viên Thần Thú (14431–14455): bản đồ 19 ô, dò trứng / đánh thú hoang / đụng người chơi khác, Boss thần thú 2 lần mỗi ngày rồi giữ trứng thần thú.
const K = require('./kit24');
const { T, rows, now, dayNo, dayStart, weekNo, weekStart, clamp, pick, wpick } = K;
const LT = 340, LB = 341, LH = 342;
function make(ctx, kit) {
  const { hub } = ctx, me = kit.myId, st = { week: 0 };
  const B = () => T('cross_beast_park_basic');
  const W = () => K.shared(hub, st, 'park', () => ({ week: 0, day: 0, p: {}, g: {}, eggs: 0, eggSlot: '', beast: { st: 0 } }));
  const touch = () => { if (hub) hub.touchWorld(); };
  const gid = () => (ctx.GLD ? ctx.GLD.myGuildId() : 0);
  const prof = id => (id === me() ? kit.meProf() : hub && hub.getProfile(id)) || { role_id: id, name: 'HLV_' + id, lev: 1, power: 0, guild_name: '' };
  const guildOf = id => (hub ? hub.getGuild(id) : id && id === gid() ? { guild_id: id, name: ctx.GLD.myGuildName(), icon: 1 } : null);
  const at = ([h, m], d) => dayStart(d === undefined ? dayNo() : d) + h * 3600 + m * 60;
  const open = () => { const t = B().day_time, s = now(); return s >= at([t[0], 0]) && s < at([t[1], 0]); };
  const blank = () => ({ grid: 0, day: 0, pw: 0, eggs: {}, s: 0, f: 0, ev: null, inh: {}, logs: [], hit: 0, note: 0 });
  const P = id => { const w = W(), p = w.p[id || me()] || (w.p[id || me()] = blank()); return p; };
  // cấp nhóm: theo cấp pet trung bình của mình, lấy mốc gần nhất có trong bảng
  const lev = () => { const l = ctx.lineup().map(x => ctx.heroOf(x.uid)).filter(Boolean), a = l.length ? l.reduce((s, h) => s + (h.lev || 1), 0) / l.length : 100, ks = Object.keys(T('cross_beast_park_beast')).map(Number).filter(Boolean).sort((x, y) => x - y); return ks.filter(k => k <= a).pop() || ks[0]; };
  const fallen = () => { const n = B().collapse_time.filter(t => now() >= at(t)).length; const o = []; rows(T('cross_beast_park_map_grid')).forEach(g => { if ((g.fall_idx || []).some(i => i <= n)) o.push(g.index); }); return o; };
  const maxPw = () => B().day_power + (ctx.privilege ? ctx.privilege(3) : 0);
  const reward = (tb, i) => (rows(T(tb)).sort((a, b) => a.rank - b.rank).find(x => i + 1 <= x.rank) || {}).reward;
  const rank = k => { const w = W(); return Object.keys(w.p).map(id => ({ id: +id, v: w.p[id][k] || 0 })).filter(x => x.v > 0).sort((a, b) => b.v - a.v); };
  const gRank = () => { const w = W(); return Object.keys(w.g).map(id => { const g = guildOf(+id); return g ? { rank: 0, srv_id: 1, srv_name: 'S1', guild_id: +id, guild_name: g.name || '', guild_icon: g.icon || 1, score: Math.round(w.g[id]) } : null; }).filter(x => x && x.score > 0).sort((a, b) => b.score - a.score).map((x, i) => Object.assign(x, { rank: i + 1 })); };
  function score(n, fight) { const w = W(), p = P(); p.s += n; if (fight) p.f += n; if (gid()) w.g[gid()] = (w.g[gid()] || 0) + n; touch(); }
  // ===== Boss thần thú: 0 chờ · 1 đánh boss · 2 trứng sắp lộ · 3 giữ trứng · 4 vừa nở · 5 hết giờ =====
  const slots = () => B().beast_appear_time;
  function tick() {
    const w = W(), d = dayNo(), k = weekNo(), s = now();
    if (w.week !== k) { w.last = { week: w.week, s: rank('s').map(x => x.id), f: rank('f').map(x => x.id), g: gRank().map(x => x.guild_id) }; w.week = k; w.g = {}; Object.values(w.p).forEach(p => { p.s = 0; p.f = 0; }); touch(); }
    if (w.day !== d) { w.day = d; w.eggSlot = ''; w.beast = { st: 0, done: -1 }; Object.values(w.p).forEach(p => { p.grid = 0; p.ev = null; p.inh = {}; p.hit = 0; }); touch(); }
    const es = B().elf_egg_time.filter(t => s >= at(t)).length; if (w.eggSlot !== d + '_' + es) { w.eggSlot = d + '_' + es; w.eggs = es ? B().elf_egg_num + 2 * Object.values(w.p).filter(p => p.grid).length : 0; }
    const b = w.beast, i = slots().map((t, n) => (s >= at(t) ? n : -1)).filter(n => n >= 0).pop();
    if (i !== undefined && b.done !== i && b.slot !== i && s < at(slots()[i]) + B().beast_persist_time) { // boss xuất hiện
      const L = lev(), c = T('cross_beast_park_beast')[L], mid = pick(c.mproductid_list), m = K.DH.getMonsterBag(mid), top = Math.max(1e6, ...(hub ? hub.allProfiles().map(p => p.power || 0) : [kit.meProf().power || 0])), n = Math.max(1, hub ? hub.onlineCount() : 1);
      w.beast = { st: 1, slot: i, done: b.done, end: at(slots()[i]) + B().beast_persist_time, lev: L, card: K.DH.pickCardForHero((m && m.slots[0] && m.slots[0].hero_id) || 145, L, true), hp: Math.round(top * 9 * Math.min(6, n)), msgs: [], hold: null, sec: {}, gsec: {}, atk: {} }; w.beast.max = w.beast.hp; Object.values(w.p).forEach(p => { p.hit = 0; [LB, LH].forEach(t => { delete p.inh[t]; }); }); touch();
    }
    const x = w.beast;
    if (x.st === 1 && s >= x.end) { x.st = 5; x.done = x.slot; touch(); }
    if (x.st === 2 && s >= x.end) { x.st = 3; x.end += B().beast_egg_persist_time; if (x.hold) x.hold.at = Math.max(x.hold.at, x.end - B().beast_egg_persist_time); touch(); }
    if (x.st === 3 && s >= x.end) { settle(x); touch(); }
    if (x.st === 4 && s >= x.end) { x.st = 0; x.done = x.slot; touch(); }
    return w;
  }
  const holdAdd = (x, until) => { const h = x.hold; if (!h) return; const n = Math.max(0, until - h.at); x.sec[h.rid] = (x.sec[h.rid] || 0) + n; if (h.gid) x.gsec[h.gid] = (x.gsec[h.gid] || 0) + n; h.at = until; };
  function settle(x) {
    holdAdd(x, x.end); x.st = 4; x.end += B().beast_egg_settle_time; const gl = Object.keys(x.gsec).sort((a, b) => x.gsec[b] - x.gsec[a]).map(Number);
    x.res = { gid: gl[0] || 0, gs: gl, sec: Object.assign({}, x.gsec) }; x.pay = {}; // thưởng trả khi từng người vào xem
    const pl = Object.keys(x.sec).sort((a, b) => x.sec[b] - x.sec[a]); pl.forEach((id, i) => { x.pay[id] = { r: i }; }); Object.keys(x.atk).forEach(id => { x.pay[id] = Object.assign(x.pay[id] || {}, { n: x.atk[id] }); });
  }
  function claim() { // nhận thưởng boss/trứng của lượt vừa xong, thưởng mùa
    const w = W(), x = w.beast, p = P(), y = x.pay && x.pay[me()];
    if (y && !y.got) { y.got = 1; const l = [].concat(y.r !== undefined ? reward('cross_beast_park_beast_rank_reward', y.r) || [] : []); if (y.n) { l.push(...B().beast_join_reward); const a = rows(T('cross_beast_park_beast_attack_reward')).filter(z => z.count <= y.n).sort((q, r) => r.count - q.count)[0]; if (a) l.push(...a.reward); } const g = gid(), gi = x.res ? x.res.gs.indexOf(g) : -1; if (g && gi >= 0) l.push(...(reward('cross_beast_park_beast_guild_rank_reward', gi) || [])); if (l.length) kit.mail('Công Viên Thần Thú', 'Phần thưởng đánh Boss thần thú và giữ trứng thần thú.', l); touch(); }
    if (st.week !== weekNo()) { const l = w.last; if (l && st.week === l.week) { const a = l.s.indexOf(me()), b = l.f.indexOf(me()); if (a >= 0) kit.mail('Công Viên – điểm mùa', 'Bạn đứng hạng ' + (a + 1) + ' điểm thám hiểm tuần trước.', reward('cross_beast_park_personal_score_reward', a)); if (b >= 0) kit.mail('Công Viên – điểm chiến đấu', 'Bạn đứng hạng ' + (b + 1) + ' điểm chiến đấu tuần trước.', reward('cross_beast_park_beast_fight_score_reward', b)); } st.week = weekNo(); }
    if (p.day !== dayNo()) { p.day = dayNo(); p.pw = maxPw(); }
    if (p.grid && fallen().includes(p.grid)) { const f = fallen(), g = T('cross_beast_park_map_grid')[p.grid], to = (g.neighbor_grid_list || []).find(z => !f.includes(z)) || 10; p.grid = to; touch(); }
    return p;
  }
  const go = () => { const w = tick(); claim(); return w; };
  const eggs = p => [1, 2, 3, 4].map(i => { const e = p.eggs[i]; return { id: i, elf_egg_id: e ? e.e : 0, hatch_time: e ? e.t : 0 }; });
  const nextOf = (list, d) => { const t = list.map(x => at(x)).find(x => x > now()); return t || at(list[0], dayNo() + 1); };
  const basic = () => { const w = go(), o = open(), b = B(); return { result: 0, stage: gid() ? 3 : 2, round: (weekNo() % 100) + 1, status: o ? 1 : 0, status_end_time: o ? at([b.day_time[1], 0]) : now() < at([b.day_time[0], 0]) ? at([b.day_time[0], 0]) : at([b.day_time[0], 0], dayNo() + 1), reg_status: gid() ? 1 : 0, reg_end_time: weekStart(weekNo() + 1), next_beast_time: nextOf(slots()), is_red: gid() && o && P().pw > 0 ? 1 : 0, reg_guild_id: gid() }; };
  const info = () => { const w = go(), p = P(), x = w.beast, cnt = {}, ic = {}; Object.keys(w.p).forEach(id => { const g = w.p[id].grid; if (g) { cnt[g] = (cnt[g] || 0) + 1; const gg = guildOf(prof(+id).guild_id); ic[g] = (gg && gg.icon) || ic[g] || 0; } });
    return { result: 0, p_power: p.pw, my_grid: p.grid, grid_list: Object.keys(cnt).map(g => ({ grid: +g, member: cnt[g], guild_icon: ic[g] || 0 })), collapse_grid_list: fallen(), elf_egg_list: eggs(p), remain_egg_num: w.eggs, group_lev: lev(), next_grid_time: nextOf(B().collapse_time), next_egg_time: nextOf(B().elf_egg_time), beast_status: x.st, beast_status_end_time: x.st === 0 || x.st === 5 ? nextOf(slots()) : x.end, beast_card_id: x.card || 0 }; };
  // máu và đội hình
  const inh = lt => { const p = P(); return p.inh[lt] || (p.inh[lt] = {}); };
  const inhMsg = lt => ({ result: 0, lineup_type: lt, inherit_list: Object.keys(inh(lt)).map(u => ({ uid: +u, hp: Math.min(2147483000, inh(lt)[u].hp), hero_id: inh(lt)[u].hid })) });
  function team(lt, id) { const q = kit.squads(lt)[0]; if (!q) return []; const m = inh(lt); return q.units.filter(u => !(m[u.uid] && m[u.uid].hp <= 0)).map(u => { const h = m[u.uid]; if (h) u.hpPct = clamp(h.hp / Math.max(1, u.attr[1]), 0.001, 1); return u; }); }
  function keep(lt, my, f) { const m = inh(lt); f.mine.forEach(u => { const t = my.find(z => z.pos === u.pos); if (t) m[t.uid] = { hp: u.hp <= 0 ? 0 : Math.max(1, Math.round((t.attr[1] || 1) * u.hp / u.hpMax)), hid: (ctx.heroOf(t.uid) || {}).hero_id || 0 }; }); touch(); }
  const bad = { battle_result: { result: 0, battles: [], stat: [] } };
  const evMsg = (p, res) => { const e = p.ev || {}, o = e.t === 3 ? e.id : 0, r = o ? prof(o) : null; return { result: res || 0, explore_event_type: e.t || 0, elf_egg_id: e.t === 1 ? e.id : 0, wild_elf_info: { id: e.t === 2 ? e.id : 0, mproductid: e.t === 2 ? e.mid : 0 }, role_info: { srv_id: 1, srv_name: 'S1', name: r ? r.name : '', elf_egg_list: o ? eggs(P(o)) : [], fashion_use_list: [], power: r ? r.power || 0 : 0 }, power: e.t === 3 ? (r.power || 0) : 0, p_power: p.pw }; };
  const baseMsg = id => { const p = prof(id); return { role_id: id, role_name: p.name || '', srv_id: 1, face_id: p.face_id || 1, frame_id: p.frame_id || 0 }; };
  const simple = id => (hub ? hub.profileToSimpleRole(prof(id)) : ctx.PVP.mySimpleRole());
  const putEgg = (p, e, t) => { const i = [1, 2, 3, 4].find(k => !p.eggs[k]); if (!i) return false; p.eggs[i] = { e, t }; return true; };
  const log = (id, o) => { const p = P(id); p.logs.unshift(o); p.logs.length = Math.min(20, p.logs.length); };
  const msg = (x, type, target, hurm) => { const m = kit.meProf(); x.msgs.unshift({ guild_id: gid(), guild_name: m.guild_name || '', role_id: me(), role_name: m.name, type, target_name: target || '', hurm: hurm || 0, remain_hp: Math.max(0, x.hp), time: now() }); x.msgs.length = Math.min(30, x.msgs.length); };
  const snapTeam = lt => { const u = team(lt); return u.length ? u.map(z => { const c = Object.assign({}, z); return c; }) : null; };
  const H = {
    14431: (r, send) => send(14431, basic()),
    14432: (r, send) => send(14432, info()),
    14433: (r, send) => { send(14433, { result: gid() ? 0 : 1 }); send(14431, basic()); },
    14434: (r, send) => send(14434, { result: 0, hero_list: ctx.live() }),
    14435: (r, send) => { go(); const g = +r.grid, p = P(); if (!open() || !gid() || p.grid || !T('cross_beast_park_map_grid')[g] || fallen().includes(g)) return send(14435, { result: 1, grid: p.grid }); p.grid = g; touch(); send(14435, { result: 0, grid: g }); send(14432, info()); },
    14436: (r, send) => {
      const w = go(), p = P(), c = B(); if (!open() || !p.grid || p.pw < c.explore_power) return send(14436, evMsg(p, 1)); if (!team(LT).length) return send(14436, evMsg(p, 2));
      p.pw -= c.explore_power; if (ctx.bump) ctx.bump('beast_park_explore', c.explore_power);
      const L = lev(), near = Object.keys(w.p).map(Number).filter(id => id !== me() && w.p[id].grid === p.grid && prof(id).guild_id !== gid() && w.p[id].team && w.p[id].team.length);
      if (near.length && Math.random() < 0.35) p.ev = { t: 3, id: pick(near) };
      else if (w.eggs > 0 && Math.random() * (c.elf_egg_weight + c.wild_elf_weight) < c.elf_egg_weight) p.ev = { t: 1, id: wpick(rows(T('cross_beast_park_egg')).filter(x => x.lev === L), x => x.weight).id };
      else { const e = wpick(rows(T('cross_beast_park_pve')).filter(x => x.lev === L), x => x.weight); p.ev = { t: 2, id: e.id, mid: pick(e.mproductid_list) }; }
      p.team = snapTeam(LT); touch(); send(14436, evMsg(p)); send(14432, info());
    },
    14437: (r, send) => { const w = go(), p = P(), e = p.ev, c = e && e.t === 1 && T('cross_beast_park_egg')[e.id]; if (!c || w.eggs <= 0) { p.ev = null; return send(14437, { result: 1 }); } if (!putEgg(p, c.id, now() + c.need_time * 60)) return send(14437, { result: 2 }); w.eggs--; p.ev = null; touch(); send(14437, { result: 0 }); send(14432, info()); },
    14438: (r, send) => {
      go(); const p = P(), e = p.ev, c = e && e.t === 2 && T('cross_beast_park_pve')[e.id], my = c ? team(LT) : []; if (!my.length) return send(14438, Object.assign({ result: 1 }, bad));
      const f = kit.fight(kit.mobs(e.mid, clamp((c.attr_percent[0][1] || 1) * 0.75, 0.4, 1.6)), 'bg_103', { report_type: 1, dun_type: 36 }, my); keep(LT, my, f); p.ev = null; p.team = snapTeam(LT);
      if (f.win) { score(c.score, 1); kit.give(c.reward, send); } kit.reward(f.id, { dun_type: 36, dun_id: 0, items: f.win ? K.items(c.reward) : [], win: f.win, skipGive: 1, spe_list: [{ id: 1, num: f.win ? c.score : 0, desc: 'Điểm' }] });
      send(14438, { result: 0, battle_result: f.br }); send(14446, inhMsg(LT)); send(14432, info());
    },
    14439: (r, send) => {
      const w = go(), p = P(), e = p.ev, o = e && e.t === 3 ? P(e.id) : null, my = o ? team(LT) : [], foe = o && o.team; if (!my.length || !foe || !foe.length) { p.ev = null; return send(14439, Object.assign({ result: 1, egg_id: 0 }, bad)); }
      const f = kit.fight(foe.map(u => Object.assign({}, u, { pvp: 1 })), 'bg_103', { report_type: 1, dun_type: 36, def_icon: { power: prof(e.id).power || 0, type: 1, id: e.id, role_icon: kit.icon(prof(e.id)), name: prof(e.id).name } }, my.map(u => Object.assign(u, { pvp: 1 }))); keep(LT, my, f); let egg = 0;
      if (f.win) { const k = [1, 2, 3, 4].filter(i => o.eggs[i]), i = k.length ? pick(k) : 0; if (i && putEgg(p, o.eggs[i].e, o.eggs[i].t)) { egg = o.eggs[i].e; delete o.eggs[i]; } o.grid = 0; o.ev = null; o.expel = { b: f.id, by: me(), egg: egg ? 1 : 0 }; }
      const n = f.win ? B().pvp_win_score : B().pvp_fail_score; score(n, 1); const m = kit.meProf(), t = prof(e.id);
      log(me(), { battle_id: f.id, battle_time: now(), target_role_id: e.id, target_role_name: t.name, role_icon: kit.icon(t), score_change: n, battle_result: f.win ? 1 : 0, grid: p.grid, atk_type: 1 }); log(e.id, { battle_id: f.id, battle_time: now(), target_role_id: me(), target_role_name: m.name, role_icon: kit.icon(m), score_change: 0, battle_result: f.win ? 0 : 1, grid: p.grid, atk_type: 2 }); P(e.id).note = 1;
      if (hub) { if (f.win) hub.sendTo(e.id, 14445, expelMsg(e.id)); hub.sendTo(e.id, 14454, { result: 0 }); }
      p.ev = null; p.team = snapTeam(LT); touch(); kit.reward(f.id, { dun_type: 36, dun_id: 0, items: [], win: f.win, spe_list: [{ id: 1, num: n, desc: 'Điểm' }] }); send(14439, { result: 0, battle_result: f.br, egg_id: egg }); send(14446, inhMsg(LT)); send(14432, info());
    },
    14440: (r, send) => { go(); const p = P(); if (p.pw < B().skip_power) return send(14440, { result: 1, p_power: p.pw }); p.pw -= B().skip_power; p.ev = null; if (ctx.bump) ctx.bump('beast_park_explore', B().skip_power); touch(); send(14440, { result: 0, p_power: p.pw }); send(14432, info()); },
    14441: (r, send) => { go(); const p = P(), g = +r.grid, c = T('cross_beast_park_map_grid')[p.grid]; if (!open() || !c || !(c.neighbor_grid_list || []).includes(g) || fallen().includes(g) || p.pw < B().move_power) return send(14441, { result: 1, grid: p.grid, p_power: p.pw }); p.pw -= B().move_power; p.grid = g; p.ev = null; if (ctx.bump) ctx.bump('beast_park_explore', B().move_power); touch(); send(14441, { result: 0, grid: g, p_power: p.pw }); send(14432, info()); },
    14442: (r, send) => {
      const w = go(), x = w.beast, p = P(), fail = n => send(14442, Object.assign({ result: n, hurm: 0 }, bad));
      if (!gid()) return fail(1);
      if (x.st === 1) {
        const my = team(LB); if (!my.length) return fail(3);
        const u = K.DH.buildCustomFormation([{ card_id: x.card, pos: 2, boss: true, lev: x.lev }], my, { scaleFactor: 1.05 })[0]; u.attr[1] = x.max; u.hpPct = clamp(x.hp / x.max, 0.0001, 1);
        const f = kit.fight([u], 'bg_103', { report_type: 1, dun_type: 36 }, my), left = Math.max(0, (f.sim.units.find(z => z.camp === 2) || { hp: 0 }).hp), dmg = Math.max(0, x.hp - left); keep(LB, my, f); x.hp = left; x.atk[me()] = (x.atk[me()] || 0) + 1; msg(x, 1, '', dmg); score(B().beast_battle_score, 1); if (ctx.bump) ctx.bump('beast_park_boss', 1);
        if (left <= 0) { x.st = 2; x.end = now() + B().beast_egg_time; x.hold = hold(x.end); msg(x, 2); if (ctx.bump) ctx.bump('beast_park_hold_egg', 1); }
        touch(); kit.reward(f.id, { dun_type: 36, dun_id: 0, items: [], win: left <= 0, spe_list: [{ id: 1, num: dmg, desc: 'Sát thương' }] }); send(14442, { result: 0, battle_result: f.br, hurm: dmg }); send(14446, inhMsg(LB)); send(14450, beast()); return send(14432, info());
      }
      if (x.st === 3) {
        if (x.hold && x.hold.rid === me()) return fail(4); const my = team(LH); if (!my.length) return fail(3);
        const h = x.hold; if (!h || !h.team.some(u => (u.hpPct === undefined ? 1 : u.hpPct) > 0)) { holdAdd(x, now()); x.hold = hold(now()); touch(); return fail(5); }
        const foe = h.team.filter(u => (u.hpPct === undefined ? 1 : u.hpPct) > 0).map(u => Object.assign({}, u, { pvp: 1 })), f = kit.fight(foe, 'bg_103', { report_type: 1, dun_type: 36 }, my.map(u => Object.assign(u, { pvp: 1 }))); keep(LH, my, f); h.n++; let dmg = 0;
        f.foes.forEach(u => { const t = h.team.find(z => z.pos === u.pos); if (t) { t.hpPct = Math.max(0, u.hp / u.hpMax); dmg += Math.max(0, u.hpMax - u.hp); } });
        if (f.win) { const old = h.rid; holdAdd(x, now()); x.hold = hold(now()); msg(x, 3, prof(old).name, dmg); if (ctx.bump) ctx.bump('beast_park_hold_egg', 1); if (hub) hub.sendTo(old, 14453, { result: 0, role_info: baseMsg(me()), guild_name: kit.meProf().guild_name || '' }); } else msg(x, 1, prof(h.rid).name, dmg);
        score(f.win ? B().pvp_win_score : B().pvp_fail_score, 1); touch(); kit.reward(f.id, { dun_type: 36, dun_id: 0, items: [], win: f.win, spe_list: [{ id: 1, num: dmg, desc: 'Sát thương' }] }); send(14442, { result: 0, battle_result: f.br, hurm: dmg }); send(14446, inhMsg(LH)); send(14451, egg()); return send(14432, info());
      }
      return fail(2);
    },
    14443: (r, send) => { go(); const t = +r.rank_type, l = rank(t === 12 ? 's' : 'f'), i = l.findIndex(x => x.id === me()); send(14443, { result: 0, rank_type: t, my_rank: i + 1, explore_score: i >= 0 ? l[i].v : 0, rank_list: l.slice(0, 50).map((x, k) => { const p = prof(x.id); return { rank_base: kit.rankBase(p, k + 1, x.v), srv_id: 1, srv_name: 'S1', power: p.power || 0, guild_name: p.guild_name || '' }; }) }); },
    14444: (r, send) => { go(); const p = P(), i = +r.id, e = p.eggs[i], c = e && T('cross_beast_park_egg')[e.e]; if (!c || e.t > now()) return send(14444, { result: 1, id: i, elf_egg_list: eggs(p) }); delete p.eggs[i]; score(c.score); kit.give(c.reward, send); touch(); send(14444, { result: 0, id: i, elf_egg_list: eggs(p) }); },
    14445: (r, send) => { const p = P(); if (!p.expel) return send(14445, { result: 1, battle_id: 0, role_info: baseMsg(me()), is_egg: 0 }); const m = expelMsg(me()); p.expel = null; touch(); send(14445, m); },
    14446: (r, send) => { go(); send(14446, inhMsg(+r.lineup_type || LT)); },
    14447: (r, send) => { go(); const l = gRank(), m = l.find(x => x.guild_id === gid()); send(14447, { result: 0, guild_rank: m ? m.rank : 0, guild_score: m ? m.score : 0, rank_list: l.slice(0, 50) }); },
    14448: (r, send) => send(14448, { result: 0, log_list: P().logs }),
    14449: (r, send) => { go(); const m = evMsg(P()); delete m.role_info; send(14449, m); },
    14450: (r, send) => { go(); send(14450, beast()); },
    14451: (r, send) => { go(); send(14451, egg()); },
    14452: (r, send) => { const x = go().beast, q = x.res; if (!q) return send(14452, { result: 1, guid_id: 0, guild_name: '', guild_icon: 0, hold_second: 0, my_guid_id: gid(), my_guild_name: '', my_guild_hold_second: 0, my_guild_rank: 0 }); const g = guildOf(q.gid) || {}; send(14452, { result: 0, guid_id: q.gid, guild_name: g.name || '', guild_icon: g.icon || 1, hold_second: q.sec[q.gid] || 0, my_guid_id: gid(), my_guild_name: kit.meProf().guild_name || '', my_guild_hold_second: q.sec[gid()] || 0, my_guild_rank: q.gs.indexOf(gid()) + 1 }); },
    14453: (r, send) => send(14453, { result: 1, role_info: baseMsg(me()), guild_name: '' }),
    14454: (r, send) => send(14454, { result: P().note ? 0 : 1 }),
    14455: (r, send) => { P().note = 0; touch(); send(14455, { result: 0 }); },
  };
  const expelMsg = id => { const e = P(id).expel || {}; return { result: 0, battle_id: e.b || 0, role_info: baseMsg(e.by || me()), is_egg: e.egg || 0 }; };
  const hold = t => ({ rid: me(), gid: gid(), at: t, start: t, n: 0, team: (team(LH).length ? team(LH) : kit.squads(LH)[0].units).map(u => { const o = Object.assign({}, u); const v = 1 + (ctx.privilege ? ctx.privilege(4) : 0) / 100; if (v > 1) { o.attr = Object.assign({}, o.attr); [1, 2, 3, 35, 36].forEach(k => { o.attr[k] = Math.round((o.attr[k] || 0) * v); }); } return o; }) });
  const beast = () => { const x = W().beast; return { result: x.st === 1 ? 0 : 1, hp: x.hp || 0, max_hp: x.max || 1, msg_list: x.msgs || [], monster_lev: x.lev || lev() }; };
  const egg = () => { const x = W().beast, h = x.hold, s = now(), sec = Object.assign({}, x.sec); if (h && x.st === 3) sec[h.rid] = (sec[h.rid] || 0) + Math.max(0, s - h.at); const sum = f => (h ? Math.round(h.team.reduce((a, u) => a + (u.attr[1] || 0) * f(u), 0)) : 0);
    return { result: 0, hp: sum(u => (u.hpPct === undefined ? 1 : u.hpPct)), max_hp: sum(() => 1) || 1, msg_list: x.msgs || [], hold_role: h ? simple(h.rid) : {}, hold_guild_id: h ? h.gid : 0, hold_guild_name: h ? (guildOf(h.gid) || {}).name || '' : '', hold_start_time: h ? h.start : 0, atk_num: h ? h.n : 0, rank_list: Object.keys(sec).sort((a, b) => sec[b] - sec[a]).slice(0, 20).map((id, i) => ({ rank: i + 1, role_id: +id, role_name: prof(+id).name, hold_second: Math.round(sec[id]), simple_role: simple(+id) })) }; };
  return { handlers: H, dump: () => st, load: d => Object.assign(st, d || {}), pushInit: send => send(14431, basic()) };
}
module.exports = { make };
