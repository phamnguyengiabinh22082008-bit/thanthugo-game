// Thần Thú GO – Đại Hội HLV (14301–14317): thứ Ba, Năm, Bảy đấu vòng điểm rồi loại trực tiếp; 16 người điểm cao nhất vào chung kết Chủ nhật. Người xem đặt Xu Dự Đoán.
// Chỉ người chơi thật tham dự (chơi một mình thì thêm máy của Đấu Trường). Trận đánh bằng đội hình thật, tính dần từng chút để máy chủ yếu không bị khựng.
const K = require('./kit24');
const { T, rows, now, dayNo, weekNo, weekStart, clamp } = K;
const LT = 1303, DAY_COIN = 1000, MAX = 64, BASE = 7e12;
function make(ctx, kit) {
  const { hub, B } = ctx, me = kit.myId, st = { week: -1, coin: 0, day: 0, adv: {}, got: {}, bets: {} };
  const box = hub || {}, MEM = box.ctMem || (box.ctMem = {}), UN = box.ctUnits || (box.ctUnits = {}); // đội hình đã chốt của vòng đang đấu, không ghi xuống đĩa cho nhẹ
  const W = () => K.shared(hub, st, 'ct', () => ({ week: weekNo(), rd: {}, pts: {}, top: [] }));
  const touch = () => { if (hub) hub.touchWorld(); };
  const cfg = (r, s) => (T('cross_trainer_match')[r] || {})[s];
  const at = (d, t) => { const m = String(t).match(/(\d+)\D+(\d+)/); return weekStart(weekNo()) + (d - 1) * 86400 + m[1] * 3600 + m[2] * 60; };
  const steps = () => [3, 4, 5, 6].reduce((l, r) => l.concat(rows(T('cross_trainer_match')[r]).sort((a, b) => a.round_step - b.round_step).map(c => ({ r, s: c.round_step, c, start: at(c.week_day, c.start_time), battle: at(c.week_day, c.battle_time), end: at(c.week_day, c.end_time) }))), []);
  // ===== Người dự thi =====
  const bots = () => (!hub && ctx.PVP ? ctx.PVP.bots() : []);
  const prof = id => { if (!id) return null; if (id === me()) return kit.meProf(); const p = hub && hub.getProfile(id); if (p) return p; const b = bots().find(x => x.role_id === id); return b ? Object.assign({}, b, { power: ctx.PVP.botSimpleRole(b).power }) : { role_id: id, name: 'HLV_' + id, lev: 1, power: 0 }; };
  const mine = () => { const g = kit.squads(LT)[0]; return g ? g.units.slice(0, 6) : []; };
  const unitsOf = id => { if (id === me()) return mine(); const p = hub && hub.getProfile(id); if (p) return UN[id] || (p.teamSnapshot || {}).battleUnits || []; const o = !hub && ctx.PVP.resolveOpponent(id); return o ? o.team.battleUnits : []; };
  const team = (key, id) => { const m = MEM[key] || (MEM[key] = {}); return (m[id] || (m[id] = JSON.parse(JSON.stringify(unitsOf(id))))).map(u => Object.assign({}, u, { pvp: 1 })); };
  const join = () => { const l = (hub ? hub.allProfiles().filter(p => (p.lastSeen || 0) > now() - 10 * 86400 && ((p.teamSnapshot || {}).battleUnits || []).length).map(p => p.role_id) : [me()].concat(bots().map(b => b.role_id))); return l.map(id => [id, (prof(id) || {}).power || 0]).sort((a, b) => b[1] - a[1]).slice(0, MAX).map(x => x[0]); };
  // thứ tự hạt giống: người mạnh gặp nhau càng muộn càng tốt
  const seedPos = n => { let l = [1]; while (l.length < n) { const m = l.length * 2 + 1; l = l.reduce((a, x) => a.concat([x, m - x]), []); } return l; };
  const slots = (ids, n) => seedPos(n).map(k => ids[k - 1] || 0);
  const pairs = sl => { const g = []; for (let i = 0; i < sl.length; i += 2) g.push([sl[i], sl[i + 1]]); return g; };
  const fights = g => g.map((x, i) => [x, i]).filter(x => x[0][0] && x[0][1]).map(([x, i]) => ({ a: x[0], b: x[1], g: i + 1, n: 1, sd: 1 + Math.floor(Math.random() * 2e9), w: 0 }));
  // ===== Mở một chặng =====
  function open(r, s) {
    const w = W(), R = w.rd[r] || (w.rd[r] = {}), z = { g: [], f: [], i: 0, done: 0, adv: [], sc: {} };
    if (r < 6 && s === 1) { // vòng điểm: bảng 4 người, đấu vòng tròn
      const l = join(), n = Math.max(1, Math.ceil(l.length / 4)); R.sc = {};
      for (let i = 0; i < n; i++) z.g.push([]);
      l.forEach((id, i) => { const k = Math.floor(i / n), j = i % n; z.g[k % 2 ? n - 1 - j : j].push(id); z.sc[id] = 0; });
      z.g.forEach((g, i) => { let n1 = 0; for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) z.f.push({ a: g[a], b: g[b], g: i + 1, n: ++n1, sd: 1 + Math.floor(Math.random() * 2e9), w: 0 }); });
      return z;
    }
    if (r === 6 && s === 1) { const p = w.pts, l = Object.keys(p).map(Number).sort((a, b) => p[b] - p[a] || ((prof(b) || {}).power || 0) - ((prof(a) || {}).power || 0)).slice(0, 16); R.sc = {}; l.forEach(id => { R.sc[id] = p[id]; }); z.g = pairs(slots(l, 16)); } else {
      const p = R[s - 1] || {}; let sl = p.sl || [];
      if (r === 6 && s === 4) sl = (R[3].g || []).map(g => g.find(id => id && !R[3].sl.includes(id)) || 0);        // tranh hạng ba: hai người thua bán kết
      if (r === 6 && s === 5) sl = R[3].sl || [];
      z.g = pairs(s === 2 && r < 6 ? slots(p.adv || [], 32) : sl);
    }
    z.f = fights(z.g); return z;
  }
  const seeded = (sd, f) => { let x = sd >>> 0; B.setRng(() => { x = (x + 0x6D2B79F5) >>> 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }); try { return f(); } finally { B.setRng(null); } };
  const sim = (r, f) => seeded(f.sd, () => B.simulate(team(r, f.a), team(r, f.b)));
  function play(r, f) { const a = team(r, f.a).length, b = team(r, f.b).length; f.w = !b ? 1 : !a ? 2 : sim(r, f).win ? 1 : 2; }
  function close(r, s, z) { // chốt kết quả, ai đi tiếp
    const w = W(), R = w.rd[r], c = cfg(r, s), add = (o, id, v) => { if (id) o[id] = (o[id] || 0) + v; }, pw = id => (prof(id) || {}).power || 0;
    if (c.match_type === 0) {
      z.f.forEach(f => { add(z.sc, f.a, f.w === 1 ? c.win_score : c.fail_score); add(z.sc, f.b, f.w === 2 ? c.win_score : c.fail_score); });
      const o = g => g.slice().sort((a, b) => z.sc[b] - z.sc[a] || pw(b) - pw(a)), gs = z.g.map(o), all = [];
      for (let k = 0; k < 4; k++) all.push(...o(gs.map(g => g[k]).filter(Boolean))); // nhất bảng trước, rồi nhì bảng...
      let n = 1; while (n * 2 <= Math.min(32, all.length)) n *= 2; z.adv = all.slice(0, n); Object.assign(R.sc, z.sc);
    } else {
      z.sl = z.g.map((g, i) => { const f = z.f.find(x => x.g === i + 1), win = f ? (f.w === 1 ? f.a : f.b) : g[0] || g[1] || 0, los = f ? (f.w === 1 ? f.b : f.a) : 0; [[win, c.win_score], [los, c.fail_score]].forEach(([id, v]) => { add(R.sc, id, v); if (r < 6) add(w.pts, id, v); }); return win; });
      z.adv = z.sl.filter(Boolean);
      if (r === 6 && s === 5) { const g = z.g[0] || [], t3 = (R[4] || {}).sl || []; w.top = [z.sl[0], g.find(x => x !== z.sl[0]), t3[0]].filter(Boolean); }
    }
    z.done = 1; touch();
  }
  function advance(ms) {
    const w = W(), t0 = process.hrtime.bigint(); if (w.week !== weekNo()) { w.last = w.top && w.top.length ? w.top : w.last; w.week = weekNo(); w.rd = {}; w.pts = {}; w.top = []; Object.keys(MEM).forEach(k => delete MEM[k]); touch(); }
    for (const x of steps()) {
      if (now() < x.start) break;
      const R = w.rd[x.r] || (w.rd[x.r] = {}); let z = R[x.s];
      if (!z) { if (x.r > 3 && now() > x.end + 86400 && !Object.keys(R).length) continue; z = R[x.s] = open(x.r, x.s); touch(); }
      if (now() < x.battle) break;
      while (!z.done) { if (z.i < z.f.length) { play(x.r, z.f[z.i++]); if (Number(process.hrtime.bigint() - t0) / 1e6 > (ms || 120)) { touch(); return; } } else close(x.r, x.s, z); }
    }
  }
  const cur = () => { let c = null; for (const x of steps()) if (x.start <= now()) c = x; return c; };
  const zOf = (r, s) => ((W().rd[r] || {})[s]) || null;
  // ===== Gói tin =====
  const role = (id, k, sc) => { const p = prof(id) || {}; return { role_id: id || 0, role_name: p.name || '', lev: p.lev || 0, power: p.power || 0, srv_id: id ? 1 : 0, srv_name: id ? 'S1' : '', face_id: p.face_id || (id ? 1 : 0), frame_id: p.frame_id || 0, session: k || 0, fashion_use_list: p.fashion_use_list || [], title_list: [], score: sc || 0 }; };
  const score = (r, s, id) => (r < 6 && s === 1 ? ((zOf(r, 1) || {}).sc || {})[id] : ((W().rd[r] || {}).sc || {})[id]) || 0;
  const bid = (r, s, i) => BASE + W().week * 1e6 + r * 1e5 + s * 1e4 + i;
  const group = (r, s, z, i) => { const c = cfg(r, s), k = c.match_type ? z.f.findIndex(f => f.g === i + 1) : -1, l = z.g[i].map((id, n) => role(id, n + 1, score(r, s, id))); return { group_id: i + 1, battle_id: k >= 0 && z.done ? bid(r, s, k) : 0, role_list: l }; };
  const groups = (r, s) => { const z = zOf(r, s); return z ? z.g.map((g, i) => i).filter(i => z.g[i].some(Boolean)).map(i => group(r, s, z, i)) : []; };
  const noG = { group_id: 0, battle_id: 0, role_list: [] };
  const phase = () => { const c = cur(), l = steps(); if (!c) return { r: 1, s: 0, sub: 0, bat: 0, from: weekStart(weekNo()), to: l[0].start, fin: 0, next: l[0].start, last: l[l.length - 1].end }; const z = zOf(c.r, c.s), sub = now() < c.battle ? 1 : 2, lastS = !l.find(x => x.r === c.r && x.s === c.s + 1), nx = l.find(x => x.start > now()); return { r: c.r, s: c.s, sub, bat: sub === 2 ? (z && z.done ? 2 : 1) : 0, from: sub === 1 ? c.start : c.battle, to: sub === 1 ? c.battle : lastS && now() >= c.end ? (nx ? nx.start : l[0].start + 7 * 86400) : c.end, fin: lastS && now() >= c.end ? 1 : 0, next: nx ? nx.start : l[0].start + 7 * 86400, last: l[l.length - 1].end }; };
  function sync(send) { // chép kết quả chung về sổ của mình: thưởng đi tiếp, tiền cược
    const w = W();
    if (st.week !== w.week) { const left = Object.keys(st.adv).filter(k => !st.got[k]), sum = {}; left.forEach(k => { const [r, s] = k.split('_'); ((cfg(r, s) || {}).score_stage_reward || []).forEach(x => { sum[x[0]] = (sum[x[0]] || 0) + x[1]; }); });
      if (left.length) kit.mail('Đại Hội HLV', 'Thưởng đi tiếp tuần trước bạn chưa nhận.', Object.keys(sum).map(i => [+i, sum[i]]));
      Object.keys(st.bets).forEach(k => { if (!st.bets[k].got) st.coin += st.bets[k].coin; }); // kết quả đã xóa: trả lại tiền cược
      if (st.week >= 0 && st.coin > 0) kit.mail('Đại Hội HLV', 'Xu Dự Đoán còn lại được đổi thành Xu Đấu Trường.', [[17, st.coin]]);
      st.week = w.week; st.adv = {}; st.got = {}; st.bets = {}; st.coin = 0; }
    Object.keys(w.rd).forEach(r => { Object.keys(w.rd[r]).forEach(s => { const z = w.rd[r][s]; if (z && z.done && z.adv.includes(me()) && (cfg(r, s) || {}).score_stage_reward && z.g.length) st.adv[r + '_' + s] = 1; }); });
    const c = cur(); Object.keys(st.bets).forEach(k => { const b = st.bets[k], [r, s] = k.split('_').map(Number), z = zOf(r, s); if (z && z.done && !b.win) b.win = z.adv.includes(b.role) ? 1 : 2; if (b.win && !b.got && c && c.r !== r) { b.got = 1; st.coin += gain(k); } });
  }
  const gain = k => { const b = st.bets[k], [r, s] = k.split('_'), c = cfg(r, s); return b && b.win ? Math.ceil(b.coin * (b.win === 1 ? c.guess_right_rate : c.guess_fail_rate) / 100) : 0; };
  const sups = (r, s, i) => { const z = zOf(r, s); return (z && z.sp && z.sp[i]) || {}; };
  const betG = (r, s, z, i) => { const b = st.bets[r + '_' + s], on = b && b.g === i + 1, f = z.f.find(x => x.g === i + 1), sp = sups(r, s, i + 1), sum = Object.values(sp).reduce((a, x) => a + x, 0), g = z.g[i]; return { group_id: i + 1, bet_coin: on ? b.coin : 0, status: on ? (b.got ? 2 : b.win ? 1 : 0) : 0, bet_role_id: on ? b.role : 0, role_list: g.map((id, k) => ({ role_info: role(id, k + 1, score(r, s, id)), score: score(r, s, id), support_rate: id ? (sum ? Math.round((sp[id] || 0) / sum * 10000) : 5000) : 0, battle_result: !id || !z.done ? 0 : (f ? (f.w === 1) === (id === f.a) : true) ? 1 : 2 })) }; };
  const basic = () => { const p = phase(); return { result: 0, round_status: p.r, step_status: p.s, sub_step_status: p.sub, sub_step_battle_status: p.bat, status_start_time: p.from, status_end_time: p.to, end_time: p.last, is_red: p.r > 2 && !p.fin && st.day !== dayNo() ? 1 : 0, prepare_time: p.next, round_finish: p.fin, is_pop: 0 }; };
  const lev = () => clamp(Math.round((() => { const l = hub ? hub.allProfiles().map(p => p.lev || 1) : [ctx.role.lev || 1]; return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); })()), 120, 139); // khoảng 120–139 là thể thức 1 đội 6 đấu 6
  function info() {
    const p = phase(), z = p.r > 2 && zOf(p.r, p.s), i = z ? z.g.findIndex(g => g.includes(me())) : -1, s1 = p.r > 2 && zOf(p.r, 1);
    return { result: 0, round_status: p.r, step_status: p.s, sub_step_status: p.sub, join_status: s1 && s1.g.some(g => g.includes(me())) ? 1 : 0, status_start_time: p.from, status_end_time: p.to, server_average_lv: lev(), guess_coin: st.coin, is_draw_guess_coin: st.day === dayNo() ? 1 : 0,
      promotion_reward_list: [3, 4, 5, 6].map(r => ({ round: r, reward_list: rows(T('cross_trainer_match')[r]).filter(c => c.score_stage_reward).map(c => ({ step: c.round_step, status: st.got[r + '_' + c.round_step] ? 2 : st.adv[r + '_' + c.round_step] ? 1 : 0 })) })),
      my_group_info: i >= 0 ? group(p.r, p.s, z, i) : noG, round_finish: p.fin, srv_list: [3, 4, 5, 6].map(r => ({ round: r, srv_id_list: [1, 1] })), srv_join: 1 };
  }
  const go = (send, ms) => { advance(ms); sync(send); };
  const keepMine = () => { const c = cur(); if (!hub || (c && now() >= c.battle && c.s === 1 && now() < c.end)) return; const u = mine(); if (u.length) UN[me()] = u; }; // đội hình riêng của giải, chốt khi trận đầu của ngày bắt đầu
  const claim = k => { const b = st.bets[k]; if (!b || !b.win || b.got) return 0; b.got = 1; const g = gain(k); st.coin += g; return g; };
  const P = id => prof(id) || {};
  const base = (id, win) => { const p = P(id); return { role_id: id, role_name: p.name || '', power: p.power || 0, srv_id: 1, srv_name: 'S1', face_id: p.face_id || 1, frame_id: p.frame_id || 0, battle_result: win }; };
  const H = {
    14301: (r, send) => { go(send); send(14301, basic()); },
    14302: (r, send) => { keepMine(); go(send); send(14302, info()); },
    14303: (r, send) => { go(send); const k = +r.round_status + '_' + +r.step_status, o = { round_status: +r.round_status, step_status: +r.step_status }; if (!st.adv[k] || st.got[k]) return send(14303, Object.assign({ result: 1 }, o)); st.got[k] = 1; kit.give(cfg(r.round_status, r.step_status).score_stage_reward, send); send(14303, Object.assign({ result: 0 }, o)); },
    14304: (r, send) => {
      go(send); const p = phase(), n = +r.bet_coin, i = +r.group_id - 1, id = +r.role_id, c = cfg(p.r, p.s), z = zOf(p.r, p.s), k = p.r + '_' + p.s, b = st.bets[k], bad = () => send(14304, { result: 1, role_id: id, bet_coin: 0, group_id: i + 1, bet_group_info: { group_id: i + 1, bet_coin: 0, status: 0, bet_role_id: 0, role_list: [] } });
      if (!c || !c.match_type || p.sub !== 1 || !z || !z.g[i] || !z.g[i].every(Boolean) || !z.g[i].includes(id) || !(n > 0) || n > st.coin || (b && b.role !== id)) return bad();
      const sum = n + (b ? b.coin : 0); if (sum < c.guess_min || sum > c.guess_max) return bad();
      st.coin -= n; st.bets[k] = { g: i + 1, role: id, coin: sum }; z.sp = z.sp || {}; const sp = z.sp[i + 1] || (z.sp[i + 1] = {}); sp[id] = (sp[id] || 0) + n; touch(); send(14304, { result: 0, role_id: id, bet_coin: n, group_id: i + 1, bet_group_info: betG(p.r, p.s, z, i) });
    },
    14305: (r, send) => { go(send); let n = 0; Object.keys(st.bets).forEach(k => { n += claim(k); }); send(14305, { result: n ? 0 : 1, draw_coin: n, total_coin: st.coin }); },
    14306: (r, send) => { go(send); const k = +r.round_status + '_' + +r.step_status, n = claim(k); send(14306, { result: n ? 0 : 1, round_status: +r.round_status, step_status: +r.step_status, draw_coin: n, total_coin: st.coin, group_id: (st.bets[k] || {}).g || 0 }); },
    14307: (r, send) => { go(send); const p = phase(), d = ((dayNo() + 3) % 7) + 1; if (p.r < 3 || ![2, 4, 6, 7].includes(d) || st.day === dayNo()) return send(14307, { result: 1, draw_coin: 0, total_coin: st.coin }); st.day = dayNo(); st.coin += DAY_COIN; send(14307, { result: 0, draw_coin: DAY_COIN, total_coin: st.coin }); },
    14308: (r, send) => { go(send); const p = phase(), z = zOf(p.r, p.s), k = z ? z.f.findIndex(f => f.w && (f.a === me() || f.b === me())) : -1, d = k >= 0 && replay(bid(p.r, p.s, k)); send(14308, { result: d ? 0 : 1, battle_result: d || { result: 0, battles: [], stat: [] }, spe_list: [] }); },
    14309: (r, send) => { go(send); const a = +r.rount_status, s = +r.step_status, z = zOf(a, s); send(14309, { result: 0, rount_status: a, step_status: s, battle_log_list: z && z.done ? z.f.map((f, i) => ({ battle_id: bid(a, s, i), group_id: f.g, session: f.n, battle_time: at(cfg(a, s).week_day, cfg(a, s).battle_time), atk_role: base(f.a, f.w === 1 ? 1 : 2), def_role: base(f.b, f.w === 2 ? 1 : 2) })) : [] }); },
    14310: (r, send) => { go(send); const p = phase(); send(14310, { result: 0, group_list: p.r > 2 ? groups(p.r, p.s) : [] }); },
    14311: (r, send) => {
      const id = +r.role_id, p = hub && hub.getProfile(id); let o = null;
      if (id === me()) { const g = ctx.getCampGroups(LT)[0], l = (g.hero_list || []).map(x => ctx.heroOf(x.uid)).filter(Boolean); o = { sr: ctx.PVP.mySimpleRole ? ctx.PVP.mySimpleRole() : hub.profileToSimpleRole(p), l: l.map(ctx.heroFull), c: [g] }; } else { const x = ctx.PVP.resolveOpponent(id); if (x && (x.role_id === id)) o = { sr: x.sr, l: x.team.heroInfos || [], c: x.team.campGroup || [] }; }
      send(14311, o ? { result: 0, lineup_type: LT, simple_role: o.sr, hero_list: o.l, camp_list: o.c } : { result: 1, lineup_type: LT, simple_role: {}, hero_list: [], camp_list: [] });
    },
    14312: (r, send) => { go(send); const p = phase(); send(14312, { result: 0, bet_group_list: p.r > 2 ? rows(T('cross_trainer_match')[p.r]).filter(c => c.match_type && c.round_step <= p.s && zOf(p.r, c.round_step)).map(c => { const z = zOf(p.r, c.round_step); return { step: c.round_step, group_list: z.g.map((g, i) => i).filter(i => z.g[i].some(Boolean)).map(i => betG(p.r, c.round_step, z, i)) }; }) : [] }); },
    14313: (r, send) => { go(send); const a = +r.rount_status, sc = (W().rd[a] || {}).sc || {}; send(14313, { result: 0, rount_status: a, rank_list: Object.keys(sc).map(Number).sort((x, y) => sc[y] - sc[x]).map((id, i) => { const p = P(id); return { role_id: id, role_name: p.name || '', lev: p.lev || 1, power: p.power || 0, srv_id: 1, rank: i + 1, score: sc[id], face_id: p.face_id || 1, frame_id: p.frame_id || 0, session: 0 }; }) }); },
    14314: (r, send) => { go(send); const w = W(), l = w.top && w.top.length ? w.top : w.last || []; send(14314, { result: 0, rank_list: l.map((id, i) => { const p = P(id); return { role_id: id, role_name: p.name || '', rank: i + 1, power: p.power || 0, srv_id: 1, srv_name: 'S1', face_id: p.face_id || 1, frame_id: p.frame_id || 0, fashion_use_list: p.fashion_use_list || [], title_list: [] }; }) }); },
    14315: (r, send) => { go(send); const a = +r.rount_status, s = +r.step_status, z = zOf(a, s); send(14315, { result: 0, rount_status: a, step_status: s, role_list: z && z.done ? z.adv.map((id, i) => role(id, i + 1, score(a, s, id))) : [] }); },
    14316: (r, send) => { go(send); const a = +r.rount_status, s = +r.step_status, z = zOf(a, s); send(14316, { result: 0, rount_status: a, step_status: s, role_list: z ? [].concat(...z.g).filter(Boolean).sort((x, y) => score(a, s, y) - score(a, s, x) || (P(y).power || 0) - (P(x).power || 0)).map((id, i) => role(id, i + 1, score(a, s, id))) : [] }); },
    14317: (r, send) => { go(send); const p = phase(), n = claim(p.r + '_' + p.s); send(14317, { result: n ? 0 : 1, coin: n }); if (n) send(14302, info()); },
  };
  // xem lại: đánh lại đúng trận đó bằng cùng hạt ngẫu nhiên và đội hình đã chốt
  function replay(id) {
    const n = id - BASE - W().week * 1e6, r = Math.floor(n / 1e5), s = Math.floor(n % 1e5 / 1e4), z = zOf(r, s), f = z && z.f[n % 1e4]; if (!f || !f.w) return null;
    // server vừa khởi động lại thì đội hình đã chốt không còn trong RAM: dựng lại từ đội hiện tại, tìm hạt cho ra đúng người thắng
    let x = null; for (let i = 0; i < 12 && !x; i++) { const y = sim(r, Object.assign({}, f, { sd: f.sd + i * 7919 })); if ((y.win ? 1 : 2) === f.w) x = y; } if (!x) return null; const br = B.buildScript(x, 'bg_104', { report_type: 101, dun_type: 130, atk_icon: { power: P(f.a).power || 0, type: 1, id: f.a, role_icon: kit.icon(P(f.a)), name: P(f.a).name }, def_icon: { power: P(f.b).power || 0, type: 1, id: f.b, role_icon: kit.icon(P(f.b)), name: P(f.b).name } }).battle_result_1; return Object.assign({}, br, { battle_id: id });
  }
  const old = () => ctx.M && ctx.M[15005]; let prev = null;
  const hook = () => { if (prev || !old()) return; prev = old(); ctx.M[15005] = (r, send) => { const id = +r.battle_id; if (id < BASE || id > BASE + 1e12) return prev(r, send); const d = replay(id); if (!d) return send(15005, { result: 1, report_type: +r.report_type || 0, battle_id: id, data: { battle_id: 0, max_big_round_num: 15, battles: [], stat: [], result: 1, bg_map: 'bg_101', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 }, guide_group_list: [], show_flag: 0 }, item_list: [], spe_list: [] }); send(15005, { result: 0, report_type: +r.report_type || 0, battle_id: id, data: d, item_list: [], spe_list: [] }); }; };
  let seen = '';
  const beat = send => { const c = cur(); if (!c && !seen) return; if (c && now() >= c.battle) { advance(40); } const p = phase(), k = [p.r, p.s, p.sub, p.bat, p.fin].join(); if (k !== seen) { seen = k; go(send, 40); send(14301, basic()); } };
  return { handlers: H, beat, dump: () => st, load: d => Object.assign(st, d || {}), pushInit: send => { hook(); go(send, 40); const p = phase(); seen = [p.r, p.s, p.sub, p.bat, p.fin].join(); send(14301, basic()); }, _advance: advance };
}
module.exports = { make };
