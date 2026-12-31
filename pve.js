// Thần Thú GO – Hệ thống Phó Bản PVE Toàn Diện (chuẩn config gốc):
// - Điều phối chiến đấu 10002 & nhận thưởng 15010 theo đúng dun_type (1, 4, 5, 6, 7, 8, 9, 10, 11, 29, 30, 31, 33)
// - Xem đội hình quái trước trận (10990) cho toàn bộ 6.869 ải trong dun_basic_json
// - Tháp Vô Tận (10020–10022, 10101): 850 tầng dun_tower_json + rương thành tựu + quét tầng
// - Tháp Hệ 3 Hệ (10131–10139): Tháp Nước (21), Tháp Lửa (22), Tháp Cỏ (23) + thành tựu + BXH bot + mua lượt
// - Phó Bản Hằng Ngày (10050–10053): 4 loại thật (4=Vàng, 5=Ngoại trang, 8=EXP/Đột phá, 9=Mảnh Mewtwo) + chấm điểm dun_score_reward_json
// - Đạo Quán / Gym (10030–10032): 42 Đạo quán (700101..704203) + kỹ năng hỗ trợ + rương khu vực
// - Tứ Thiên Vương (10040–10043): 5 vùng × 4 Thiên Vương (1000101..1000120) + rương + làm mới
// - Quán Quân (10010–10013): 15 Quán quân + 60 nhiệm vụ dun_champion_task_json + quà kim cương hằng ngày
// - Cột Trụ Trời / Sky Pillar (10171–10175): 180 chương × 10 tầng + chấm 3 sao thật + rương sao + quét
// - Con Đường Quán Quân (10181–10189): 60 chương + tiến độ + danh nhân đường (bot) + like + kim cương huy hiệu ngày
// - Tích hợp Rừng Sương Mù, Địa Lao, Hang Cuối (pve_roguelike.js) & Thí Luyện Thần Thánh (pve_celestica.js)
const C = require('./cfg');
const TB = require('./battle_tables.json');
const DH = require('./dun_helper');
const ROGUE = require('./pve_roguelike');
const CELESTICA = require('./pve_celestica');

const CFG = {
  towerSweepReward: [[1, 50000], [27, 20000], [10056, 300]],
  dailySweepReward: [[1, 80000], [2, 100], [10012, 500]],
  raceTowerSweepReward: [[1, 60000], [10143, 5], [51, 100]],
  gymAreaReward: [[2, 500], [10006, 3]],
  eliteFourReward: [[2, 800], [13002, 1]],
  celesticaSeason: 1,
};
try { Object.assign(CFG, require('./pve.json')); } catch (e) { console.log('pve.json lỗi:', e.message); }

