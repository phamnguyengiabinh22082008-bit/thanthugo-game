// Thần Thú GO – ĐỜI 2024: các gói lẻ mà client mới dùng thay cho gói cũ.
//   Nhiệm vụ phiêu lưu 6081–6087 (thay 6030–6035) · Đội mẫu 5261–5265 · Khóa Ngọc 5138, nâng nhanh 5139/5140 · Khóa Hồn Tâm 5180
//   Bong bóng chat 4231–4233 · Xem trước tính năng 4720–4722 · cờ hợp server 4057 (mở Thần Khí Cổ Đại)
const C = require('./cfg');
const now = () => Math.floor(Date.now() / 1000);
const pick = a => a[Math.floor(Math.random() * a.length)];
const T = n => C.get(n + '_json') || {};

// Phần thưởng nhiệm vụ phiêu lưu theo sao: từ 4 sao trở lên có nguyên liệu của các hệ thống 2024, để người chơi thường cũng kiếm được
function genMissions(nextId, n) {
  const fus = Object.values(T('hero_fusion_lev')).map(o => ((o[1] || {}).cost || [[0]])[0][0]).filter(Boolean);
  const god = Object.values(T('hero_ancient_god_basic')).filter(b => b.show && b.god_qua <= 2).map(b => b.active_cost[0][0]);
  const par = Object.values(T('partner')), pt = p => par.filter(x => x.potential === p).map(x => x.item_id);
  const arm = Object.values(T('armour_basic')).map(a => a.item_direction);
  const R = {
    1: [[[1, 100000]], [[27, 50000]], [[28001, 60]]], 2: [[[1, 200000], [27, 50000]], [[28001, 100]], [[26001, 100]]], 3: [[[2, 100], [57001, 30]], [[26001, 200]], [[28001, 200]]],
    4: [[[2, 200], [pick(pt(1)), 3]], [[26002, 60]], [[26003, 60]], [[57001, 80]], [[28102, 40]]], 5: [[[pick(fus), 5], [2, 200]], [[pick(god), 5]], [[pick(pt(2)), 4]], [[10006, 3]]],
    6: [[[pick(fus), 10]], [[pick(god), 10]], [[pick(pt(3)), 4]], [[30001, 120]], [[10153, 2], [10006, 5]]], 7: [[[pick(fus), 20], [2, 500]], [[pick(god), 20], [2, 500]], [[pick(pt(4)), 4], [2, 500]], [[pick(arm), 12], [30001, 200]]],
  };
  const W = [0, 10, 16, 24, 24, 15, 8, 3], out = [];
  for (let i = 0; i < n; i++) {
    let x = Math.random() * 100, s = 1; while (s < 7 && (x -= W[s]) >= 0) s++;
    out.push({ id: nextId + i, star: s, hero_star: Math.min(5, Math.max(3, s)), career_list: [], hero_num: s >= 5 ? 2 : 1, cost: [], reward: pick(R[s]).filter(r => r[0]), cost_time: 600 * s, hero_uid_list: [], end_time: 0 });
  }
  return out;
}

