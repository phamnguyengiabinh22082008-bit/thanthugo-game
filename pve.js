// Thần Thú GO – Đợt 5 (E6, N2–N6): Tháp (10020–10022, 10101, 10131–10134), Gym/Đạo quán/Tứ Thiên Vương (10010–10013, 10030–10032, 10040–10043),
// Phó bản hằng ngày (10050–10053), Rừng Sương Mù/Địa lao/Hang cuối/Cột Trụ Trời (10070–10085, 10111–10121, 10151–10160, 10171–10175), Thí Luyện Thần Thánh (10221–10238).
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
const toItems = l => (l || []).map(([id, num]) => ({ id: +id, num: +num }));

function make(ctx) { // ctx: { BAG, B, myTeam, lineup, heroOf }
  const { BAG, B } = ctx;
  const st = {
    towerFinish: 0, towerSweep: 10, towerScore: 0, towerAwards: [],
    taoistDun: 0, taoistSkill: 0, taoistRewards: [],
    eliteRewards: [],
    dailyTypes: [1, 2, 3, 4], dailyUsed: {},
    raceTowerPk: 10, raceTowerBuy: 0,
    mazeChapter: 1, mazeFinish: [],
    celesticaFloor: 1,
  };
  const simBattle = () => {
    const team = ctx.myTeam();
    const enemy = B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), Math.max(1, st.towerFinish + 1));
    return B.buildScript(B.simulate(team, enemy));
  };

  const H = {
    // E6: Vô địch / Gym / Đạo quán / Tứ Thiên Vương
    10010: (r, send) => send(10010, { dun_champion_list: [], gift_item_list: toItems(CFG.gymAreaReward), gift_status: 1 }),
    10011: (r, send) => { BAG.giveItems(CFG.gymAreaReward, send); send(10011, { result: 0, task_id: +r.task_id || 0 }); },
    10013: (r, send) => { BAG.giveItems(CFG.gymAreaReward, send); send(10013, { result: 0 }); },
    10030: (r, send) => send(10030, { dun_id: st.taoistDun, skill_status: st.taoistSkill, area_reward_list: st.taoistRewards }),
    10031: (r, send) => { st.taoistSkill = 1; send(10031, { result: 0 }); },
    10032: (r, send) => {
      const aid = +r.area_id || 1;
      if (!st.taoistRewards.includes(aid)) { st.taoistRewards.push(aid); BAG.giveItems(CFG.gymAreaReward, send); }
      send(10032, { result: 0, area_id: aid });
    },
    10040: (r, send) => send(10040, { end_time: now() + 86400 * 7, elite_four: [], area_reward_list: st.eliteRewards, max_arena_id: 1, max_arena_dun_id: 0 }),
    10042: (r, send) => {
      const aid = +r.area_id || 1;
      if (!st.eliteRewards.includes(aid)) { st.eliteRewards.push(aid); BAG.giveItems(CFG.eliteFourReward, send); }
      send(10042, { result: 0, area_id: aid });
    },
    10043: (r, send) => send(10043, { result: 0 }),
    // N2: Tháp + Tháp hệ
    10020: (r, send) => send(10020, { finish_id: st.towerFinish, sweep_num: st.towerSweep, score: st.towerScore, award_id_list: st.towerAwards }),
    10021: (r, send) => {
      if (st.towerSweep <= 0) return send(10021, { result: 1, sweep_num: 0, award: [] });
      st.towerSweep--;
      BAG.giveItems(CFG.towerSweepReward, send);
      send(10021, { result: 0, sweep_num: st.towerSweep, award: toItems(CFG.towerSweepReward) });
    },
    10022: (r, send) => {
      const id = +r.award_id || 1;
      if (!st.towerAwards.includes(id)) { st.towerAwards.push(id); BAG.giveItems(CFG.towerSweepReward, send); }
      send(10022, { result: 0, award_id: id });
    },
    10101: (r, send) => send(10101, { result: 0 }),
    10131: (r, send) => send(10131, { pk_num: st.raceTowerPk, buy_num: st.raceTowerBuy, race_tower_list: [1, 2, 3, 4, 5].map(ty => ({ type: ty, dun_id: 0, pass_num: 0 })), ach_list: [] }),
    10132: (r, send) => {
      const br = simBattle();
      send(10132, { result: 0, battle_result: br.battle_result_1 });
    },
    10133: (r, send) => {
      if (st.raceTowerPk <= 0) return send(10133, { result: 1, type: r.type || 1, pk_num: 0, reward: [] });
      st.raceTowerPk--;
      BAG.giveItems(CFG.raceTowerSweepReward, send);
      send(10133, { result: 0, type: r.type || 1, pk_num: st.raceTowerPk, reward: toItems(CFG.raceTowerSweepReward) });
    },
    10134: (r, send) => { BAG.giveItems(CFG.raceTowerSweepReward, send); send(10134, { result: 0 }); },
    // N4: Phó bản hằng ngày
    10050: (r, send) => { BAG.giveItems(CFG.dailySweepReward, send); send(10050, { result: 0 }); },
    10051: (r, send) => {
      BAG.giveItems(CFG.dailySweepReward, send);
      send(10051, { result: 0, award: toItems(CFG.dailySweepReward) });
    },
    10053: (r, send) => send(10053, {
      daily_type_list: st.dailyTypes.map(t => ({ dun_type: t, cur_dun_id: 0, remain_num: 3, max_num: 3, buy_num: 0, max_score: 0, draw_score_list: [] })),
    }),
    // N5: Rừng Sương Mù, Địa lao, Hang cuối, Cột Trụ Trời
    10070: (r, send) => send(10070, { chapter_id: st.mazeChapter, chapter_status: 1, node_list: [], finish_node_list: st.mazeFinish, choose_node_id: 0, buff_list: [], end_time: now() + 86400 }),
    10071: (r, send) => send(10071, { result: 0 }),
    10075: (r, send) => send(10075, { result: 0 }),
    10079: (r, send) => { BAG.giveItems(CFG.towerSweepReward, send); send(10079, { result: 0 }); },
    10111: (r, send) => send(10111, { result: 0, now_id: 1, count_pass: 0, end_time: now() + 86400, spe_item_list: [], draw_list: [], shop_flag: 0, drop_item_index: 0, hero_list: [], monster_now_hp: 1000, monster_now_anger: 0, monster_max_hp: 1000, monster_max_anger: 100, is_last_reward: 0 }),
    10151: (r, send) => send(10151, { result: 0, status: 1, status_end_time: now() + 86400, node_list: [], cur_node_id: 0, hero_list: [], win_num: 0, reset_num: 0, next_reset_cost: [], refresh_num: 0, next_refresh_cost: [], score: 0, cur_score: 0, spe_coin: 0, win_reward_list: [], has_entered: 1 }),
    10171: (r, send) => send(10171, { result: 0, dun_id: 1, recover_time: now() + 3600, chapter_list: [] }),
    10173: (r, send) => { BAG.giveItems(CFG.dailySweepReward, send); send(10173, { result: 0 }); },
    10174: (r, send) => { BAG.giveItems(CFG.dailySweepReward, send); send(10174, { result: 0 }); },
    // N6: Thí Luyện Thần Thánh
    10221: (r, send) => send(10221, { result: 0, season: CFG.celesticaSeason || 1, start_time: now() - 86400, end_time: now() + 86400 * 30 }),
    10222: (r, send) => send(10222, { result: 0, floor: st.celesticaFloor, chapter_list: [] }),
    10224: (r, send) => { BAG.giveItems(CFG.eliteFourReward, send); send(10224, { result: 0 }); },
    10225: (r, send) => send(10225, { result: 0, balm_list: [] }),
    10227: (r, send) => send(10227, { result: 0, score: 0, index_list: [], hero_list: [] }),
  };
  const dump = () => ({ v: 1, st });
  const load = d => { if (d && d.st) Object.assign(st, d.st); };
  return { handlers: H, dump, load, st };
}
module.exports = { make, CFG };
