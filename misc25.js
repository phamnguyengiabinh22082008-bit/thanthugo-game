// Thần Thú GO – các nút lẻ đời 2024 còn thiếu:
//   Thần Thú Bang 8040–8044 · Quỹ Bang 8021 · BXH theo hệ 7006, BXH Bang 7016/7017 · Diễn Tập trang phục/Chiến Giáp 4743/5273
//   So tài 15041 · Vàng Nhà Pet 6064/6065 · Xem trước treo máy 10005 · Điểm hệ thống 4056 · Gia hạn danh hiệu 4386
//   Mẹo chat 4203, khoe trận 4205 · Nâng ấn Thí Luyện 10239 · Xem trước tính năng 4720–4722
const K = require('./kit24');
const { T, rows, now, dayNo } = K;
function make(ctx, kit) { // ctx: { role, B, BAG, G, hub, GLD, PVP, M, live, heroOf, lineup, E24, myTeam }
  const { role, B, BAG } = kit, { hub, G, M } = ctx;
  const st = { gold: now(), chat: { day: 0, n: 0 }, beast: null, fund: 0, fundLog: [], prev: {} };
  const lvOf = l => T('guild_beast_level')[l];
  // ===== Thần Thú Bang: dữ liệu nằm ở bang (dùng chung cho mọi thành viên) =====
  const guild = () => { const id = ctx.GLD ? ctx.GLD.myGuildId() : 0; return id ? (hub ? hub.getGuild(id) : (st.own = st.own || { exp: 3000 })) : null; };
  const beast = g => (g.beast = g.beast || { lev: 0, exp: 0, cur: 137, cd: 0 });
  const job = () => { const g = guild(), m = g && g.members && g.members[kit.myId()]; return (m && m.job) || (ctx.GLD && ctx.GLD.myJob ? ctx.GLD.myJob() : 1); };
  const boss = () => { const a = T('guild_authority')[job()]; return !!(a && a.set_money); };
  const touch = () => { if (hub) hub.touchWorld(); };
  const beastMsg = () => { const g = guild(); if (!g) return { result: 1, guild_beast: { lev: 0, exp: 0, star: 5, cur_fashion: 137, fashion_cd: 0, job: 0 } };
    const b = beast(g); return { result: 0, guild_beast: { lev: b.lev, exp: b.exp, star: (lvOf(b.lev) || {}).star || 5, cur_fashion: b.cur, fashion_cd: b.cd || 0, job: job() } }; };
  const fundOf = g => g.fund === undefined ? (g.fund = Math.min(5000000, (g.exp || 0) * 1000)) : g.fund; // bang cũ chưa có quỹ: quy từ kinh nghiệm đã quyên
  function fundAdd(g, n, who) {
    g.fund = Math.max(0, fundOf(g) + n); const m = kit.meProf();
    (g.fundLog = g.fundLog || []).unshift({ role_id: kit.myId(), name: role.name || m.name, role_icon: kit.meIcon(), job: job(), lev: role.lev || 1, fund: n, time: now() }); g.fundLog.length = Math.min(g.fundLog.length, 50); touch();
  }
  let seen = '';
  G.registerSource('gbeast', h => { const g = guild(), b = g && g.beast, l = b && b.lev && lvOf(b.lev); if (!l || !l.attr) return null; const o = ctx.E24.addAttrs({}, h, l.attr); return Object.keys(o).length ? o : null; });
  function sync(send) { const g = guild(), k = g && g.beast ? g.beast.lev : 0; if (String(k) === seen) return; seen = String(k); ctx.live().forEach(h => { if (h.ref) G.recalc(h); }); if (send) send(4001, { hero_list: ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean) }); }
  function privilege(id) { const g = guild(), n = g && g.beast ? g.beast.lev : 0; let v = 0; for (let l = 1; l <= n; l++) { const c = lvOf(l); if (c && c.privilege_id === id) v = Math.max(v, c.privilege_value); } return v; }
  // ===== Diễn Tập: đội mẫu 1 pet mặc trang phục / Chiến Giáp đánh 1 đội vô hại để xem chiêu =====
  function demo(card, tag, send, op, cfgErr) {
    if (!K.TB.cards[card]) return send(op, { result: cfgErr || 1, battle_result: { result: 0, battles: [], stat: [] } });
    const a = { 1: 9000000, 2: 60000, 3: 30000, 35: 60000, 36: 30000, 24: 300 }, d = { 1: 1600000, 2: 3000, 3: 15000, 35: 3000, 36: 15000, 24: 80 };
    const foe = [1450105, 1170105, 1460105].map((c, i) => ({ card: K.TB.cards[c] ? c : 1010105, pos: i + 1, lev: 100, attr: Object.assign({}, d) }));
    const f = kit.fight(foe, 'bg_101', { report_type: 1, dun_type: 1 }, [{ card, pos: 2, lev: 200, attr: a, e24: tag, anger: 100 }]);
    send(op, { result: 0, battle_result: f.br });
  }
  const topCard = hid => { const l = Object.keys(K.TB.cards).filter(c => K.TB.cards[c][0] === hid).map(Number); return l.sort((a, b) => a % 100 - b % 100)[l.length - 1] || 0; };
  const simple = p => (hub ? hub.profileToSimpleRole(p) : ctx.PVP.mySimpleRole());
  const allProf = () => { const me = kit.meProf(); const l = hub ? hub.allProfiles().slice() : []; if (!l.some(p => p.role_id === kit.myId())) l.push(me); return l; };
  const raceOf = hid => (T('hero_basic')[hid] || {}).race || 0;
  const goldMin = () => Math.min(1440, Math.max(0, Math.floor((now() - st.gold) / 60)));
  const H = {
    8040: (r, send) => { sync(send); send(8040, beastMsg()); },
    8041: (r, send) => { const g = guild(), n = lvOf(1); if (!g || !boss() || beast(g).lev || fundOf(g) < (n.fund || 0)) return send(8041, { result: !g ? 1 : !boss() ? 2 : 3 }); fundAdd(g, -(n.fund || 0)); beast(g).lev = 1; touch(); send(8041, { result: 0 }); push(send); },
    8042: (r, send) => {
      const g = guild(), c = T('guild_beast_item')[+r.item_id], n = Math.max(1, Math.min(999, +r.num || 1)); if (!g || !c || !beast(g).lev || !kit.pay([[c.item_id, n]], send)) return send(8042, { result: 1, add_exp: 0, add_donate: 0 });
      beast(g).exp += c.exp * n; if (g.members && g.members[kit.myId()]) g.members[kit.myId()].donate = (g.members[kit.myId()].donate || 0) + c.danate_val * n;
      kit.give(c.reward.map(([i, k]) => [i, k * n]), send); fundAdd(g, c.exp * n * 100); send(8042, { result: 0, add_exp: c.exp * n, add_donate: c.danate_val * n }); push(send);
    },
    8043: (r, send) => { const g = guild(), b = g && beast(g), n = b && lvOf(b.lev + 1); if (!n || !boss() || b.exp < (n.exp || 0) || (g.lev || 1) < (n.need_lev || 1) || fundOf(g) < (n.fund || 0)) return send(8043, { result: 1 }); if (n.fund) fundAdd(g, -n.fund); b.lev++; touch(); send(8043, { result: 0 }); push(send); },
    8044: (r, send) => { const g = guild(), c = T('guild_beast_fashion')[+r.hero_id]; if (!g || !c || !boss()) return send(8044, { result: 1, hero_id: +r.hero_id }); const ev = topCard(+r.hero_id); beast(g).cur = ev || +r.hero_id; touch(); send(8044, { result: 0, hero_id: +r.hero_id }); push(send); },
    8021: (r, send) => { const g = guild(); send(8021, { result: g ? 0 : 1, fund_log_list: (g && g.fundLog) || [] }); },
    7006: (r, send) => { // xếp hạng theo lực chiến các pet của một hệ
      const rc = +r.race || 1, val = p => ((p.teamSnapshot && p.teamSnapshot.heroInfos) || []).filter(h => raceOf(h.hero_id) === rc);
      const l = allProf().map(p => { const hs = val(p); return { p, n: hs.length, w: hs.reduce((s, h) => s + (((h.attr || []).find(a => a.key === 34) || {}).value || 0), 0) }; }).filter(x => x.w > 0).sort((a, b) => b.w - a.w).slice(0, 100);
      const i = l.findIndex(x => x.p.role_id === kit.myId());
      send(7006, { rank_first: l[0] ? simple(l[0].p) : ctx.PVP.mySimpleRole(), my_rank: i + 1, my_hero_power: i >= 0 ? l[i].w : 0, rank_race: rc, rank_list: l.map((x, k) => ({ role_id: x.p.role_id, name: x.p.name, role_icon: kit.icon(x.p), rank: k + 1, race: rc, race_num: x.n, race_power: x.w })) });
    },
    7016: (r, send) => {
      const l = (hub ? hub.listGuilds() : guild() ? [Object.assign({ guild_id: ctx.GLD.myGuildId(), name: ctx.GLD.myGuildName() }, guild())] : []).map(g => { const ms = Object.keys(g.members || {}).map(id => (hub && hub.getProfile(+id)) || (+id === kit.myId() ? kit.meProf() : null)).filter(Boolean); return { g, n: ms.length || 1, w: ms.reduce((s, p) => s + (p.power || 0), 0), lead: ms.find(p => p.role_id === g.leader_id) || ms[0] }; }).sort((a, b) => b.w - a.w);
      const i = l.findIndex(x => x.g.guild_id === (ctx.GLD ? ctx.GLD.myGuildId() : 0));
      send(7016, { rank_first: l[0] && l[0].lead && hub ? simple(l[0].lead) : ctx.PVP.mySimpleRole(), my_rank: i + 1, my_power: i >= 0 ? l[i].w : 0, rank_list: l.slice(0, 50).map((x, k) => ({ guild_id: x.g.guild_id, guild_name: x.g.name || '', guild_icon: x.g.icon || 1, rank: k + 1, leader_name: x.g.leader_name || (x.lead && x.lead.name) || '', power: x.w, men_num: x.n })) });
    },
    7017: (r, send) => { const g = hub ? hub.getGuild(+r.guild_id) : null; send(7017, { guild_mem_list: g ? Object.values(g.members || {}).map(m => { const p = hub.getProfile(m.role_id) || {}; return { role_id: m.role_id, name: p.name || 'HLV_' + m.role_id, role_icon: kit.icon(p), job: m.job || 4, lev: p.lev || 1, donate: m.donate || 0, vip: p.vip_lev || 0, last_visit_time: p.lastSeen || now(), is_old: 1, power: p.power || 0 }; }) : [] }); },
    4743: (r, send) => { const c = T('hero_fusion_id')[+r.id]; if (!c) return send(4743, { result: 1, battle_result: { result: 0, battles: [], stat: [] } }); const hid = +c.hero_id || +c.heroId || 0; demo(topCard(hid), { fusion: +r.id, hide: 0 }, send, 4743); },
    5273: (r, send) => { const c = rows(T('armour_basic')).find(x => x.fusion_id === +r.id || x.hero_id === +r.id); if (!c) return send(5273, { result: 1, battle_result: { result: 0, battles: [], stat: [] } }); demo(topCard(c.hero_id), { armor: { lev: 100, star: 5 }, armorId: c.fusion_id, fusion: c.fusion_id, hide: 0 }, send, 5273); },
    15041: (r, send) => {
      const id = +r.target_id, p = hub && hub.getProfile(id), opp = p && p.teamSnapshot && (p.teamSnapshot.battleUnits || []).length ? p.teamSnapshot.battleUnits : ctx.PVP && ctx.PVP.resolveOpponent ? (ctx.PVP.resolveOpponent(id) || { team: {} }).team.battleUnits : null;
      if (!opp || !opp.length) return send(15041, { result: 1, battle_result: { result: 0, battles: [], stat: [] }, role_base: { role_id: id, role_name: '', srv_id: 1, face_id: 1, frame_id: 0 } });
      const f = kit.fight(opp, 'bg_102', { report_type: 1, dun_type: 34, def_icon: { power: (p && p.power) || 0, type: 1, id, role_icon: kit.icon(p), name: (p && p.name) || 'Đối thủ' } });
      if (ctx.bump) ctx.bump('joint_team_mem_compare', 1);
      kit.reward(f.id, { dun_type: 34, dun_id: 0, items: [], win: f.win });
      send(15041, { result: 0, battle_result: f.br, role_base: { role_id: id, role_name: (p && p.name) || 'Đối thủ', srv_id: 1, face_id: (p && p.face_id) || 1, frame_id: (p && p.frame_id) || 0 } });
    },
    6064: (r, send) => send(6064, { start_time: st.gold, drop_pos: 1 }),
    6065: (r, send) => { const n = goldMin(); if (n < 1) return send(6065, { result: 1, start_time: st.gold }); st.gold = now(); BAG.giveItems([[138, n]], send); send(6065, { result: 0, start_time: st.gold }); },
    10005: (r, send) => { const p = ctx.AFK && ctx.AFK.preview ? ctx.AFK.preview() : { total_time: 0, dun_id: 0, per_item_list: [], item_list_1: [], item_list_2: [], item_list_3: [], item_drop_list: [] }; send(10005, p); },
    4056: (r, send) => { const s = k => ctx.live().reduce((m, h) => m + (((h.src || {})[k] && G.powerOf(h.src[k])) || 0), 0); send(4056, { berry_mark: Math.round(s('berry')), orb_mark: Math.round(s('orb')), soul_mark: Math.round(s('soul')), wristband_mark: Math.round(s('bracelet')), treasure_mark: 0 }); },
    4386: (r, send) => { const id = +r.title_id, b = T('title_basic')[id]; if (!b || !b.item_id || !kit.pay([[b.item_id, 1]], send)) return send(4386, { result: 1, title_id: id }); if (ctx.SP && ctx.SP.unlockTitle) ctx.SP.unlockTitle(id, send); send(4386, { result: 0, title_id: id }); if (M[4381]) M[4381]({}, send); },
    4203: (r, send) => { if (st.chat.day !== dayNo()) st.chat = { day: dayNo(), n: 0 }; send(4203, { times: Math.min(5, st.chat.n), chat_tips: '' }); },
    4205: (r, send) => { // khoe chiến báo lên kênh chat
      const ch = +r.chan || 1; if (M[4201]) M[4201]({ chan: ch, content: '[Chiến báo] Trận ' + r.battle_id }, () => {}); send(4205, { result: 0, chan: ch, type: +r.type || 0, battle_id: r.battle_id, target_id: r.target_id });
    },
    10239: (r, send) => { const id = +r.token_id, t = T('celestica_trial_token')[id], lv = ctx.tokenLev ? ctx.tokenLev(id) : 0, n = t && t[lv + 1]; if (!n || !kit.pay(n.lev_consume, send)) return send(10239, { result: 1, token_id: id }); if (ctx.tokenUp) ctx.tokenUp(id); send(10239, { result: 0, token_id: id }); if (M[10230]) M[10230]({}, send); },
  };
  const push = send => { sync(send); send(8040, beastMsg()); if (M[8001]) M[8001]({}, send); };
  function pushInit(send) { sync(send); send(8040, beastMsg()); H[6064]({}, send); H[4203]({}, send); }
  return { handlers: H, dump: () => st, load: d => Object.assign(st, d || {}), pushInit, privilege, fundOf: () => { const g = guild(); return g ? fundOf(g) : 0; }, fundAdd: (g, n) => { const x = guild(); if (x) fundAdd(x, n); }, onChat: () => { if (st.chat.day !== dayNo()) st.chat = { day: dayNo(), n: 0 }; st.chat.n++; } };
}
module.exports = { make };