function make(ctx) { // ctx: { M, BAG, live, heroOf, OB, SH, E24, PVE }
  const { M, BAG, heroOf } = ctx;
  const st = { done: { 4: 0, 5: 0, 6: 0 }, priv: {}, pre: {}, bubble: 0 };
  // gọi handler cũ rồi lấy gói nó trả lời, các gói khác (4001...) vẫn gửi thẳng
  const old = (op, r, send) => { let res = null; M[op](r, (o, x) => { if (o === op) res = x; else if (o !== 6030) send(o, x); }); return res || {}; };
  const num = s => +((/完成(\d+)个/.exec(s) || [])[1] || 0);
  function level() { // cấp phiêu lưu: đủ các mốc số nhiệm vụ của cấp hiện tại thì lên cấp sau
    const rows = l => Object.keys(T('mission_level_task')).filter(k => Math.floor(k / 100) === l).map(Number);
    const cur = id => { const d = T('mission_level_task')[id].desc, q = /史诗/.test(d) ? 4 : /传说/.test(d) ? 5 : /至尊/.test(d) ? 6 : 0; return q ? [st.done[q] || 0, num(d)] : [1, 1]; };
    let l = 1; while (l < 5 && rows(l).every(id => { const [a, b] = cur(id); return a >= b; })) l++;
    return { lv: l, tasks: rows(l).map(id => { const [a, b] = cur(id); return { id, cur_val: Math.min(a, b), target_val: b }; }) };
  }
  function info() {
    const o = old(6030, {}, () => {}), lv = level();
    return { lv: lv.lv, lv_task_list: lv.tasks, mission_list: (o.task_list || []).map(m => (m.cost && m.cost.length ? m : Object.assign({}, m, { cost: [{ id: 1, num: 1000 * (m.star || 1) }] }))), privilege_list: Object.keys(st.priv).filter(k => st.priv[k] > now()).map(k => ({ privilege_id: +k, expired_time: st.priv[k] })),
      remain_free_num: o.remain_free_num || 0, speed_hour: 1, speed_cost: 50, refresh_cost: 20 };
  }
  const count = list => list.forEach(s => { const q = s >= 7 ? 6 : s >= 6 ? 5 : s >= 4 ? 4 : 0; if (q) st.done[q]++; if (s >= 4 && ctx.E24) ctx.E24.bump('adventure_mission_star,4'); });
  const preMsg = (t, i) => { const p = (st.pre[t] || {})[i] || {}; return { pre_index: i, pre_name: p.name || '', team_list: (p.groups || []).map(g => ({ team_id: g.group || 1, hero_list: (g.hero_list || []).map(x => heroOf(x.uid)).filter(Boolean), camp_list: [g] })) }; };
  const orbs = () => (ctx.OB && ctx.OB.orbs) || {};

  const H = {
    4057: (r, send) => send(4057, { is_com: 1 }),
    4060: (r, send) => send(4060, { result: 0, privilege_list: [] }),
    // --- Nhiệm vụ phiêu lưu ---
    6081: (r, send) => send(6081, info()),
    6082: (r, send) => { const m = info().mission_list.find(x => x.id === +r.id); if (m && !m.end_time) BAG.takeItems(m.cost.map(c => [c.id, c.num]), send); const o = old(6031, r, send); send(6082, o); if (!o.result) send(6081, info()); },
    6083: (r, send) => { const s = (info().mission_list.find(m => m.id === +r.id) || {}).star, o = old(6032, r, send); if (!o.result && s) count([s]); send(6083, o); send(6081, info()); },
    6084: (r, send) => { send(6084, old(6033, r, send)); send(6081, info()); },
    6085: (r, send) => { const m = info().mission_list.find(x => x.id === +r.id); if (!m || !m.end_time || !BAG.takeItems([[2, 50]], send).ok) return send(6085, { result: 1, mission_task_info: m || {} }); send(6085, old(6034, r, send)); send(6081, info()); },
    6086: (r, send) => { const b = info().mission_list, o = old(6035, r, send); count((o.id || []).map(i => (b.find(m => m.id === i) || {}).star || 0)); send(6086, o); send(6081, info()); },
    6087: (r, send) => {
      const p = T('mission_privilege')[+r.privilege_id]; if (!p || p.cost_type !== 1) return send(6087, { result: 1, privilege_info: {}, items: [] });
      if (!BAG.takeItems([[2, p.price]], send).ok) return send(6087, { result: 2, privilege_info: {}, items: [] });
      st.priv[p.id] = Math.max(now(), st.priv[p.id] || 0) + p.days * 86400; BAG.giveItems(p.reward, send);
      send(6087, { result: 0, privilege_info: { privilege_id: p.id, expired_time: st.priv[p.id] }, items: p.reward.map(([id, n]) => ({ id, num: n })) }); send(6081, info());
    },
    // --- Đội mẫu ---
    5261: (r, send) => { const t = +r.dun_type || 0; send(5261, { result: 0, dun_type: t, team_list: Object.keys(st.pre[t] || {}).map(i => preMsg(t, +i)) }); },
    5262: (r, send) => { const t = +r.dun_type || 0, i = +r.pre_index; const p = (st.pre[t] = st.pre[t] || {}); p[i] = p[i] || { groups: [] }; p[i].name = String(r.pre_name || '').slice(0, 20); send(5262, { result: 0, dun_type: t, pre_index: i, one_team_edit_info: preMsg(t, i) }); },
    5263: (r, send) => { const t = +r.dun_type || 0, i = +r.pre_index; if (st.pre[t] && st.pre[t][i]) st.pre[t][i].groups = []; send(5263, { result: 0, dun_type: t, pre_index: i }); },
    5264: (r, send) => { const t = +r.dun_type || 0, p = (st.pre[t] = st.pre[t] || {}); (r.pre_list || []).slice(0, 20).forEach(x => { p[x.pre_index] = { name: (p[x.pre_index] || {}).name || '', groups: x.camp_group_list || [] }; }); send(5264, { result: 0, dun_type: t }); },
    5265: (r, send) => { const t = +r.dun_type || 0; if (st.pre[t]) delete st.pre[t][+r.pre_index]; send(5265, { result: 0, dun_type: t, pre_index: +r.pre_index }); },
    // --- Khóa Ngọc, Khóa Hồn Tâm, nâng Ngọc nhanh ---
    5138: (r, send) => { const o = orbs()[r.item_uid]; if (!o) return send(5138, { result: 1, item_uid: r.item_uid }); o.lock = o.lock ? 0 : 1; send(4001, { item_list: [ctx.OB.info(o)] }); send(5138, { result: 0, item_uid: o.uid }); },
    5180: (r, send) => { const s = ctx.SH && ctx.SH.souls[r.item_uid]; if (!s) return send(5180, { result: 1, item_uid: r.item_uid }); s.lock = s.lock ? 0 : 1; send(4001, { item_list: [ctx.SH.info(s)] }); send(5180, { result: 0, item_uid: s.uid }); },
    5139: (r, send) => { const o = orbs()[r.item_uid], g = o && ctx.OB.gradeOf(o); if (!g) return send(5139, { result: 1, item_uid: r.item_uid, cost_items: [], item_uid_list: [] });
      const l = Object.values(orbs()).filter(m => m !== o && m.id === o.id && m.lev === o.lev && !m.hero_uid && !m.lock).slice(0, g.num);
      send(5139, { result: l.length < g.num ? 2 : 0, item_uid: o.uid, cost_items: (g.cost || []).map(([id, n]) => ({ id, num: n })), item_uid_list: l.map(m => m.uid) }); },
    5140: (r, send) => { const o = old(5135, r, send); send(5140, { result: o.result || 0, item_uid: r.item_uid }); },
    // --- Bong bóng chat, xem trước tính năng ---
    4231: (r, send) => send(4231, { bubble_list: Object.keys(T('role_chat_bubble')).map(id => ({ id: +id, expire_time: 0, is_new: 0 })), use_id: st.bubble }),
    4232: (r, send) => send(4232, { result: 0 }),
    4233: (r, send) => { st.bubble = +r.id || 0; send(4233, { result: 0, id: st.bubble }); },
    4720: (r, send) => send(4720, { result: 0, preview_info_list: Object.keys(T('sys_preview_home_icon')).map(id => ({ id: +id, task_list: [], status: 1, reward_status: 2, reward_list: [] })) }),
    4721: (r, send) => send(4721, { result: 1, reward_list: [], id: r.id }),
  };
  const pushInit = send => { H[4057]({}, send); H[6081]({}, send); H[4231]({}, send); };
  return { handlers: H, pushInit, dump: () => ({ v: 1, st }), load: d => { if (d && d.st) Object.assign(st, d.st); } };
}
module.exports = { make, genMissions };
