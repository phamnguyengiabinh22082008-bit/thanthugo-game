// Thần Thú GO – Đội Liên Hợp (4780–4818): lập đội tối đa 4 người chơi thật, nhiệm vụ ngày, ủy thác, phó bản chung theo tuần, kỹ năng đội, cửa hàng.
const K = require('./kit24');
const { T, rows, now, dayNo, weekNo, weekStart, clamp, wpick } = K;
function make(ctx, kit) {
  const { BAG, role } = kit, { hub, G } = ctx;
  const st = { day: 0, cnt: {}, drawn: [], lev: [], week: 0, times: 2, dun: [], conf: [], skill: {}, buy: {}, best: {}, left: 0, welcomed: 0 };
  const W = () => K.shared(hub, st, 'jteam', () => ({ next: 501, teams: {} }));
  const me = kit.myId, touch = () => { if (hub) hub.touchWorld(); };
  const team = () => Object.values(W().teams).find(t => t.mem[me()]) || null;
  const prof = id => (id === me() ? kit.meProf() : hub && hub.getProfile(id)) || { role_id: id, name: 'HLV_' + id, lev: 1, power: 0 };
  const memMsg = m => { const p = prof(m.rid); return { role_id: m.rid, role_name: p.name || '', lev: p.lev || 1, role_icon: kit.icon(p), join_time: m.join, job: m.job }; };
  const mems = t => Object.values(t.mem).sort((a, b) => a.join - b.join);
  const info = t => ({ team_id: t.id, name: t.name, lev: t.lev, exp: t.exp, sign: t.sign || '', icon: t.icon || 1, team_power: mems(t).reduce((s, m) => s + (prof(m.rid).power || 0), 0), mem_list: mems(t).map(memMsg) });
  const none = { team_id: 0, name: '', lev: 0, exp: 0, sign: '', icon: 1, team_power: 0, mem_list: [] };
  const log = (t, type, ...p) => { t.logs.unshift({ log_time: now(), log_type: type, param_list: p.map(String) }); t.logs.length = Math.min(t.logs.length, 20); };
  const each = (t, op, x) => { if (hub) mems(t).forEach(m => { if (m.rid !== me()) hub.sendTo(m.rid, op, x); }); };
  function levUp(t, n) { t.exp += n; for (let c; (c = T('joint_team_lev')[t.lev + 1]) && t.exp >= c.exp;) { t.lev++; log(t, 5, t.name, t.lev); } touch(); }
  function rollTeam(t) { // sang tuần mới: chốt tiến độ, sang ngày mới: ủy thác hôm trước xong
    const w = weekNo(), d = dayNo();
    if (t.week !== w) { t.prev = { w: t.week, max: Math.max(0, ...Object.values(t.diff).map(Number)) }; t.week = w; const done = Object.keys(t.diff).filter(k => +t.diff[k] % 1000 >= 20).map(Number); t.open = Math.max(t.open || 1, ...done.map(x => x + 1)); t.diff = {}; log(t, 7, t.sel); touch(); }
    t.dlg.forEach(x => { if (!x.status && x.day < d) { x.status = 1; x.ok = condOk(x) ? 1 : 0; touch(); } });
    t.dlg = t.dlg.filter(x => x.day >= d - 3);
  }
  function roll(send) {
    const d = dayNo(), w = weekNo(), t = team();
    if (t) rollTeam(t);
    if (st.day !== d) { st.day = d; st.cnt = { login: 1 }; st.drawn = []; st.conf = []; }
    if (st.week !== w) {
      if (t && t.prev && st.week && t.prev.max) { const c = rows(T('joint_team_sum_reward')).filter(x => x.dun_id <= t.prev.max).sort((a, b) => b.dun_id - a.dun_id)[0]; if (c) kit.mail('Đội Liên Hợp – thưởng tuần', 'Tuần trước đội của bạn vượt tới ải ' + Math.floor(t.prev.max / 1000) + '-' + (t.prev.max % 1000) + '.', c.close_reward); }
      st.week = w; st.times = 2; st.dun = []; st.buy = {};
    }
    return t;
  }
  const conf = id => { const c = T('joint_team_assignment')[id]; if (!c) return null; const a = i => Array.isArray(c) ? c[i] : undefined;
    return Array.isArray(c) ? { min_level: a(0), star: a(1), name: a(2), weight: a(3), max_level: a(4), hero_star: a(5), basic_reward: a(6), race: a(7), add_condition: a(8), add_reward: a(9), id: a(10) } : c; };
  const raceOf = h => (T('hero_basic')[h] || {}).race || 0;
  const condOk = x => { const c = conf(x.conf), r = Object.values(x.roles).map(v => v.race); return !!c && (c.add_condition || []).every(([k, n]) => r.filter(z => z === k).length >= n); };
  const dlgMsg = x => ({ id: x.id, conf_id: x.conf, status: x.status ? (x.got[me()] || !x.roles[me()] ? 2 : 1) : 0, extra_status: (x.status ? x.ok : condOk(x)) ? 1 : 0, multiple: 0, role_list: Object.keys(x.roles).map(id => ({ role_id: +id, hero_uid: x.roles[id].uid, card_id: x.roles[id].card })) });
  const dlgInfo = t => ({ result: 0, conf_list: st.conf, delegation: t ? t.dlg.map(dlgMsg) : [] });
  const taskCfg = () => rows(T('joint_team_task'));
  const taskList = () => taskCfg().map(c => { const v = Math.min(c.param, st.cnt[c.event] || 0); return { task_id: c.id, cur_val: v, status: st.drawn.includes(c.id) ? 2 : v >= c.param ? 1 : 0 }; });
  function bump(ev, n) { if (!team()) return; roll(); st.cnt[ev] = (st.cnt[ev] || 0) + (n || 1); }
  const basic = t => ({ team_id: t ? t.id : 0, lev: t ? t.lev : 0, name: t ? t.name : '', job: t ? t.mem[me()].job : 0, lev_reward: st.lev });
  const slots = t => { let n = 1; rows(T('joint_team_lev')).forEach(c => { if (c.level <= t.lev && c.unlock_pos > n) n = c.unlock_pos; }); return n; };
  // pet chuẩn bị: chụp chỉ số lúc đặt để đồng đội dùng được khi mình không online
  function snap(uid) { const h = ctx.heroOf(uid); if (!h) return null; const a = {}; (h.attr || []).forEach(x => { a[x.key] = x.value; }); return { uid, unit: { card: h.card_id, hero_id: h.hero_id, lev: h.lev || 1, attr: a, e24: ctx.battleTag(h) }, info: ctx.heroFull(h) }; }
  const heroMsg = t => ({ result: 0, mem_hero_list: mems(t).map(m => ({ joint_team_mem: memMsg(m), hero_list: Object.keys(m.pre || {}).map(p => ({ pos: +p, hero_info: m.pre[p].info })) })) });
  const unlocked = (t, d) => { const c = T('joint_team_lev')[t.lev] || {}; return d <= (c.battle_unlock || t.lev) && d <= Math.max(t.open || 1, ...Object.keys(t.diff).filter(k => +t.diff[k] % 1000 >= 20).map(k => +k + 1)); };
  const dunInfo = t => ({ result: 0, battle_num: st.times, difficulty_list: Array.from({ length: 10 }, (_, i) => i + 1).map(d => ({ difficulty: d, dun_id: t.diff[d] || 0, status: unlocked(t, d) ? 1 : 0, selected: t.sel === d ? 1 : 0, reward_list: st.dun.filter(x => Math.floor(x / 1000) === d) })) });
  const campMsg = t => mems(t).filter(m => (t.camp[m.rid] || []).length).map(m => ({ role_id: m.rid, hero_list: t.camp[m.rid] }));
  // chỉ số từ kỹ năng đội
  let skAttr = null;
  const skills = () => { if (!skAttr) { skAttr = []; Object.keys(st.skill).forEach(id => { const c = skCfg(id, st.skill[id]); if (c) skAttr.push(...c.attr); }); } return skAttr; };
  const skCfg = (id, l) => { const c = (T('joint_team_skill')[id] || {})[l]; return !c ? null : Array.isArray(c) ? { attr: c[0], level: c[1], team_level: c[2], cost: c[4] } : c; };
  G.registerSource('jteam', h => { const l = skills(); if (!l.length) return null; const o = ctx.E24.addAttrs({}, h, l); return Object.keys(o).length ? o : null; });
  const recalc = send => { skAttr = null; ctx.live().forEach(h => { if (h.ref) G.recalc(h); }); if (send) send(4001, { hero_list: ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean) }); };
  function leave(t, id) { const m = t.mem[id]; delete t.mem[id]; delete t.camp[id]; const p = prof(id), l = mems(t); if (!l.length) delete W().teams[t.id]; else if (m && m.job === 1) { l[0].job = 1; log(t, 4, p.name, prof(l[0].rid).name); } else log(t, 2, p.name); touch(); }
  function join(t, id, job) { t.mem[id] = { rid: id, job, join: now(), pre: {} }; t.apply = t.apply.filter(x => x !== id); Object.values(W().teams).forEach(o => { o.apply = o.apply.filter(x => x !== id); }); log(t, 1, prof(id).name); touch(); }
  const refresh = (t, send) => { send(4780, basic(t)); if (t) send(4781, teamInfo(t)); };
  const teamInfo = t => ({ result: t ? 0 : 1, lev_reward: st.lev, settle_time: weekStart(weekNo() + 1), joint_team_info: t ? info(t) : none });
  const clean = (s, n) => String(s || '').replace(/[<>]/g, '').trim().slice(0, n);
  const need = (op, f, bad) => (r, send) => { const t = roll(send); if (!t) return send(op, Object.assign({ result: 1 }, bad || {})); return f(t, r, send); };
  const lead = t => t.mem[me()].job === 1;
  const H = {
    4780: (r, send) => send(4780, basic(roll(send))),
    4781: (r, send) => send(4781, teamInfo(roll(send))),
    4782: (r, send) => { const q = clean(r.name, 20).toLowerCase(); send(4782, { result: 0, team_list: Object.values(W().teams).filter(t => t.name.toLowerCase().includes(q)).slice(0, 20).map(info) }); },
    4783: (r, send) => send(4783, { result: 0, team_list: Object.values(W().teams).filter(t => mems(t).length < 4).sort(() => Math.random() - 0.5).slice(0, 10).map(info) }),
    4784: (r, send) => {
      const nm = clean(r.name, 20), w = W(); if (team() || nm.length < 3) return send(4784, { result: 1 });
      if (Object.values(w.teams).some(t => t.name === nm)) return send(4784, { result: 2 });
      if (!kit.pay(T('joint_team_basic').create_cost, send)) return send(4784, { result: 3 });
      const t = w.teams[w.next] = { id: w.next, name: nm, icon: +r.icon || 1, sign: '', lev: 1, exp: 0, mem: {}, apply: [], logs: [], dlg: [], nd: 1, diff: {}, sel: 1, open: 1, week: weekNo(), camp: {}, dlogs: [] }; w.next++;
      join(t, me(), 1); if (!st.welcomed) { st.welcomed = 1; kit.give(T('joint_team_basic').welcome_reward, send); }
      send(4784, { result: 0 }); refresh(t, send);
    },
    4785: (r, send) => { const t = W().teams[+r.team_id]; if (!t || team() || mems(t).length >= 4) return send(4785, { result: 1, team_id: +r.team_id }); if (!t.apply.includes(me())) t.apply.push(me()); touch(); const l = mems(t).find(m => m.job === 1); if (hub && l) hub.sendTo(l.rid, 4788, { result: 0, apply_list: t.apply.map(applyMsg) }); send(4785, { result: 0, team_id: t.id }); },
    4786: need(4786, (t, r, send) => {
      const id = +r.role_id, ok = +r.agree; if (!lead(t) || !t.apply.includes(id)) return send(4786, { result: 1, role_id: id, agree: ok });
      t.apply = t.apply.filter(x => x !== id); let res = 0;
      if (ok) { if (mems(t).length >= 4 || Object.values(W().teams).some(o => o.mem[id])) res = 2; else { join(t, id, 2); if (hub) hub.sendTo(id, 4780, { team_id: t.id, lev: t.lev, name: t.name, job: 2, lev_reward: [] }); } }
      touch(); send(4786, { result: res, role_id: id, agree: ok }); H[4788]({}, send); refresh(t, send);
    }, { role_id: 0, agree: 0 }),
    4787: need(4787, (t, r, send) => { if (!lead(t)) return send(4787, { result: 1, sign: t.sign || '' }); t.sign = clean(r.sign, 200); touch(); send(4787, { result: 0, sign: t.sign }); refresh(t, send); }, { sign: '' }),
    4788: (r, send) => { const t = team(); send(4788, { result: 0, apply_list: t && lead(t) ? t.apply.map(applyMsg) : [] }); },
    4789: need(4789, (t, r, send) => { leave(t, me()); each(t, 4781, teamInfo(t)); send(4789, { result: 0, apply_list: [] }); refresh(null, send); }, { apply_list: [] }),
    4790: need(4790, (t, r, send) => { const id = +r.role_id; if (!lead(t) || id === me() || !t.mem[id]) return send(4790, { result: 1, role_id: id }); leave(t, id); if (hub) hub.sendTo(id, 4780, { team_id: 0, lev: 0, name: '', job: 0, lev_reward: [] }); send(4790, { result: 0, role_id: id }); refresh(t, send); }, { role_id: 0 }),
    4791: (r, send) => { roll(send); send(4791, { result: 0, task_list: taskList() }); },
    4792: need(4792, (t, r, send) => {
      const c = T('joint_team_task')[+r.task_id], x = taskList().find(z => z.task_id === +r.task_id); if (!c || !x || x.status !== 1) return send(4792, { result: 1, task_id: +r.task_id });
      st.drawn.push(c.id); st.times += c.time || 0; kit.give(c.reward, send); levUp(t, c.exp || 0); send(4792, { result: 0, task_id: c.id }); H[4791]({}, send); send(4794, dunInfo(t)); refresh(t, send);
    }, { task_id: 0 }),
    4793: need(4793, (t, r, send) => { const l = +r.lev, c = T('joint_team_lev')[l]; if (!c || l > t.lev || st.lev.includes(l)) return send(4793, { result: 1, lev: l }); st.lev.push(l); kit.give(c.reward, send); send(4793, { result: 0, lev: l }); refresh(t, send); }, { lev: 0 }),
    4794: need(4794, (t, r, send) => send(4794, dunInfo(t)), { battle_num: 0, difficulty_list: [] }),
    4795: need(4795, (t, r, send) => { const id = +r.dun_id, d = Math.floor(id / 1000), c = T('joint_team_dun_reward')[id] || T('joint_team_dun')[id]; if (!c || st.dun.includes(id) || !(t.diff[d] >= id)) return send(4795, { result: 1, dun_id: id }); st.dun.push(id); kit.give(c.dun_reward, send); send(4795, { result: 0, dun_id: id }); send(4794, dunInfo(t)); }, { dun_id: 0 }),
    4796: need(4796, (t, r, send) => send(4796, dlgInfo(t)), { conf_list: [], delegation: [] }),
    4797: need(4797, (t, r, send) => {
      const x = t.dlg.find(z => z.id === +r.id), h = ctx.heroOf(+r.hero_uid), c = x && conf(x.conf); if (!x || x.status) return send(4797, { result: 1, id: +r.id });
      if (!+r.hero_uid) { delete x.roles[me()]; touch(); send(4797, { result: 0, id: x.id }); return send(4796, dlgInfo(t)); }
      if (!h || !(c.race || []).includes(raceOf(h.hero_id)) || t.dlg.some(z => z !== x && !z.status && z.roles[me()] && z.roles[me()].uid === h.uid)) return send(4797, { result: 2, id: x.id });
      x.roles[me()] = { uid: h.uid, card: h.card_id, race: raceOf(h.hero_id) }; touch(); send(4797, { result: 0, id: x.id }); send(4796, dlgInfo(t));
    }, { id: 0 }),
    4798: need(4798, (t, r, send) => { const x = t.dlg.find(z => z.id === +r.id), c = x && conf(x.conf); if (!x || !x.status || x.got[me()] || !x.roles[me()]) return send(4798, { result: 1, id: +r.id }); x.got[me()] = 1; touch(); kit.give((c.basic_reward || []).concat(x.ok ? c.add_reward || [] : []), send); send(4798, { result: 0, id: x.id }); send(4796, dlgInfo(t)); }, { id: 0 }),
    4799: need(4799, (t, r, send) => {
      const b = T('joint_team_basic'); if (!kit.pay(b.delegation_cost, send)) return send(4799, { result: 1, conf_list: st.conf });
      const l = Object.keys(T('joint_team_assignment')).filter(k => k !== '_adapter_').map(k => conf(k)).filter(c => c && c.min_level <= t.lev && c.max_level >= t.lev); st.conf = [];
      while (st.conf.length < b.delegation_num && l.length) { const c = wpick(l, x => x.weight); l.splice(l.indexOf(c), 1); st.conf.push(c.id); }
      send(4799, { result: 0, conf_list: st.conf }); send(4796, dlgInfo(t));
    }, { conf_list: [] }),
    4800: need(4800, (t, r, send) => { const id = +r.conf_id; if (!st.conf.includes(id) || t.dlg.filter(x => !x.status).length >= 24) return send(4800, { result: 1, conf_id: id }); st.conf = st.conf.filter(x => x !== id); t.dlg.push({ id: t.nd = (t.nd % 30000) + 1, conf: id, day: dayNo(), status: 0, ok: 0, roles: {}, got: {} }); bump('joint_team_delegation_accept'); touch(); send(4800, { result: 0, conf_id: id }); send(4796, dlgInfo(t)); }, { conf_id: 0 }),
    4801: need(4801, (t, r, send) => send(4801, { result: 0, mem_list: heroMsg(t).mem_hero_list }), { mem_list: [] }),
    4802: need(4802, (t, r, send) => send(4802, { result: 0, log_list: t.logs }), { log_list: [] }),
    4803: need(4803, (t, r, send) => { const n = clean(r.name, 20); if (!lead(t) || n.length < 3 || Object.values(W().teams).some(o => o !== t && o.name === n)) return send(4803, { result: 1, name: t.name }); t.name = n; log(t, 3, kit.meProf().name, n); touch(); send(4803, { result: 0, name: n }); refresh(t, send); }, { name: '' }),
    4804: need(4804, (t, r, send) => { if (!lead(t)) return send(4804, { result: 1, icon_idx: t.icon }); t.icon = +r.icon_idx || 1; touch(); send(4804, { result: 0, icon_idx: t.icon }); refresh(t, send); }, { icon_idx: 1 }),
    4805: need(4805, (t, r, send) => { const m = t.mem[me()], n = slots(t); m.pre = {}; (r.uid_list || []).slice(0, n).forEach((x, i) => { const s = +x.uid && snap(+x.uid); if (s) m.pre[+x.pos || i + 1] = s; }); const u = Object.values(m.pre).map(x => x.uid); t.camp[me()] = (t.camp[me()] || []).filter(x => u.includes(x.uid)); touch(); send(4805, { result: 0 }); send(4809, heroMsg(t)); }),
    4806: need(4806, (t, r, send) => { const used = {}; t.camp = {}; (r.camp_list || []).forEach(c => { const m = t.mem[+c.role_id]; if (!m) return; const own = Object.values(m.pre || {}).map(x => x.uid); t.camp[m.rid] = (c.hero_list || []).filter(x => own.includes(+x.uid) && +x.pos > 0 && +x.pos < 7 && !used[x.pos] && (used[x.pos] = 1)).map(x => ({ pos: +x.pos, uid: +x.uid })); }); touch(); send(4806, { result: 0 }); send(4807, { result: 0, camp_list: campMsg(t), mem_hero_list: heroMsg(t).mem_hero_list }); }),
    4807: need(4807, (t, r, send) => { fresh(t); send(4807, { result: 0, camp_list: campMsg(t), mem_hero_list: heroMsg(t).mem_hero_list }); }, { camp_list: [], mem_hero_list: [] }),
    4808: need(4808, (t, r, send) => {
      const id = +r.dun_id, d = Math.floor(id / 1000), c = T('joint_team_dun')[id], bad = n => send(4808, { result: n, battle_result: { result: 0, battles: [], stat: [] } });
      const next = (t.diff[d] || d * 1000) + 1, last = id % 1000 === 20 && t.diff[d] === id;
      if (!c || !unlocked(t, d) || t.sel !== d || (id !== next && !last)) return bad(1);
      if (st.times < 1) return bad(2);
      fresh(t); const units = []; mems(t).forEach(m => (t.camp[m.rid] || []).forEach(p => { const s = Object.values(m.pre || {}).find(x => x.uid === p.uid); if (s) units.push(Object.assign({}, s.unit, { attr: Object.assign({}, s.unit.attr), pos: p.pos })); }));
      if (!units.length) return bad(3);
      st.times--; const foes = K.DH.buildFormationFromBag(c.mproductid, units, { scaleFactor: clamp((0.5 + d * 0.06 + (id % 1000) * 0.012) * (0.4 + units.length * 0.1), 0.2, 1.6), hpMul: 1.2 });
      const f = kit.fight(foes, 'bg_103', { report_type: 1, dun_type: 133 }, units), score = Math.round((f.win ? 5000 : 0) + 5000 * f.dmg / Math.max(1, f.foes.reduce((s, u) => s + u.hpMax, 0)) + Math.max(0, 15 - f.rounds) * (f.win ? 100 : 0));
      if (f.win && !last) { t.diff[d] = id; levUp(t, 200); }
      if (c.score) st.best[id] = Math.max(st.best[id] || 0, score);
      const p = kit.meProf(), lead1 = f.foes[0] || {}; t.dlogs.unshift({ battle_id: f.id, dun_id: id, role_name: p.name, role_icon: kit.icon(p), def_role_icon: { face_id: lead1.hero_id || 1, frame_id: 0 }, score: c.score ? score : 0, battle_result: f.win ? 1 : 0, time: now() }); t.dlogs.length = Math.min(t.dlogs.length, 20);
      bump('joint_team_battle'); kit.reward(f.id, { dun_type: 133, dun_id: id, items: [], win: f.win, spe_list: c.score ? [{ id: 1, num: score, desc: 'Điểm' }] : [] });
      touch(); send(4808, { result: 0, battle_result: f.br }); send(4794, dunInfo(t)); H[4791]({}, send);
    }, { battle_result: { result: 0, battles: [], stat: [] } }),
    4809: need(4809, (t, r, send) => { fresh(t); send(4809, heroMsg(t)); }, { mem_hero_list: [] }),
    4810: need(4810, (t, r, send) => send(4810, { result: 0, log_list: t.dlogs }), { log_list: [] }),
    4811: need(4811, (t, r, send) => { const d = +r.difficulty; if (!lead(t) || !unlocked(t, d)) return send(4811, { result: 1, difficulty: t.sel }); t.sel = d; log(t, 6, kit.meProf().name, d); touch(); send(4811, { result: 0, difficulty: d }); send(4794, dunInfo(t)); }, { difficulty: 1 }),
    4812: (r, send) => send(4812, { list: Object.keys(st.best).map(k => ({ dun_id: +k, score: st.best[k] })) }),
    4813: (r, send) => send(4813, { skill_list: Object.keys(st.skill).map(k => ({ id: +k, lev: st.skill[k] })) }),
    4814: need(4814, (t, r, send) => { const id = +r.id, n = skCfg(id, (st.skill[id] || 0) + 1); if (!n || n.team_level > t.lev || !kit.pay(n.cost, send)) return send(4814, { result: 1, id, lev: st.skill[id] || 0 }); st.skill[id] = (st.skill[id] || 0) + 1; recalc(send); send(4814, { result: 0, id, lev: st.skill[id] }); H[4813]({}, send); }, { id: 0, lev: 0 }),
    4815: (r, send) => { roll(send); send(4815, { buy_list: Object.keys(st.buy).map(k => ({ id: +k, buy_num: st.buy[k] })) }); },
    4816: need(4816, (t, r, send) => { const id = +r.id, n = Math.max(1, +r.num || 1), c = T('joint_team_shop_item')[id], p = c && T('joint_team_shop_page')[c.page_id]; if (!c || (p && p.level > t.lev) || (st.buy[id] || 0) + n > c.max_time || !kit.pay(c.cost.map(([i, x]) => [i, x * n]), send)) return send(4816, { result: 1, id }); st.buy[id] = (st.buy[id] || 0) + n; kit.give(c.item.map(([i, x]) => [i, x * n]), send); send(4816, { result: 0, id }); H[4815]({}, send); }, { id: 0 }),
    4817: (r, send) => { const id = +r.item_id, n = Math.max(1, +r.num || 1), c = T('joint_team_recycle')[id]; if (!c || !kit.pay([[id, n]], send)) return send(4817, { result: 1, item_id: id }); kit.give(c.recovery.map(([i, x]) => [i, x * n]), send); send(4817, { result: 0, item_id: id }); },
    4818: (r, send) => send(4818, { result: 0 }),
  };
  function fresh(t) { const m = t.mem[me()]; Object.keys(m.pre || {}).forEach(p => { const s = snap(m.pre[p].uid); if (s) m.pre[p] = s; else delete m.pre[p]; }); }
  const applyMsg = id => { const p = prof(id); return { role_id: id, role_name: p.name || '', role_icon: kit.icon(p), lev: p.lev || 1 }; };
  // kênh chat 11: chỉ thành viên đội nhìn thấy
  const chat = msg => { const t = team(); if (!t) return false; bump('{chat_channel,11}'); each(t, 4202, { chan: 11, content_list: [msg] }); return true; };
  return { handlers: H, bump, chat, dump: () => st, load: d => { Object.assign(st, d || {}); skAttr = null; }, pushInit: send => { const t = roll(send); send(4780, basic(t)); if (t) { send(4781, teamInfo(t)); H[4791]({}, send); H[4788]({}, send); H[4796]({}, send); H[4794]({}, send); H[4813]({}, send); } } };
}
module.exports = { make };