const now = () => Math.floor(Date.now() / 1000);
const toItems = l => (l || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] } : { id: +x.id, num: +x.num });
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function make(ctx) { // ctx: { role, BAG, B, myTeam, lineup, heroOf, heroes, PVP, getStage, getCurDun, getGuildName }
  const { role, BAG, B } = ctx;
  // Lưu phần thưởng chờ của trận PVE gần nhất (battleId -> { dun_type, dun_id, items, spe_list, win, skipGive })
  const pendingRewards = new Map();
  function registerBattleReward(battleId, rec) {
    if (!battleId) return;
    pendingRewards.set(battleId, rec);
    if (pendingRewards.size > 40) pendingRewards.delete(pendingRewards.keys().next().value);
  }
  const rogue = ROGUE.make(Object.assign({}, ctx, { registerBattleReward }));
  const celestica = CELESTICA.make(ctx);

  const st = {
    day: '',
    // Tháp Vô Tận (dun_type 6, 600001..600850)
    towerFinish: 0,
    towerSweep: 10,
    towerScore: 0,
    towerAwards: [],
    // Tháp Hệ 3 Hệ (21=Nước, 22=Lửa, 23=Cỏ)
    raceTowerPk: 0,        // số lượt ĐÃ dùng trong ngày (Client tính: maxVip + buy - pk_num)
    raceTowerBuy: 0,
    raceFloors: { 21: 1, 22: 1, 23: 1 }, // tầng đang chờ vượt (1..150)
    raceAchDrawn: [],
    // Phó Bản Hằng Ngày (dun_type 4, 5, 8, 9)
    dailyRemain: { 4: 3, 5: 3, 8: 3, 9: 3 },
    dailyBuy: { 4: 0, 5: 0, 8: 0, 9: 0 },
    dailyScores: {},       // dunId -> maxScore (0..5)
    dailyScoreDrawn: {},   // dunId -> [scoreIds]
    dailyLastTime: {},
    // Đạo Quán / Gym (dun_type 7, 700101..704203)
    taoistDun: 0,
    taoistSkill: 0,
    taoistRewards: [],
    // Tứ Thiên Vương (dun_type 10, 1000101..1000120)
    eliteAreas: { 1: { status: 1, finish_id: 0 }, 2: { status: 0, finish_id: 0 }, 3: { status: 0, finish_id: 0 }, 4: { status: 0, finish_id: 0 }, 5: { status: 0, finish_id: 0 } },
    eliteRewards: [],
    eliteMaxArea: 1,
    eliteMaxDun: 0,
    // Quán Quân (dun_type 11, 1100101..1100115)
    champPassed: [],       // area_ids đã đánh thắng boss
    champTasksDrawn: [],   // task_ids đã nhận
    champDayGiftDrawn: 0,
    // Cột Trụ Trời / Sky Pillar (dun_type 29, 2900101..)
    spLayers: {},          // chapter -> { dunId -> { dun_id, star, star_list } }
    spRewards: {},         // chapter -> [index]
    spRecoverTime: now() + 3600,
    // Con Đường Quán Quân / Champion Road (dun_type 30, 3000101..3000160)
    crCurChapter: 1,
    crPassed: [],          // chapter_ids đã thắng boss
    crTasksDrawn: [],      // task_ids đã nhận (chapterId * 10 + idx)
    crRewardsDrawn: {},    // chapterId -> [1,2,3]
    crLiked: {},           // chapterId -> [roleIds]
    crDayRed: 1,
  };

  // (pendingRewards đã khởi tạo phía trên để truyền registerBattleReward vào rogue)

  function checkDayReset() {
    const d = new Date().toISOString().slice(0, 10);
    if (st.day !== d) {
      st.day = d;
      st.towerSweep = 10;
      st.raceTowerPk = 0;
      st.raceTowerBuy = 0;
      st.dailyRemain = { 4: 3, 5: 3, 8: 3, 9: 3 };
      st.dailyBuy = { 4: 0, 5: 0, 8: 0, 9: 0 };
      st.champDayGiftDrawn = 0;
      st.crDayRed = 1;
    }
  }

  // =========================================================================
  // HELPERS CHO TỪNG CHẾ ĐỘ PVE
  // =========================================================================

  // Gói 10020 đời 2024: tiến độ tách theo độ khó (1 thường, 2 khó)
  const towerMsg = () => ({ finish_id: st.towerFinish, difficulty_list: [{ difficutly: 1, finish_id: st.towerFinish }, { difficutly: 2, finish_id: st.towerHard || 0 }], is_pass: 0,
    sweep_num: clamp(st.towerSweep, 0, 255), score: st.towerScore, award_id_list: st.towerAwards });
  // --- 1. Tháp Vô Tận (dun_tower_json) ---
  let TOWER_LIST_CACHE = null;
  function getTowerList() {
    if (TOWER_LIST_CACHE) return TOWER_LIST_CACHE;
    const tbl = C.get('dun_tower_json') || {};
    TOWER_LIST_CACHE = Object.keys(tbl)
      .filter(k => Array.isArray(tbl[k]))
      .map(k => ({
        dun_stage: tbl[k][0] || 1,
        hero_weapon: tbl[k][1] || 0,
        dun_id: tbl[k][2] || +k,
        win_score: tbl[k][3] || 10,
        stone_stage: tbl[k][4] || 0,
        monster_display: tbl[k][5] || '',
        achieve_reward: Array.isArray(tbl[k][6]) ? tbl[k][6] : null,
        dun_floor: tbl[k][7] || 1,
        sweep_score: tbl[k][8] || 5,
      }))
      .sort((a, b) => a.dun_id - b.dun_id);
    return TOWER_LIST_CACHE;
  }

  function simpleTowerPayload() {
    const list = getTowerList();
    const curIdx = st.towerFinish ? Math.max(0, list.findIndex(x => x.dun_id === st.towerFinish)) : 0;
    const start = Math.max(0, curIdx - 5);
    const slice = list.slice(start, start + 25);
    const dun_list = slice.map(t => {
      const dCfg = DH.getDunCfg(t.dun_id);
      const bag = dCfg && dCfg.monster_bag_id[0] ? DH.getMonsterBag(dCfg.monster_bag_id[0]) : null;
      const firstHeroId = bag && bag.slots[0] ? bag.slots[0].hero_id : 101;
      const cardId = DH.pickCardForHero(firstHeroId, dCfg ? dCfg.dun_level : t.dun_floor * 2, false);
      const rew = (dCfg && (dCfg.base_display || dCfg.first_display)) || [[1, 6000 * t.dun_floor], [27, 2000 * t.dun_floor], [20601, 15 + t.dun_floor]];
      return {
        dun_id: t.dun_id,
        index_num: t.dun_floor,
        name: (dCfg && dCfg.dun_name) || ('Tầng ' + t.dun_floor),
        is_pass: st.towerFinish >= t.dun_id ? 1 : 0,
        monster_id: cardId,
        power: (bag && bag.total_power) || (t.dun_floor * 50000),
        lev: (dCfg && dCfg.dun_level) || Math.min(500, t.dun_floor * 3),
        reward_list: toItems(rew),
      };
    });
    const simple_tower_chest_list = list
      .filter(t => t.achieve_reward)
      .slice(0, 40)
      .map(t => ({
        dun_id: t.dun_id,
        index_num: t.dun_floor,
        status: st.towerAwards.includes(t.dun_id) ? 2 : (st.towerFinish >= t.dun_id ? 1 : 0),
      }));
    return { dun_list, simple_tower_chest_list };
  }

  // --- 2. Tháp Hệ 3 Hệ (21=Nước, 22=Lửa, 23=Cỏ) ---
  const RACE_TOWERS = [
    { type: 21, name: 'Tháp Nước', races: [1, 4, 5], cards: [1250315, 1340315, 1410315, 1650315, 1710315, 1520315] },
    { type: 22, name: 'Tháp Lửa', races: [2, 4, 5], cards: [1460315, 1440315, 1580315, 1740315, 1380315, 1200315] },
    { type: 23, name: 'Tháp Cỏ', races: [3, 4, 5], cards: [1420315, 1450315, 1590315, 1730315, 1370315, 1170315] },
  ];
  const RACE_ACH_LIST = [
    { index: 1, floor: 5, reward: [[2, 300], [10006, 2], [10143, 15]], desc: 'Vượt tầng 5 Tháp Hệ bất kỳ' },
    { index: 2, floor: 10, reward: [[2, 500], [10006, 3], [10144, 20]], desc: 'Vượt tầng 10 Tháp Hệ bất kỳ' },
    { index: 3, floor: 20, reward: [[2, 800], [10006, 5], [13002, 1]], desc: 'Vượt tầng 20 Tháp Hệ bất kỳ' },
    { index: 4, floor: 35, reward: [[2, 1200], [10103, 15], [13002, 2]], desc: 'Vượt tầng 35 Tháp Hệ bất kỳ' },
    { index: 5, floor: 50, reward: [[2, 2000], [10103, 30], [10153, 5]], desc: 'Vượt tầng 50 Tháp Hệ bất kỳ' },
    { index: 6, floor: 80, reward: [[2, 3000], [10103, 50], [10153, 10]], desc: 'Vượt tầng 80 Tháp Hệ bất kỳ' },
    { index: 7, floor: 100, reward: [[2, 5000], [10103, 80], [10153, 15]], desc: 'Vượt tầng 100 Tháp Hệ bất kỳ' },
  ];
  const RACE_BUY_INFO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ num: n, gold: 50 + (n - 1) * 25 }));

  function buildRaceTowerInfo(rt) {
    const fl = clamp(st.raceFloors[rt.type] || 1, 1, 150);
    const validCards = rt.cards.filter(c => TB.cards[c]);
    const pool = validCards.length ? validCards : (TB.okcards || [1010105]);
    const mainCard = pool[(fl - 1) % pool.length];
    const lev = Math.min(500, 60 + fl * 4);
    const monster_list = [];
    for (let i = 0; i < 6; i++) {
      monster_list.push({ card_id: pool[(fl + i) % pool.length], lev });
    }
    const reward_list = [
      { id: 1, num: 40000 + fl * 5000 },
      { id: 27, num: 15000 + fl * 2000 },
      { id: 20601, num: 50 + fl * 10 },
      { id: 10143 + (rt.type - 21), num: 5 + Math.floor(fl / 5) },
    ];
    return {
      type: rt.type,
      floor: fl,
      name: `${rt.name} Tầng ${fl}`,
      monster_card_id: mainCard,
      status: fl >= 150 ? 1 : 0, // 0=đang đánh tầng này, 1=đã max
      monster_list,
      reward_list,
    };
  }

  function raceTowerPayload() {
    checkDayReset();
    return {
      pk_num: st.raceTowerPk,
      buy_num: st.raceTowerBuy,
      race_tower_list: RACE_TOWERS.map(buildRaceTowerInfo),
      ach_list: RACE_ACH_LIST.map(a => ({
        index: a.index,
        floor: a.floor,
        reward: toItems(a.reward),
        status: st.raceAchDrawn.includes(a.index) ? 1 : 0, // client tự đổi 1->2 (đã nhận) và 0->1 khi đạt floor!
        desc: a.desc,
      })),
    };
  }

  // --- 3. Phó Bản Hằng Ngày (4=Vàng, 5=Ngoại trang, 8=EXP, 9=Mảnh Mewtwo) ---
  const DAILY_TYPES = [4, 5, 8, 9];
  function buildDailyTypeInfo(dunType) {
    checkDayReset();
    const ids = DH.getDunListByType(dunType);
    const dun_list = ids.map(did => ({
      dun_id: did,
      score: st.dailyScores[did] || 0,
      score_reward_list: st.dailyScoreDrawn[did] || [],
    }));
    const bought = st.dailyBuy[dunType] || 0;
    return {
      dun_type: dunType,
      battle_remain_num: st.dailyRemain[dunType] !== undefined ? st.dailyRemain[dunType] : 3,
      dun_list,
      last_battle_time: st.dailyLastTime[dunType] || 0,
      battle_buy_num: bought,
      buy_price: [{ id: 2, num: 50 + bought * 50 }],
    };
  }

  // --- 4. Tứ Thiên Vương (10040–10043) ---
  function buildEliteFourList() {
    const areaTbl = C.get('dun_gymchallenge_arena_json') || {};
    const ids = Object.keys(areaTbl).map(Number).filter(n => n > 0).sort((a, b) => a - b);
    return (ids.length ? ids : [1, 2, 3, 4, 5]).map(aid => {
      const cur = st.eliteAreas[aid] || { status: aid === 1 ? 1 : 0, finish_id: 0 };
      return { area_id: aid, status: cur.status, finish_id: cur.finish_id };
    });
  }

  // --- 5. Quán Quân (10010–10013) ---
  function evalChampionTask(taskCfg) {
    const target = String(taskCfg.task_target || '');
    const need = Math.max(1, +taskCfg.task_value || 1);
    let cur = need; // offline sandbox có đầy đủ tướng & tài nguyên nên hầu hết nhiệm vụ đạt ngay để mở khóa test!
    if (target === 'lev') cur = Math.min(need, role.lev || 200);
    else if (target === 'dun') cur = (ctx.getCurDun ? ctx.getCurDun() : 100110) >= need ? need : (ctx.getStage ? ctx.getStage() : 1);
    return { cur: Math.max(need, cur), need };
  }

  function buildChampionList() {
    const chTbl = C.get('dun_champion_json') || {};
    const taskTbl = C.get('dun_champion_task_json') || {};
    return Object.keys(chTbl).map(Number).filter(n => n > 0).sort((a, b) => a - b).map(aid => {
      const ch = chTbl[aid];
      const tIds = Array.isArray(ch.task_list) ? ch.task_list : [];
      const task_list = tIds.map(tid => {
        const tc = taskTbl[tid] || { task_value: 1 };
        const { cur, need } = evalChampionTask(tc);
        const drawn = st.champTasksDrawn.includes(tid);
        return {
          id: tid,
          finish_num: cur,
          need_num: need,
          status: drawn ? 2 : (cur >= need ? 1 : 0),
        };
      });
      const passed = st.champPassed.includes(aid);
      const prevPassed = aid === 1 || st.champPassed.includes(aid - 1);
      const allTasksOk = task_list.every(t => t.status >= 1);
      const status = passed ? 2 : (prevPassed && allTasksOk ? 1 : 0);
      return { area_id: aid, status, task_list };
    });
  }

  function championDayGiftItems() {
    const chTbl = C.get('dun_champion_json') || {};
    const sum = {};
    const areas = st.champPassed.length ? st.champPassed : [1];
    areas.forEach(aid => {
      const ch = chTbl[aid];
      if (ch && Array.isArray(ch.day_gift)) {
        ch.day_gift.forEach(([id, num]) => { sum[id] = (sum[id] || 0) + num; });
      }
    });
    const out = Object.keys(sum).map(k => ({ id: +k, num: sum[k] }));
    return out.length ? out : [{ id: 2, num: 50 }];
  }

  // --- 6. Cột Trụ Trời / Sky Pillar (10171–10175) ---
  function findSkyPillarLayer(dunId) {
    const tbl = C.get('dun_sky_pillar_layer_rewards_json') || {};
    for (const [chKey, layers] of Object.entries(tbl)) {
      if (!layers || typeof layers !== 'object') continue;
      for (const row of Object.values(layers)) {
        if (Array.isArray(row) && +row[2] === +dunId) {
          return {
            chapter: row[0] || +chKey,
            layer: row[1] || 1,
            dun_id: row[2] || +dunId,
            sweep_reward: Array.isArray(row[3]) ? row[3] : [[10056, 5000]],
            pass_reward: Array.isArray(row[4]) ? row[4] : [[10056, 10000]],
            star_conds: Array.isArray(row[5]) ? row[5] : [[1, 0], [2, 2], [4, 10]],
          };
        }
      }
    }
    return null;
  }

  function buildSkyPillarChapters() {
    const chSet = new Set([1, ...Object.keys(st.spLayers).map(Number)]);
    const maxCh = Math.max(...chSet);
    // Nếu đã vượt hết 10 tầng của chương maxCh -> mở sẵn chương tiếp theo
    const maxLayers = Object.keys(st.spLayers[maxCh] || {}).length;
    if (maxLayers >= 10 && maxCh < 180) chSet.add(maxCh + 1);
    return [...chSet].sort((a, b) => a - b).map(ch => ({
      chapter: ch,
      rewards: st.spRewards[ch] || [],
      layers: Object.values(st.spLayers[ch] || {}).sort((a, b) => a.dun_id - b.dun_id),
    }));
  }

  // --- 7. Con Đường Quán Quân / Champion Road (10181–10189) ---
  function buildCrChapterInfo(chId) {
    const passed = st.crPassed.includes(chId);
    const progTbl = (C.get('champion_road_chapter_progress_json') || {})[chId] || {};
    const tasks = [
      { idx: 1, desc: 'Tăng lực chiến đội hình đạt mốc yêu cầu', target: 1, val: 1, prog: 30, redirect: 'hero_entrance' },
      { idx: 2, desc: 'Hoàn thành huấn luyện đội hình 6 Pokémon', target: 6, val: Math.min(6, ctx.lineup().length), prog: 30, redirect: 'lineup' },
      { idx: 3, desc: 'Thách đấu thủ lĩnh Đạo Quán chương ' + chId, target: 1, val: passed ? 1 : 0, prog: 40, redirect: '' },
    ];
    let progress = 0;
    const task_list = tasks.map(t => {
      const tid = chId * 10 + t.idx;
      const drawn = st.crTasksDrawn.includes(tid);
      const done = t.val >= t.target;
      if (drawn) progress += t.prog;
      return {
        group_id: chId,
        id: tid,
        cur_value: t.val,
        target_value: t.target,
        progress_get: t.prog,
        desc: t.desc,
        status: drawn ? 2 : (done ? 1 : 0),
        redirect: t.redirect,
      };
    });
    if (passed) progress = Math.max(progress, 100);
    const drawnRews = st.crRewardsDrawn[chId] || [];
    const reward_list = [1, 2, 3].map(idx => {
      const req = (progTbl[idx] && progTbl[idx].target_progress) || (idx === 1 ? 30 : (idx === 2 ? 60 : 100));
      return {
        index: idx,
        status: drawnRews.includes(idx) ? 2 : (progress >= req ? 1 : 0),
      };
    });
    return {
      id: chId,
      progress: Math.min(100, progress),
      status: passed ? 2 : (chId <= st.crCurChapter ? 1 : 0),
      task_list,
      reward_list,
    };
  }

  function buildCrChapterList() {
    const maxShow = clamp(Math.max(st.crCurChapter + 2, 5), 1, 60);
    const out = [];
    for (let i = 1; i <= maxShow; i++) out.push(buildCrChapterInfo(i));
    return out;
  }

  // =========================================================================
  // UNIVERSAL BATTLE DISPATCHER CHO 10002 & 15010 (MỌI dun_type !== 1)
  // =========================================================================
  function handleDunBattle(dunId, battleType, send) {
    const dCfg = DH.getDunCfg(dunId);
    const dunType = dCfg ? dCfg.dun_type : 0;
    if (!dunType || dunType === 1) return false; // ải chính tuyến để handlers.js & afk.js xử lý

    checkDayReset();
    const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
    const myUnits = ctx.myTeam();

    // Tính độ khó hợp lý theo loại phó bản & cấp tầng
    let scaleFactor = 0.62;
    let hpMul = 1;
    if (dunType === 4 || dunType === 5 || dunType === 8 || dunType === 9) {
      const tier = (dunId % 100) || 1;
      scaleFactor = clamp(0.35 + (tier - 1) * 0.14, 0.35, 0.92);
    } else if (dunType === 6) {
      const hard = dunId > 610000, fl = dunId - (hard ? 610000 : 600000);
      scaleFactor = hard ? clamp(0.9 + fl * 0.004, 0.9, 2.4) : clamp(0.35 + fl * 0.008, 0.35, 1.35);
    } else if (dunType === 7) {
      const gymNum = Math.floor((dunId - 700000) / 100);
      scaleFactor = clamp(0.38 + gymNum * 0.018, 0.38, 1.2);
      // Nếu đã mua kỹ năng hỗ trợ Đạo Quán (10031), buff +20% công/máu cho đội mình!
      if (st.taoistSkill) {
        myUnits.forEach(u => {
          u.attr = Object.assign({}, u.attr, {
            1: Math.round((u.attr[1] || 200000) * 1.2),
            2: Math.round((u.attr[2] || 30000) * 1.2),
            35: Math.round((u.attr[35] || 30000) * 1.2),
          });
        });
      }
    } else if (dunType === 10) {
      const efIdx = (dunId - 1000100) || 1;
      scaleFactor = clamp(0.48 + efIdx * 0.03, 0.48, 1.15);
    } else if (dunType === 11) {
      const chIdx = (dunId - 1100100) || 1;
      scaleFactor = clamp(0.5 + chIdx * 0.04, 0.5, 1.2);
    } else if (dunType === 29) {
      const spInfo = findSkyPillarLayer(dunId);
      const ch = spInfo ? spInfo.chapter : 1;
      const ly = spInfo ? spInfo.layer : 1;
      scaleFactor = clamp(0.4 + (ch - 1) * 0.03 + (ly - 1) * 0.015, 0.4, 1.25);
    } else if (dunType === 30 || dunType === 31) {
      const chIdx = (dunId % 100) || 1;
      scaleFactor = clamp(0.45 + chIdx * 0.02, 0.45, 1.15);
    } else if (dunType === 12) {
      scaleFactor = 0.85; hpMul = 2.5;
    }

    const { units: enemyUnits } = DH.buildDunFormation(dunId, baseHeroes, { scaleFactor, hpMul });
    const sim = B.simulate(myUnits, enemyUnits);
    const bg = (dCfg && dCfg.scene) || 'bg_101';
    const script = B.buildScript(sim, bg, { report_type: 1, dun_type: dunType });
    script.dun_id = dunId;
    script.battle_type = battleType || 1;
    const battleId = script.battle_result_1.battle_id;

    let rewItems = [];
    const speList = [];

    if (sim.win) {
      // ----- Phó Bản Hằng Ngày (4, 5, 8, 9) -----
      if (DAILY_TYPES.includes(dunType)) {
        if ((st.dailyRemain[dunType] || 0) > 0) st.dailyRemain[dunType]--;
        st.dailyLastTime[dunType] = now();
        const scoreTbl = (C.get('dun_score_reward_json') || {})[dunId] || {};
        const scoreKeys = Object.keys(scoreTbl).map(Number).filter(n => n > 0).sort((a, b) => a - b);
        const maxScore = scoreKeys.length ? scoreKeys[scoreKeys.length - 1] : 4;
        const deadCount = (sim.units || []).filter(u => u.camp === 1 && u.hp <= 0).length;
        const earnedScore = deadCount === 0 ? maxScore : Math.max(1, maxScore - 1);
        st.dailyScores[dunId] = Math.max(st.dailyScores[dunId] || 0, earnedScore);
        const sRow = scoreTbl[earnedScore] || scoreTbl[0];
        rewItems = DH.normalizeRewards((sRow && sRow.battle_reward) || (dCfg && dCfg.sweep_reward) || CFG.dailySweepReward);
        speList.push({ id: 1, num: earnedScore, desc: `Đạt đánh giá ${earnedScore} sao` });
        send(10052, { dun_type: dunType, dun_type_info: buildDailyTypeInfo(dunType) });
      }
      // ----- Tháp Vô Tận (6) -----
      else if (dunType === 6) {
        const hard = dunId > 610000, isFirst = dunId > (hard ? st.towerHard || 0 : st.towerFinish); // 610001 trở lên là Tháp độ khó cao (bản 2024)
        if (isFirst) { if (hard) st.towerHard = dunId; else st.towerFinish = dunId; }
        if (ctx.onTower && isFirst) ctx.onTower();
        const tCfg = getTowerList().find(x => x.dun_id === dunId);
        st.towerScore += (tCfg && tCfg.win_score) || 10;
        const baseRew = (dCfg && (dCfg.base_display || dCfg.first_display)) || [[1, 10000], [27, 5000], [20601, 25]];
        rewItems = DH.normalizeRewards(isFirst ? baseRew.concat([[2, 30]]) : baseRew);
        send(10020, towerMsg());
        send(10101, simpleTowerPayload());
      }
      // ----- Đạo Quán / Gym (7) -----
      else if (dunType === 7) {
        if (dunId > st.taoistDun) st.taoistDun = dunId;
        st.taoistSkill = 0; // tiêu hao buff sau khi thắng
        rewItems = DH.normalizeRewards((dCfg && dCfg.first_display) || [[1, 30000], [27, 10000], [2, 50]]);
        send(10030, { dun_id: st.taoistDun, skill_status: st.taoistSkill, area_reward_list: st.taoistRewards });
      }
      // ----- Tứ Thiên Vương (10) -----
      else if (dunType === 10) {
        const efTbl = C.get('dun_elite_four_challenge_json') || {};
        const efEntry = Object.values(efTbl).find(x => x && +x.dun_id === +dunId);
        const areaTbl = C.get('dun_gymchallenge_arena_json') || {};
        if (efEntry) {
          const efId = efEntry.elite_four_id;
          const areaEntry = Object.values(areaTbl).find(a => a && Array.isArray(a.elite_four_id) && a.elite_four_id.includes(efId));
          if (areaEntry) {
            const aid = areaEntry.area_id;
            const cur = st.eliteAreas[aid] || { status: 1, finish_id: 0 };
            cur.finish_id = Math.max(cur.finish_id, efId);
            const lastEfId = areaEntry.elite_four_id[areaEntry.elite_four_id.length - 1];
            if (cur.finish_id >= lastEfId) {
              cur.status = 2;
              if (st.eliteAreas[aid + 1] && st.eliteAreas[aid + 1].status === 0) st.eliteAreas[aid + 1].status = 1;
            }
            st.eliteAreas[aid] = cur;
            st.eliteMaxArea = Math.max(st.eliteMaxArea, aid);
          }
        }
        st.eliteMaxDun = Math.max(st.eliteMaxDun, dunId);
        rewItems = DH.normalizeRewards([[1, 80000], [15, 50], [2, 100], [10006, 1]]); // 15 = Điểm Thiên Vương
        send(10040, { end_time: now() + 86400 * 7, elite_four: buildEliteFourList(), area_reward_list: st.eliteRewards, max_arena_id: st.eliteMaxArea, max_arena_dun_id: st.eliteMaxDun });
      }
      // ----- Quán Quân (11) -----
      else if (dunType === 11) {
        const chTbl = C.get('dun_champion_json') || {};
        const ch = Object.values(chTbl).find(x => x && +x.dun_id === +dunId);
        if (ch && !st.champPassed.includes(ch.area_id)) st.champPassed.push(ch.area_id);
        rewItems = DH.normalizeRewards((ch && ch.reward) || (dCfg && dCfg.first_display) || [[2, 200], [80001, 1]]);
        send(10012, { dun_champion_list: buildChampionList() });
      }
      // ----- Cột Trụ Trời / Sky Pillar (29) -----
      else if (dunType === 29) {
        const spInfo = findSkyPillarLayer(dunId);
        const ch = spInfo ? spInfo.chapter : 1;
        const starEval = DH.evalSkyPillarStars(sim, spInfo ? spInfo.star_conds : null);
        const chMap = st.spLayers[ch] || (st.spLayers[ch] = {});
        const prev = chMap[dunId];
        const isFirst = !prev;
        const bestStar = Math.max(prev ? prev.star : 0, starEval.star);
        const bestList = (prev && prev.star >= starEval.star) ? prev.star_list : starEval.star_list;
        const layerObj = { dun_id: dunId, star: bestStar, star_list: bestList };
        chMap[dunId] = layerObj;
        rewItems = DH.normalizeRewards(isFirst ? (spInfo ? spInfo.pass_reward : [[10056, 10000]]) : (spInfo ? spInfo.sweep_reward : [[10056, 5000]]));
        // Client DunSkyPillarFightBalanceWinPanel đọc bitmask sao từ spe_list!
        speList.push({ id: 1, num: starEval.bitmask, desc: `${starEval.star} sao` });
        send(10175, { result: 0, chapter: ch, layer_info: layerObj });
      }
      // ----- Con Đường Quán Quân (30 / 31) -----
      else if (dunType === 30 || dunType === 31) {
        const crTbl = C.get('champion_road_chapter_json') || {};
        const ch = Object.values(crTbl).find(x => x && +x.dun_id === +dunId);
        const chId = ch ? ch.chapter_id : st.crCurChapter;
        if (!st.crPassed.includes(chId)) st.crPassed.push(chId);
        if (chId >= st.crCurChapter && st.crCurChapter < 60) st.crCurChapter = chId + 1;
        rewItems = DH.normalizeRewards((ch && ch.badge_day_reward) ? ch.badge_day_reward.concat([[1, 100000], [27, 40000]]) : [[2, 150], [1, 100000]]);
        send(10184, { chapter_info: buildCrChapterInfo(chId) });
      }
      // ----- Các loại phó bản phụ khác (18, 33...) -----
      else {
        rewItems = DH.normalizeRewards((dCfg && (dCfg.first_display || dCfg.base_display)) || [[1, 60000], [2, 100], [27, 25000]]);
      }
    }

    pendingRewards.set(battleId, { dun_type: dunType, dun_id: dunId, items: rewItems, spe_list: speList, win: sim.win });
    if (pendingRewards.size > 30) pendingRewards.delete(pendingRewards.keys().next().value);

    console.log(`  PVE dun_type=${dunType} dun=${dunId} (${dCfg ? dCfg.dun_name : ''}) ${sim.win ? 'THẮNG' : 'THUA'} sau ${sim.rounds} lượt`);
    send(10002, script);
    return true;
  }

  function handleBattleReward(battleId, send) {
    const rec = pendingRewards.get(battleId);
    if (!rec) return false;
    pendingRewards.delete(battleId);
    send(15010, {
      result: 0,
      battle_id: battleId,
      dun_type: rec.dun_type,
      dun_id: rec.dun_id,
      item_list: rec.items.map(x => ({ uid: 0, id: x.id, num: x.num })),
      spe_list: rec.spe_list || [],
    });
    if (rec.win && !rec.skipGive && rec.items && rec.items.length) BAG.giveItems(rec.items, send);
    return true;
  }

  // =========================================================================
  // HANDLERS TẤT CẢ OPCODE PVE
  // =========================================================================
  const H = Object.assign({}, rogue.handlers, celestica.handlers, {
    // ----- Xem Đội Hình Quái Trước Trận (10990) -----
    10990: (r, send) => {
      const dunId = +r.dun_id || 100101;
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const { units } = DH.buildDunFormation(dunId, baseHeroes, { scaleFactor: 0.65 });
      send(10990, {
        result: 0,
        hero_list: units.map(u => DH.unitToHeroInfo(u)),
        camp_list: DH.unitsToCamp(units),
      });
    },

    // ----- Quán Quân / Champion (10010–10013) -----
    10010: (r, send) => {
      checkDayReset();
      send(10010, {
        dun_champion_list: buildChampionList(),
        gift_item_list: championDayGiftItems(),
        gift_status: st.champDayGiftDrawn ? 2 : 1,
      });
    },
    10011: (r, send) => {
      const tid = +r.task_id || 0;
      const taskCfg = (C.get('dun_champion_task_json') || {})[tid];
      if (tid && !st.champTasksDrawn.includes(tid)) {
        st.champTasksDrawn.push(tid);
        BAG.giveItems((taskCfg && taskCfg.reward) || [[2, 30]], send);
      }
      send(10011, { result: 0 });
      send(10012, { dun_champion_list: buildChampionList() });
    },
    10012: (r, send) => send(10012, { dun_champion_list: buildChampionList() }),
    10013: (r, send) => {
      checkDayReset();
      if (st.champDayGiftDrawn) return send(10013, { result: 1, item_list: [] });
      st.champDayGiftDrawn = 1;
      const items = championDayGiftItems();
      BAG.giveItems(items, send);
      send(10013, { result: 0, item_list: items });
    },

    // ----- Tháp Vô Tận / Endless Tower (10020–10022, 10101) -----
    10020: (r, send) => {
      checkDayReset();
      send(10020, towerMsg());
    },
    10021: (r, send) => {
      checkDayReset();
      if (st.towerSweep <= 0) return send(10021, { result: 1, sweep_num: 0, award: [] });
      st.towerSweep--;
      const targetDun = +r.dun_id || st.towerFinish || 600001;
      const floor = Math.max(1, targetDun - 600000);
      const dCfg = DH.getDunCfg(targetDun);
      const base = (dCfg && dCfg.base_display) || CFG.towerSweepReward;
      const mult = 1 + Math.min(5, floor * 0.05);
      const rew = base.map(([id, num]) => ({ id: +id, num: Math.max(1, Math.round(num * mult)) }));
      BAG.giveItems(rew, send);
      send(10021, { result: 0, sweep_num: clamp(st.towerSweep, 0, 255), award: rew });
    },
    10022: (r, send) => {
      const did = +r.dun_id || 600005;
      if (st.towerAwards.includes(did)) return send(10022, { result: 1, dun_id: did, award: [] });
      st.towerAwards.push(did);
      const tCfg = getTowerList().find(x => x.dun_id === did);
      const rew = toItems((tCfg && tCfg.achieve_reward) || CFG.towerSweepReward);
      BAG.giveItems(rew, send);
      send(10022, { result: 0, dun_id: did, award: rew });
    },
    10101: (r, send) => send(10101, simpleTowerPayload()),

    // ----- Đạo Quán / Gym (10030–10032) -----
    10030: (r, send) => send(10030, { dun_id: st.taoistDun, skill_status: st.taoistSkill, area_reward_list: st.taoistRewards }),
    10031: (r, send) => {
      const gymId = +r.gym_id || 1;
      const gCfg = (C.get('dun_gymchallenge_gym_json') || {})[gymId];
      if (gCfg && Array.isArray(gCfg.attr_gift_cost) && gCfg.attr_gift_cost.length) {
        BAG.takeItems(gCfg.attr_gift_cost, send);
      }
      st.taoistSkill = 1;
      send(10031, { result: 0, skill_status: 1 });
    },
    10032: (r, send) => {
      const aid = +r.area_id || 1;
      if (!st.taoistRewards.includes(aid)) {
        st.taoistRewards.push(aid);
        const aCfg = (C.get('dun_gymchallenge_arena_json') || {})[aid];
        BAG.giveItems((aCfg && aCfg.medal_reward) || CFG.gymAreaReward, send);
      }
      send(10032, { result: 0, area_id: aid });
    },

    // ----- Tứ Thiên Vương / Elite Four (10040–10043) -----
    10040: (r, send) => send(10040, {
      end_time: now() + 86400 * 7,
      elite_four: buildEliteFourList(),
      area_reward_list: st.eliteRewards,
      max_arena_id: st.eliteMaxArea,
      max_arena_dun_id: st.eliteMaxDun,
    }),
    10042: (r, send) => {
      const aid = +r.area_id || 1;
      if (!st.eliteRewards.includes(aid)) {
        st.eliteRewards.push(aid);
        const aCfg = (C.get('dun_gymchallenge_arena_json') || {})[aid];
        BAG.giveItems((aCfg && aCfg.elite_four_reward) || CFG.eliteFourReward, send);
      }
      send(10042, { result: 0, area_id: aid });
    },
    10043: (r, send) => {
      const aid = +r.area_id || 1;
      st.eliteAreas[aid] = { status: 1, finish_id: 0 };
      const aCfg = (C.get('dun_gymchallenge_arena_json') || {})[aid];
      if (aCfg && Array.isArray(aCfg.sweep_reward)) BAG.giveItems(aCfg.sweep_reward, send);
      send(10043, { result: 0, area: { area_id: aid, status: 1, finish_id: 0 } });
    },

    // ----- Phó Bản Hằng Ngày / Daily Dungeons (10050–10053) -----
    10050: (r, send) => {
      const did = +r.dun_id || 400101;
      const sc = +r.score || 1;
      const drawn = st.dailyScoreDrawn[did] || (st.dailyScoreDrawn[did] = []);
      if (drawn.includes(sc)) return send(10050, { result: 1, award: [] });
      drawn.push(sc);
      const sRow = ((C.get('dun_score_reward_json') || {})[did] || {})[sc];
      const rew = toItems((sRow && sRow.score_reward) || CFG.dailySweepReward);
      BAG.giveItems(rew, send);
      send(10050, { result: 0, award: rew });
      const dt = DH.getDunType(did);
      if (DAILY_TYPES.includes(dt)) send(10052, { dun_type: dt, dun_type_info: buildDailyTypeInfo(dt) });
    },
    10051: (r, send) => {
      checkDayReset();
      const rawId = +r.dun_id || 0;
      const did = DH.getDunType(rawId) ? rawId : 400101;
      const dt = DH.getDunType(did) || 4;
      if (DAILY_TYPES.includes(dt) && (st.dailyRemain[dt] || 0) <= 0 && rawId > 0) {
        return send(10051, { result: 1, award: [] });
      }
      if (DAILY_TYPES.includes(dt) && st.dailyRemain[dt] > 0) st.dailyRemain[dt]--;
      const dCfg = DH.getDunCfg(did);
      const sTbl = (C.get('dun_score_reward_json') || {})[did] || {};
      const bestSc = st.dailyScores[did] || 0;
      const sRow = sTbl[bestSc] || sTbl[0];
      const rew = toItems((sRow && sRow.battle_reward) || (dCfg && dCfg.sweep_reward) || CFG.dailySweepReward);
      BAG.giveItems(rew, send);
      send(10051, { result: 0, award: rew });
      if (DAILY_TYPES.includes(dt)) send(10052, { dun_type: dt, dun_type_info: buildDailyTypeInfo(dt) });
    },
    10052: (r, send) => {
      const dt = DAILY_TYPES.includes(+r.dun_type) ? +r.dun_type : 4;
      send(10052, { dun_type: dt, dun_type_info: buildDailyTypeInfo(dt) });
    },
    10053: (r, send) => send(10053, { daily_type_list: DAILY_TYPES.map(buildDailyTypeInfo) }),

    // ----- Tháp Hệ 3 Hệ / Race Tower (10131–10139) -----
    10131: (r, send) => send(10131, raceTowerPayload()),
    10132: (r, send) => {
      checkDayReset();
      const ty = RACE_TOWERS.some(x => x.type === +r.type) ? +r.type : 21;
      const rt = RACE_TOWERS.find(x => x.type === ty);
      const info = buildRaceTowerInfo(rt);
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const scaleFactor = clamp(0.42 + (info.floor - 1) * 0.015, 0.42, 1.3);
      const enemyUnits = DH.buildCustomFormation(
        info.monster_list.map((m, i) => ({ pos: i + 1, card_id: m.card_id, lev: m.lev, boss: i === 0 })),
        baseHeroes,
        { scaleFactor }
      );
      const sim = B.simulate(ctx.myTeam(), enemyUnits);
      const script = B.buildScript(sim, ty === 21 ? 'bg_102' : (ty === 22 ? 'bg_105' : 'bg_103'), { report_type: 1, dun_type: ty });
      if (sim.win) {
        st.raceTowerPk++;
        BAG.giveItems(info.reward_list, send);
        if (st.raceFloors[ty] < 150) st.raceFloors[ty]++;
        send(10135, { pk_num: st.raceTowerPk, race_tower_list: buildRaceTowerInfo(rt) });
      }
      send(10132, { result: 0, battle_result: script.battle_result_1 });
    },
    10133: (r, send) => {
      checkDayReset();
      const ty = RACE_TOWERS.some(x => x.type === +r.type) ? +r.type : 21;
      const rt = RACE_TOWERS.find(x => x.type === ty);
      const info = buildRaceTowerInfo(rt);
      st.raceTowerPk++;
      BAG.giveItems(info.reward_list, send);
      send(10133, { result: 0, type: ty, pk_num: st.raceTowerPk, reward: info.reward_list });
    },
    10134: (r, send) => {
      const idx = +r.index || 1;
      const ach = RACE_ACH_LIST.find(a => a.index === idx);
      if (!ach || st.raceAchDrawn.includes(idx)) return send(10134, { result: 1, type: +r.type || 0, index: idx, rewards: [] });
      st.raceAchDrawn.push(idx);
      const rew = toItems(ach.reward);
      BAG.giveItems(rew, send);
      send(10134, { result: 0, type: +r.type || 0, index: idx, rewards: rew });
    },
    10135: (r, send) => {
      const rt = RACE_TOWERS[0];
      send(10135, { pk_num: st.raceTowerPk, race_tower_list: buildRaceTowerInfo(rt) });
    },
    10136: (r, send) => {
      const ty = +r.type || 21, fl = +r.floor || 1;
      const bots = ctx.PVP ? ctx.PVP.bots() : [];
      const b = bots[0];
      const sr = b ? ctx.PVP.botSimpleRole(b) : { role_id: 1, name: role.name || 'Binh', role_icon: role.role_icon, lev: role.lev, power: role.power, vip_lev: role.vip_lev, srv_id: 1 };
      const hs = (b ? b.cards : ctx.lineup().map(l => (ctx.heroOf(l.uid) || {}).card_id)).slice(0, 6).map(c => ({ card_id: c || 1460315, card_lev: 200 }));
      send(10136, { type: ty, floor: fl, simple_role: sr, hero_list: hs, power: sr.power || 5000000 });
    },
    10137: (r, send) => {
      const ty = RACE_TOWERS.some(x => x.type === +r.type) ? +r.type : 21;
      const bots = ctx.PVP ? ctx.PVP.bots() : [];
      const rows = bots.map((b, i) => ({
        rank: 0, role_id: b.role_id, name: b.name,
        role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
        lev: b.lev || 180, floor: Math.max(1, 30 - i * 4),
      }));
      rows.push({
        rank: 0, role_id: role.role_id || 1, name: role.name || 'Binh',
        role_icon: role.role_icon || { face_id: 1, frame_id: 0 },
        lev: role.lev || 200, floor: Math.max(0, (st.raceFloors[ty] || 1) - 1),
      });
      rows.sort((a, b) => b.floor - a.floor);
      rows.forEach((x, i) => { x.rank = i + 1; });
      send(10137, { type: ty, rank_list: rows });
    },
    10138: (r, send) => send(10138, { buy_info: RACE_BUY_INFO }),
    10139: (r, send) => {
      const n = Math.max(1, +r.num || 1);
      const cost = n * 50;
      const pay = BAG.takeItems([[2, cost]], send);
      if (!pay.ok) return send(10139, { result: 2, buy_num: st.raceTowerBuy });
      st.raceTowerBuy += n;
      send(10139, { result: 0, buy_num: st.raceTowerBuy });
    },

    // ----- Cột Trụ Trời / Sky Pillar (10171–10175) -----
    10171: (r, send) => send(10171, {
      result: 0,
      dun_id: 0, // int16 trong packets.json — không gửi 2900101 để tránh tràn int16!
      recover_time: st.spRecoverTime,
      chapter_list: buildSkyPillarChapters(),
    }),
    10172: (r, send) => send(10172, { recover_time: st.spRecoverTime }),
    10173: (r, send) => {
      const ch = +r.chapter || 1, idx = +r.index || 1;
      const claimed = st.spRewards[ch] || (st.spRewards[ch] = []);
      if (claimed.includes(idx)) return send(10173, { result: 1, chapter: ch, index: idx });
      const chRewCfg = ((C.get('dun_sky_pillar_chapter_rewards_json') || {})[ch] || {})[idx];
      claimed.push(idx);
      BAG.giveItems((chRewCfg && chRewCfg.star_reward) || [[10056, 15000], [2, 150]], send);
      send(10173, { result: 0, chapter: ch, index: idx });
    },
    10174: (r, send) => {
      // Quét nhanh Cột Trụ Trời -> nhận Đá Tiềm Lực (10056) theo chương cao nhất đã vượt
      const chs = Object.keys(st.spLayers).map(Number);
      const maxCh = chs.length ? Math.max(...chs) : 1;
      const spCfg = ((C.get('dun_sky_pillar_layer_rewards_json') || {})[maxCh] || {})[1];
      const rew = (Array.isArray(spCfg) && Array.isArray(spCfg[3])) ? spCfg[3] : [[10056, 5000]];
      BAG.giveItems(rew, send);
      st.spRecoverTime = now() + 3600;
      send(10174, { result: 0 });
      send(10172, { recover_time: st.spRecoverTime });
    },
    10175: (r, send) => {
      const did = +r.dun_id || 2900101;
      const spInfo = findSkyPillarLayer(did);
      const ch = spInfo ? spInfo.chapter : 1;
      const existing = (st.spLayers[ch] && st.spLayers[ch][did]) || { dun_id: did, star: 3, star_list: [1, 2, 3] };
      send(10175, { result: 0, chapter: ch, layer_info: existing });
    },

    // ----- Con Đường Quán Quân / Champion Road (10181–10189) -----
    10181: (r, send) => {
      checkDayReset();
      send(10181, {
        result: 0,
        curr_challenge_id: st.crCurChapter,
        chapter_list: buildCrChapterList(),
        day_red: st.crDayRed,
      });
    },
    10182: (r, send) => {
      const tid = +r.task_id || 11;
      const chId = Math.max(1, Math.floor(tid / 10));
      if (!st.crTasksDrawn.includes(tid)) {
        st.crTasksDrawn.push(tid);
        BAG.giveItems([[2, 50], [1, 50000]], send);
      }
      const chInfo = buildCrChapterInfo(chId);
      send(10182, { result: 0, task_id: tid, progress: chInfo.progress, chapter_info: chInfo });
    },
    10183: (r, send) => {
      const chId = +r.chapter_id || 1, rIdx = +r.reward_index || 1;
      const arr = st.crRewardsDrawn[chId] || (st.crRewardsDrawn[chId] = []);
      if (arr.includes(rIdx)) return send(10183, { result: 1, chapter_id: chId, reward_index: rIdx, chapter_info: buildCrChapterInfo(chId) });
      arr.push(rIdx);
      const progCfg = ((C.get('champion_road_chapter_progress_json') || {})[chId] || {})[rIdx];
      BAG.giveItems((progCfg && progCfg.reward_items) || [[2, 100]], send);
      send(10183, { result: 0, chapter_id: chId, reward_index: rIdx, chapter_info: buildCrChapterInfo(chId) });
    },
    10184: (r, send) => send(10184, { chapter_info: buildCrChapterInfo(st.crCurChapter) }),
    10185: (r, send) => {
      const chId = +r.chapter_id || 1;
      const bots = ctx.PVP ? ctx.PVP.bots() : [];
      const makeRankEntry = (b, rank) => {
        const bt = ctx.PVP.buildBotTeam(b);
        return {
          rank,
          role_info: ctx.PVP.botSimpleRole(b),
          camp_info: [{ group: 1, hero_list: bt.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }],
          pass_time: now() - rank * 3600,
          like_nums: 50 - rank * 5 + ((st.crLiked[chId] || []).includes(b.role_id) ? 1 : 0),
          hero_list: bt.heroInfos,
        };
      };
      const rank_list = bots.slice(0, 3).map((b, i) => makeRankEntry(b, i + 1));
      send(10185, {
        result: 0,
        rank_list,
        recent_pass_player: rank_list.slice(0, 1),
        like_role_id: st.crLiked[chId] || [],
        chapter_id: chId,
      });
    },
    10186: (r, send) => {
      const rid = +r.role_id || 0, chId = +r.chapter_id || 1;
      const arr = st.crLiked[chId] || (st.crLiked[chId] = []);
      if (!arr.includes(rid)) {
        arr.push(rid);
        BAG.giveItems([[2, 20], [1, 30000]], send);
      }
      send(10186, { result: 0, role_id: rid, chapter_id: chId });
    },
    10187: (r, send) => {
      const chId = +r.chapter_id || 1;
      const bots = ctx.PVP ? ctx.PVP.bots() : [];
      const logs = B.listBattleLogs ? B.listBattleLogs(1) : [];
      const record_list = bots.slice(0, 3).map((b, i) => ({
        type: i + 1,
        role_info: ctx.PVP.botSimpleRole(b),
        battle_id: (logs[i] && logs[i].battle_id) || 0,
        report_type: 1,
      }));
      send(10187, { result: 0, chapter_id: chId, record_list });
    },
    10188: (r, send) => send(10188, { chapter_info: buildCrChapterList(), result: 0, day_red: st.crDayRed }),
    10189: (r, send) => {
      checkDayReset();
      if (!st.crDayRed) return send(10189, { day_red: 0, result: 1 });
      st.crDayRed = 0;
      const chTbl = C.get('champion_road_chapter_json') || {};
      const passed = st.crPassed.length ? st.crPassed : [1];
      const items = [];
      passed.forEach(cid => {
        const c = chTbl[cid];
        if (c && Array.isArray(c.badge_day_reward)) items.push(...c.badge_day_reward);
      });
      BAG.giveItems(items.length ? items : [[2, 40]], send);
      send(10189, { day_red: 0, result: 0 });
    },
  });

  function pushInit(send) {
    checkDayReset();
    // Bảo đảm người chơi có sẵn Chứng Nhận Thiên Trụ (10057) & Đá Balm (10068) để trải nghiệm ngay mọi phó bản
    const starters = [];
    if (BAG.count(10057) < 6) starters.push([10057, 6 - BAG.count(10057)]);
    if (BAG.count(10068) < 10) starters.push([10068, 10 - BAG.count(10068)]);
    if (starters.length) BAG.giveItems(starters, send);

    const ops = [10010, 10020, 10101, 10030, 10040, 10053, 10070, 10080, 10111, 10131, 10138, 10151, 10171, 10181, 10221, 10222, 10225, 10227, 10230];
    let i = 0;
    const tick = () => {
      if (i >= ops.length) return;
      try { H[ops[i++]]({}, send); } catch {}
      if (i < ops.length) setTimeout(tick, 10);
    };
    tick();
  }

  const dump = () => ({ v: 2, st, rogue: rogue.dump(), celestica: celestica.dump() });
  const load = d => {
    if (!d) return;
    if (d.st) {
      Object.assign(st, d.st);
      // Di chuyển save cũ: đảm bảo dailyRemain/raceFloors luôn dùng khóa thật [4,5,8,9] và [21,22,23]
      if (!st.dailyRemain || st.dailyRemain[4] === undefined) st.dailyRemain = { 4: 3, 5: 3, 8: 3, 9: 3 };
      if (!st.raceFloors || st.raceFloors[21] === undefined) st.raceFloors = { 21: 1, 22: 1, 23: 1 };
      // Save cũ để raceTowerPk=10 (hiểu nhầm là lượt còn), reset về 0 (lượt đã dùng)
      if (d.v === 1 && st.raceTowerPk >= 10) st.raceTowerPk = 0;
    }
    if (d.rogue) rogue.load(d.rogue);
    if (d.celestica) celestica.load(d.celestica);
  };

  return { handlers: H, celestica, dump, load, st, handleDunBattle, handleBattleReward, registerBattleReward, pushInit };
}

module.exports = { make, CFG };
