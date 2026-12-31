// Thần Thú GO – Thách Đấu Quán Quân bản 2024 (10246–10251): 36 đối thủ của 7 vùng, nhiệm vụ tuần, thành tựu, quà mỗi ngày.
const K = require('./kit24');
const { T, rows, now, dayNo, weekNo } = K;
function make(ctx, kit) {
  const st = { cur: 1, all: 0, ach: 0, achDrawn: {}, achGift: 0, chap: [], day: 0, week: 0, wk: {}, wkDrawn: [], tot: {}, last: 0 };
  const chap = id => T('champion_challenge_chapter')[id];
  const last = () => rows(T('champion_challenge_chapter')).length;
  const roll = () => { const w = weekNo(); if (st.week !== w) { st.week = w; st.wk = {}; st.wkDrawn = []; } };
  // tổng tích lũy của từng loại thành tựu; loại nào game đã có số sẵn thì đọc thẳng
  const total = ev => {
    const live = ctx.live(), f = {
      share_lev: () => (ctx.crystalLev ? ctx.crystalLev() : 0) || 0,
      fashion_a: () => ctx.fashionCount ? ctx.fashionCount() : 0,
      hero_fusion_a: () => ctx.fusionCount ? ctx.fusionCount() : 0,
      login_day_a: () => Math.max(st.tot.login_day_a || 0, 1),
    }[ev];
    return live && f ? f() : st.tot[ev] || 0;
  };
  function bump(ev, n) { roll(); n = n || 1; st.wk[ev] = (st.wk[ev] || 0) + n; if (ev + '_a' in ACH) st.tot[ev + '_a'] = (st.tot[ev + '_a'] || 0) + n; }
  const ACH = { egg_times_a: 1, aren_win_power_higher_a: 1 };
  function login() { const d = dayNo(); if (st.last !== d) { st.last = d; st.tot.login_day_a = (st.tot.login_day_a || 0) + 1; } }
  const wkRows = () => rows(T('champion_challenge_week_task'));
  function weekList() {
    roll(); const done = wkRows().filter(t => t.score && (st.wk[t.event] || 0) >= t.value).length;
    return wkRows().map(t => { const v = t.event === 'champion_challenge_week_task' ? done : st.wk[t.event] || 0; return { id: t.id, finish_num: Math.min(v, t.value), need_num: t.value, status: st.wkDrawn.includes(t.id) ? 2 : v >= t.value ? 1 : 0 }; });
  }
  const achRow = x => Array.isArray(x) ? { index: x[0], goto: x[1], des: x[2], value: x[3], ach_value: x[4], reward: x[5], type: x[6], event: x[7] } : x;
  function achList() { // mỗi loại đưa ra mốc đang làm (chưa nhận) để danh sách không dài 645 dòng
    const by = {}; rows(T('champion_challenge_ach_task')).map(achRow).forEach(t => { (by[t.type] = by[t.type] || []).push(t); });
    return Object.values(by).map(l => { l.sort((a, b) => a.index - b.index); const t = l.find(x => !st.achDrawn[x.index]) || l[l.length - 1], v = total(t.event);
      return { id: t.index, finish_num: Math.min(v, t.value), need_num: t.value, status: st.achDrawn[t.index] ? 2 : v >= t.value ? 1 : 0 }; });
  }
  const info = () => ({ result: 0, curr_challenge_id: st.cur, area_chapter_list: st.chap, week_task_list: weekList(), ach_value: st.ach, ach_task_list: achList(), day_reward_status: st.day === dayNo() ? 2 : (st.cur > 1 || st.all) ? 1 : 0, is_all_pass: st.all });
  const push = send => send(10246, info());
  const H = {
    10246: (r, send) => { login(); push(send); },
    10247: (r, send) => {
      const c = chap(st.all ? last() : st.cur - 1); if (!c || st.day === dayNo()) return send(10247, { result: 1, day_reward_status: st.day === dayNo() ? 2 : 0 });
      st.day = dayNo(); kit.give(c.daily_gift, send); send(10247, { result: 0, day_reward_status: 2 }); push(send);
    },
    10248: (r, send) => {
      const t = T('champion_challenge_week_task')[+r.index], s = t && weekList().find(x => x.id === t.id);
      if (!t || s.status !== 1) return send(10248, { result: 1, index: +r.index, score: 0 });
      st.wkDrawn.push(t.id); st.ach += t.score || 0; kit.give(t.reward, send); send(10248, { result: 0, index: t.id, score: t.score || 0 }); push(send);
    },
    10249: (r, send) => {
      const x = T('champion_challenge_ach_task')[+r.index], t = x && achRow(x);
      if (!t || st.achDrawn[t.index] || total(t.event) < t.value) return send(10249, { result: 1, index: +r.index, ach_value: 0 });
      st.achDrawn[t.index] = 1; st.ach += t.ach_value; kit.give((t.reward || []).filter(z => z[0] !== 104), send); // 104 chính là điểm thành tựu, đã cộng ở trên
      send(10249, { result: 0, index: t.index, ach_value: t.ach_value }); push(send);
    },
    10250: (r, send) => {
      const l = rows(T('champion_challenge_ach_reward')), t = l.find(x => x.index === st.achGift + 1);
      if (!t || st.ach < t.ach_value) return send(10250, { result: 1, index: +r.index });
      st.achGift++; kit.give(t.reward, send); send(10250, { result: 0, index: t.index }); push(send);
    },
    10251: (r, send) => {
      const id = +r.chapter_id, c = chap(id); if (!c || st.chap.includes(id) || !(st.all || id < st.cur)) return send(10251, { result: 1, chapter_id: id });
      st.chap.push(id); kit.give(c.reward_items, send); send(10251, { result: 0, chapter_id: id }); push(send);
    },
  };
  // Trận khiêu chiến đi qua gói 10002 với dun_id 3000501–3000536
  function battle(dunId, type, send) {
    const c = rows(T('champion_challenge_chapter')).find(x => x.dun_id === dunId); if (!c) return false;
    const i = c.chapter_id, cfg = K.DH.getDunCfg(dunId), bag = cfg && cfg.monster_bag_id && cfg.monster_bag_id[0];
    const f = kit.fight(kit.mobs(bag, K.clamp(0.7 + i * 0.022, 0.7, 1.5), { hpMul: 1.15 }), (cfg && cfg.scene) || 'bg_101', { report_type: 1, dun_type: 31 });
    const first = f.win && i === st.cur && !st.all;
    if (first) { if (i >= last()) st.all = 1; else st.cur = i + 1; }
    kit.reward(f.id, { dun_type: 31, dun_id: dunId, items: f.win ? K.items(first ? c.pass_reward : [[1, 50000]]) : [], win: f.win });
    send(10002, Object.assign(f.script, { dun_id: dunId, battle_type: type || 1 }));
    push(send); return true;
  }
  return { handlers: H, bump, battle, info, login, st, dump: () => st, load: d => Object.assign(st, d || {}), pushInit: push };
}
module.exports = { make };
