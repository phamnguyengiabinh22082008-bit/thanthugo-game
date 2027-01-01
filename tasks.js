// Thần Thú GO – E1: Điểm danh (4301–4304), nhiệm vụ ngày (4361–4364), quà online (6020–6021), nhiệm vụ phiêu lưu (6030–6035), giftcode cục bộ (giftcode.json).
const C = require('./cfg');
const now = () => Math.floor(Date.now() / 1000);
const ONLINE_REWARDS = [
  { id: 1, sec: 60, item: [1, 50000] },
  { id: 2, sec: 180, item: [2, 200] },
  { id: 3, sec: 300, item: [10006, 2] },
  { id: 4, sec: 600, item: [10153, 2] },
  { id: 5, sec: 1200, item: [13002, 1] },
];
const SCORE_MILESTONES = [
  { index: 1, score: 20, items: [[1, 50000], [10007, 2]] },
  { index: 2, score: 40, items: [[2, 100], [27, 10000]] },
  { index: 3, score: 60, items: [[2, 150], [10006, 1]] },
  { index: 4, score: 80, items: [[2, 200], [10153, 1]] },
  { index: 5, score: 100, items: [[2, 500], [13002, 1]] },
];

function make(ctx) { // ctx: { BAG }
  const { BAG } = ctx;
  const signTbl = () => C.get('sign_json');
  const taskTbl = () => C.get('daily_task_basic_json');
  const startTime = now();
  let signTurn = 1, signDay = 1, signList = {}, signBonus = new Set(), lastSignDate = '';
  let taskProg = {}, taskDone = new Set(), scoreDone = new Set(), taskDay = '';
  let onlineDone = new Set();
  let missions = [], missionNext = 1, freeRefresh = 5;
  let codesUsed = {};

  const today = () => new Date().toISOString().slice(0, 10);
  function checkDay() {
    const d = today();
    if (taskDay !== d) { taskDay = d; taskProg = {}; taskDone.clear(); scoreDone.clear(); }
  }
  function genMissions() { // 6 nhiệm vụ như bản 2024, phần thưởng xem misc24.js. Nhiệm vụ đang chạy thì giữ lại
    const run = missions.filter(m => m.end_time > 0), l = require('./misc24').genMissions(missionNext, Math.max(0, 6 - run.length));
    missionNext += l.length; missions = run.concat(l); if (missions.length) return;
    missions = [
      { id: missionNext++, star: 3, hero_star: 5, career_list: [], hero_num: 1, cost: [], reward: [[1, 100000], [2, 100]], cost_time: 60, hero_uid_list: [], end_time: 0 },
      { id: missionNext++, star: 4, hero_star: 5, career_list: [], hero_num: 2, cost: [], reward: [[2, 200], [10006, 1]], cost_time: 120, hero_uid_list: [], end_time: 0 },
      { id: missionNext++, star: 5, hero_star: 5, career_list: [], hero_num: 2, cost: [], reward: [[10056, 500], [10153, 1]], cost_time: 180, hero_uid_list: [], end_time: 0 },
    ];
  }
  genMissions();

  const dailyScore = () => {
    const tbl = taskTbl();
    let s = 0;
    taskDone.forEach(id => { s += (tbl[id] && tbl[id].score) || 0; });
    return s;
  };
  const dailyListMsg = () => {
    checkDay();
    const tbl = taskTbl(), sc = dailyScore();
    return {
      score: sc,
      score_reward_list: SCORE_MILESTONES.map(m => ({
        index: m.index, score: m.score,
        items: m.items.map(([id, num]) => ({ id, num })),
        status: scoreDone.has(m.index) ? 2 : (sc >= m.score ? 1 : 0),
      })),
      daily_task_list: Object.values(tbl).map(t => {
        const fin = taskProg[t.id] || 0, need = t.value || 1;
        // Cho phép nhận luôn để test mượt offline nếu muốn? Không, tự cộng tiến độ thật + hỗ trợ nhận khi đủ.
        const st = taskDone.has(t.id) ? 2 : (fin >= need ? 1 : 0);
        return { task_id: t.id, finish_num: fin, need_num: need, status: st };
      }),
    };
  };
  function addTaskProgress(target, num) {
    checkDay();
    const tbl = taskTbl();
    Object.values(tbl).forEach(t => {
      if ((t.target === target || target === '*') && !((taskProg[t.id] || 0) >= (t.value || 1))) { taskProg[t.id] = Math.min(t.value || 1, (taskProg[t.id] || 0) + (num || 1)); moved = true; }
    });
  }
  // Đếm tiến độ nhiệm vụ ngày: gói nào thành công thì tính cho nhiệm vụ nào. Ải: hai số đầu của dun_id là loại (6 Tháp Pokemon, 8 Phụ Bản EXP)
  const dt = id => Math.floor((+id || 0) / 100000);
  const DAY = {
    10006: () => [['exp_draw', 1]], 10061: () => [['quick_afk', 1]], 10008: () => [['quick_afk', 1]], 12003: () => [['arena', 1]], 6031: () => [['mission_task', 1]],
    5003: () => [['hero_lev', 1]], 4252: r => [['shop_buy', +r.num || 1]], 8016: () => [['guild_donate', 1]], 6054: () => [['pet_home_num', 1]],
    4332: r => (+r.chest_type === 2 ? [['{chest,2}', +r.type === 2 || +r.num_type === 2 ? 10 : 1]] : []),
    10002: r => [['dun_num', 1]].concat(dt(r.dun_id) === 6 ? [['tower_pk', 1]] : dt(r.dun_id) === 8 ? [['{daily_dun_a,8}', 1]] : []),
    10051: r => (dt(r.dun_id) === 8 ? [['{daily_dun_a,8}', 1]] : []),
  };
  let moved = false; // có tiến độ mới, chờ gửi cho client
  const spy = (op, r, send) => { const f = DAY[op]; if (!f || typeof send !== 'function') return send; let once = 0; return (o, x) => { send(o, x); if (!once && +o === +op && x && !x.result) { once = 1; f(r || {}).forEach(([t, n]) => addTaskProgress(t, n)); flushDay(send); } }; };
  const flushDay = send => { if (moved && send) { moved = false; send(4361, dailyListMsg()); } };
  const _take = BAG.takeItems; // nhiệm vụ "tiêu 3000 Kim Cương"
  BAG.takeItems = (l, send) => { const x = _take(l, send); if (x && x.ok) { (l || []).forEach(i => { if ((Array.isArray(i) ? +i[0] : +i.id) === 2) addTaskProgress('{item_cost,2}', Array.isArray(i) ? +i[1] : +i.num); }); } return x; };
  const signInfo = () => ({
    turn: signTurn, nth_day: signDay,
    sign_list: Object.keys(signList).map(d => ({ day: +d, draw_num: signList[d] })),
    double_list: [], bonus_list: [...signBonus],
  });
  const missionMsg = m => ({
    id: m.id, star: m.star, hero_star: m.hero_star, career_list: m.career_list,
    hero_num: m.hero_num, cost: m.cost.map(([id, num]) => ({ id, num })),
    reward: m.reward.map(([id, num]) => ({ id, num })),
    cost_time: m.cost_time, hero_uid_list: m.hero_uid_list, end_time: m.end_time,
  });
  const missionInfo = () => ({
    task_list: missions.map(missionMsg),
    refresh_cost: [{ id: 2, num: 20 }], remain_free_num: freeRefresh,
    speed_cost: [{ id: 2, num: 50 }], free_speed_second: 60,
  });

  function loadGiftCfg() {
    try { delete require.cache[require.resolve('./giftcode.json')]; return require('./giftcode.json'); } catch { return { codes: {} }; }
  }
  function redeemGiftcode(rawCode, send) {
    const code = String(rawCode || '').trim().toUpperCase();
    const cfg = loadGiftCfg(), entry = (cfg.codes || {})[code];
    if (!entry) return { ok: false, code: 1, msg: 'Mã không tồn tại' };
    const used = codesUsed[code] || 0, mx = entry.maxUse || 1;
    if (used >= mx) return { ok: false, code: 2, msg: 'Mã đã hết lượt dùng' };
    codesUsed[code] = used + 1;
    const rw = (entry.rewards || []).map(([id, num]) => ({ id: +id, num: +num }));
    BAG.giveItems(rw, send);
    return { ok: true, code: 0, msg: 'Nhận thưởng thành công', rewards: rw };
  }

  const H = {
    4301: (r, send) => send(4301, signInfo()),
    4302: (r, send) => {
      const d = today();
      if (lastSignDate === d) return send(4302, { result: 1, nth_day: signDay });
      const row = (signTbl()[signTurn] || signTbl()[1] || {})[signDay];
      lastSignDate = d; signList[signDay] = 1;
      if (row && Array.isArray(row.item_list)) BAG.giveItems(row.item_list.map(([id, num]) => ({ id: +id, num: +num })), send);
      const curDay = signDay;
      signDay = signDay >= 30 ? 1 : signDay + 1;
      send(4302, { result: 0, nth_day: curDay });
      send(4301, signInfo());
    },
    4304: (r, send) => {
      const nd = +r.nth_day;
      if (signBonus.has(nd)) return send(4304, { result: 1, nth_day: nd });
      signBonus.add(nd);
      BAG.giveItems([[2, 200], [10006, 2]], send);
      send(4304, { result: 0, nth_day: nd });
      send(4301, signInfo());
    },
    4361: (r, send) => send(4361, dailyListMsg()),
    4364: (r, send) => {
      checkDay();
      const id = +r.task_id, t = taskTbl()[id];
      if (!t) return send(4364, { result: 1, task_id: id });
      if (taskDone.has(id)) return send(4364, { result: 2, task_id: id });
      if ((taskProg[id] || 0) < (t.value || 1)) return send(4364, { result: 3, task_id: id });
      taskDone.add(id);
      if (Array.isArray(t.award)) BAG.giveItems(t.award.map(([i, n]) => ({ id: +i, num: +n })), send);
      send(4364, { result: 0, task_id: id });
      send(4361, dailyListMsg());
    },
    4363: (r, send) => {
      checkDay();
      const idx = +r.index, m = SCORE_MILESTONES.find(x => x.index === idx);
      if (!m || scoreDone.has(idx) || dailyScore() < m.score) return send(4363, { result: 1, index: idx });
      scoreDone.add(idx);
      BAG.giveItems(m.items.map(([i, n]) => ({ id: +i, num: +n })), send);
      send(4363, { result: 0, index: idx });
      send(4361, dailyListMsg());
    },
    6020: (r, send) => send(6020, {
      start_time: startTime,
      reward_items: ONLINE_REWARDS.map(x => ({
        id: x.id, reward_info: { type: 1, id: x.item[0], num: x.item[1] },
        status: onlineDone.has(x.id) ? 2 : (now() - startTime >= x.sec ? 1 : 0),
        online_time: x.sec,
      })),
    }),
    6021: (r, send) => {
      const id = +r.id, x = ONLINE_REWARDS.find(o => o.id === id);
      if (!x || onlineDone.has(id)) return send(6021, { result: 1, id, rewards: [] });
      if (now() - startTime < x.sec) return send(6021, { result: 2, id, rewards: [] });
      onlineDone.add(id);
      BAG.giveItems([{ id: x.item[0], num: x.item[1] }], send);
      send(6021, { result: 0, id, rewards: [{ type: 1, id: x.item[0], num: x.item[1] }] });
    },
    6030: (r, send) => send(6030, missionInfo()),
    6031: (r, send) => {
      const m = missions.find(x => x.id === +r.id);
      if (!m || m.end_time > 0) return send(6031, { result: 1, mission_task_info: m ? missionMsg(m) : {} });
      m.hero_uid_list = (r.uid_list || []).slice(0, m.hero_num);
      m.end_time = now() + m.cost_time;
      send(6031, { result: 0, mission_task_info: missionMsg(m) });
    },
    6032: (r, send) => {
      const i = missions.findIndex(x => x.id === +r.id), m = missions[i];
      if (!m || !m.end_time || now() < m.end_time) return send(6032, { result: 1, id: +r.id, items: [] });
      BAG.giveItems(m.reward.map(([id, num]) => ({ id, num })), send);
      missions.splice(i, 1);
      send(6032, { result: 0, id: m.id, items: m.reward.map(([id, num]) => ({ id, num })) });
    },
    6033: (r, send) => {
      if (freeRefresh > 0) freeRefresh--;
      else if (!BAG.takeItems([[2, 20]], send).ok) return send(6033, { result: 1 });
      genMissions();
      send(6033, { result: 0 });
      send(6030, missionInfo());
    },
    6034: (r, send) => {
      const m = missions.find(x => x.id === +r.id);
      if (!m || !m.end_time) return send(6034, { result: 1, mission_task_info: {} });
      m.end_time = now();
      send(6034, { result: 0, mission_task_info: missionMsg(m) });
    },
    6035: (r, send) => {
      const done = [], items = [];
      for (let i = missions.length - 1; i >= 0; i--) {
        const m = missions[i];
        if (m.end_time && now() >= m.end_time) {
          done.push(m.id);
          m.reward.forEach(([id, num]) => items.push({ id, num }));
          missions.splice(i, 1);
        }
      }
      if (items.length) BAG.giveItems(items, send);
      send(6035, { result: done.length ? 0 : 1, id: done, items });
    },
  };
  const dump = () => ({ v: 1, signTurn, signDay, signList, signBonus: [...signBonus], lastSignDate, taskProg, taskDone: [...taskDone], scoreDone: [...scoreDone], taskDay, onlineDone: [...onlineDone], missions, missionNext, freeRefresh, codesUsed });
  const load = d => {
    if (!d) return;
    signTurn = d.signTurn || 1; signDay = d.signDay || 1; signList = d.signList || {};
    (d.signBonus || []).forEach(x => signBonus.add(+x)); lastSignDate = d.lastSignDate || '';
    taskProg = d.taskProg || {}; (d.taskDone || []).forEach(x => taskDone.add(+x));
    (d.scoreDone || []).forEach(x => scoreDone.add(+x)); taskDay = d.taskDay || '';
    (d.onlineDone || []).forEach(x => onlineDone.add(+x));
    if (Array.isArray(d.missions) && d.missions.length) missions = d.missions;
    missionNext = d.missionNext || missionNext; freeRefresh = d.freeRefresh !== undefined ? d.freeRefresh : 5;
    codesUsed = d.codesUsed || {};
  };
  return { handlers: H, spyOps: DAY, spy, flushDay, addTaskProgress, redeemGiftcode, dump, load, dailyListMsg, signInfo, missionInfo };
}
module.exports = { make };
