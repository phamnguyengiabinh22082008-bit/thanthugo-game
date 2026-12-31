// Thần Thú GO – Hệ thống Endgame Liên Server:
// - Thiên Thang / Level Ladder (14280–14287): 8 khu vực, bậc rank, ghép bot, chiến báo & rương mốc trận
// - Đấu Trường Địa Lao Mới / Underground New (14351–14380): PVE leo tầng, thuê & nâng bậc pet, quả đặc biệt,
//   tiệm mới, PVP xếp hạng bậc, cấm tướng & Cá Cược Đài Đấu (Ring Guess)!
// - Giải Vô Địch Thế Giới / World Tournament (14391–14409): PVE 1.140 ải, bảng đấu PVP, lịch đấu & Quay Thưởng Cúp Thế Giới!
// - Chi tiết Giải LSV còn lại (14057, 14106, 14116, 14121, 14127, 14128, 14162, 14995–14999)
const C = require('./cfg');
const TB = require('./battle_tables.json');
const DH = require('./dun_helper');

const now = () => Math.floor(Date.now() / 1000);
const toItems = l => (l || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] } : { id: +x.id, num: +x.num });
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function make(ctx) { // ctx: { role, BAG, B, G, heroes, BASE_N, POOL, myTeam, lineup, heroOf, PVP, getGuildName }
  const { role, BAG, B, G, PVP } = ctx;

  // =========================================================================
  // 1. THIÊN THANG / LEVEL LADDER (14280–14287)
  // =========================================================================
  const lad = {
    phase: 1,
    dan: 1101,
    score: 100,
    dailyWin: 0,
    dailyTotal: 0,
    phaseCount: 0,
    seasonWin: 0,
    seasonTotal: 0,
    challengeCount: 15,
    winStreak: 0,
    buyCount: 0,
    danDrawn: [],
    phaseDrawn: [],
    logs: [],
    lastMatchBotId: 0,
  };

  function ladderAdvanceDan() {
    const tbl = (C.get('level_ladder_duan_json') || {})[lad.phase] || {};
    const dans = Object.values(tbl).sort((a, b) => (a.score || 0) - (b.score || 0));
    for (const d of dans) {
      if (lad.score >= (d.score || 0)) lad.dan = d.dan;
    }
  }

  // =========================================================================
  // 2. ĐẤU TRƯỜNG ĐỊA LAO MỚI / UNDERGROUND NEW (14351–14380)
  // =========================================================================
  const unew = {
    curId: 1,
    remainNum: 10,
    drawList: [],
    hires: [],         // [{ hero, berry_id, berry_star, stone_point, berry_point, weapon_point, unlock_berry_list }]
    nextHireUid: 780001,
    freeHireNum: 3,
    shopBuy: {},       // uid -> buy_count
    guessCount: 0,
    guessDrawn: [],
    guessBetRole: 0,
    guessLogs: [],
    // PVP Underground
    pvpDan: 1101,
    pvpScore: 100,
    pvpDailyWin: 0,
    pvpDailyTotal: 0,
    pvpSeasonWin: 0,
    pvpSeasonTotal: 0,
    pvpChallenge: 15,
    pvpStreak: 0,
    pvpBuy: 0,
    pvpDanDrawn: [],
    pvpBoxDrawn: [],
    pvpLogs: [],
    lastPvpBotId: 0,
  };

  function ensureUnewHires() {
    if (unew.hires.length) return;
    const base = ctx.lineup().slice(0, 3).map(l => ctx.heroOf(l.uid)).filter(Boolean);
    base.forEach((h, i) => {
      unew.hires.push({
        hero: Object.assign({}, h, { uid: unew.nextHireUid++ }),
        berry_id: 70001, berry_star: 5, stone_point: 18, berry_point: 5, weapon_point: 40,
        unlock_berry_list: [70001, 70002, 70003],
      });
    });
  }

  function unewPvpAdvanceDan() {
    const tbl = C.get('underground_new_dan_json') || {};
    const dans = Object.values(tbl).sort((a, b) => (a.score || 0) - (b.score || 0));
    for (const d of dans) {
      if (unew.pvpScore >= (d.score || 0)) unew.pvpDan = d.dan;
    }
  }

  function unewInfoPayload() {
    ensureUnewHires();
    return {
      result: 0,
      cur_id: unew.curId,
      srv_lv: 200,
      weather: 58001,
      end_time: now() + 86400 * 6,
      remain_num: unew.remainNum,
      draw_list: unew.drawList,
      hire_list: unew.hires,
      is_pass: 0,
      monster_group_id: 101,
      monster_lev: clamp(Math.ceil((role.lev || 100) / 20), 1, 10),
      remain_free_hire_num: unew.freeHireNum,
      weak_lev: 1,
      need_floor: 10,
    };
  }

  // =========================================================================
  // 3. GIẢI VÔ ĐỊCH THẾ GIỚI / WORLD TOURNAMENT (14391–14409)
  // =========================================================================
  const wt = {
    curStage: 1,
    groupId: 1,
    curDunId: 3301001,
    round: 1,
    subRound: 1,
    difficulty: 1,
    remainLineup: 5,
    registered: 1,
    passedDuns: [],
    // Lottery (14404–14407)
    period: 1,
    freeNum: 3,
    curNum: 0,
    drawAchList: [],
    chooseList: [1170105, 1070103],
  };

  function getWtNextDun(cur) {
    const tbl = C.get('world_tournament_challenge_json') || {};
    const ids = Object.keys(tbl).filter(k => Array.isArray(tbl[k])).map(Number).sort((a, b) => a - b);
    const idx = ids.indexOf(cur);
    return (idx >= 0 && idx + 1 < ids.length) ? ids[idx + 1] : (ids[0] || 3301001);
  }

  function spawnCard(cardId, send) {
    const hid = Math.floor(cardId / 10000);
    const tpl = ctx.heroes.slice(0, ctx.BASE_N).find(h => h.hero_id === hid && h.ref) || ctx.POOL[0];
    if (!tpl) return;
    const h = G.spawn(tpl, ctx.heroes.length + 1, 1, TB.cards[cardId] ? cardId : tpl.card_id);
    ctx.heroes.push(h);
    if (send) send(4001, { hero_list: [h] });
  }

  function simpleToTrainerRole(sr, score = 1500) {
    return {
      role_id: sr.role_id, role_name: sr.name, lev: sr.lev || 180, power: sr.power || 3000000,
      srv_id: sr.srv_id || 1, face_id: (sr.role_icon && sr.role_icon.face_id) || 1,
      frame_id: (sr.role_icon && sr.role_icon.frame_id) || 0, session: 1,
      fashion_use_list: [], title_list: [], score,
    };
  }

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const H = {
    // ----- Chi tiết Giải LSV còn lại (14057, 14106, 14116, 14121, 14127, 14128, 14162, 14995–14999) -----
    14057: (r, send) => send(14057, { old_type: 1, new_type: 1 }),
    14106: (r, send) => {
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === +r.role_id) || (PVP && PVP.bots()[0]);
      const bt0 = bot ? PVP.buildBotTeam(bot) : null;
      send(14106, { result: 0, simple_role: bot ? PVP.botSimpleRole(bot) : PVP.mySimpleRole(), hero_list: bt0 ? bt0.heroInfos : [] });
    },
    14116: (r, send) => {
      const mySr = PVP.mySimpleRole(), b0 = PVP.bots()[0];
      send(14116, {
        result: 0, role_id: +r.role_id || role.role_id || 1, is_rise: 1,
        log_list: b0 ? [{ log_id: 1, atk_role: mySr, def_role: PVP.botSimpleRole(b0), battle_result: 1 }] : [],
      });
    },
    14121: (r, send) => {
      const mySr = PVP.mySimpleRole(), b0 = PVP.bots()[0];
      send(14121, {
        result: 0, group_id: +r.group_id || 1,
        round_list: b0 ? [{ group_round: 1, log_id: 1, atk_role: mySr, def_role: PVP.botSimpleRole(b0), battle_result: 1 }] : [],
      });
    },
    14127: (r, send) => {
      const atkH = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean).map(h => ({ card_id: h.card_id, lev: h.lev }));
      const b0 = PVP.bots()[0];
      const defH = b0 ? (b0.cards || []).slice(0, 6).map(c => ({ card_id: c, lev: b0.lev || 180 })) : [];
      send(14127, {
        result: 0, log_id: 1, atk_role_id: +r.atk_role_id || role.role_id || 1, def_role_id: +r.def_role_id || (b0 ? b0.role_id : 100001),
        atk_hero_list: [{ group: 1, hero_list: atkH }], def_hero_list: [{ group: 1, hero_list: defH }],
      });
    },
    14128: (r, send) => send(14128, {
      reward_list: [
        { desc: 'Quán Quân LSV', reward: [{ type: 1, id: 2, num: 5000 }, { type: 1, id: 10006, num: 20 }] },
        { desc: 'Á Quân LSV', reward: [{ type: 1, id: 2, num: 3000 }, { type: 1, id: 10006, num: 10 }] },
      ],
    }),
    14162: (r, send) => send(14162, {}),
    14995: (r, send) => send(14995, { entrance: 1 }),
    14996: (r, send) => {
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === +r.role_id) || (PVP && PVP.bots()[0]);
      const bt0 = bot ? PVP.buildBotTeam(bot) : null;
      send(14996, {
        result: 0, role_id: +r.role_id || 0, hero_list: bt0 ? bt0.heroInfos : [],
        camp_list: bt0 ? [{ group: 1, hero_list: bt0.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }] : [],
        claw_lev: 50,
      });
    },
    14998: (r, send) => send(14998, { srv_list: [1] }),
    14999: (r, send) => send(14999, { cross_list: [1] }),

    // ----- Thiên Thang / Level Ladder (14280–14287) -----
    14280: (r, send) => send(14280, {
      result: 0, status: 3, join_status: 1, status_end_time: now() + 86400 * 7, end_time: now() + 86400 * 14, is_red: 1,
    }),
    14281: (r, send) => send(14281, {
      result: 0, phase: lad.phase, dan: lad.dan, score: lad.score,
      cur_weather: 58001, next_weather: 58002,
      daily_win_count: lad.dailyWin, daily_total_count: lad.dailyTotal, phase_count: lad.phaseCount,
      season_win_count: lad.seasonWin, season_total_count: lad.seasonTotal,
      challenge_count: lad.challengeCount, win_streak_count: lad.winStreak,
      dan_achieve_reward_list: lad.danDrawn, phase_reward_list: lad.phaseDrawn, buy_count: lad.buyCount,
    }),
    14282: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const b = bots[Math.floor(Math.random() * Math.max(1, bots.length))];
      lad.lastMatchBotId = b ? b.role_id : 0;
      const phaseCfg = (C.get('level_ladder_phase_json') || {})[lad.phase] || { lineup_type: 1201 };
      const lt = phaseCfg.lineup_type || 1201;
      const groupSizes = { 1201: [4, 4], 1202: [5, 5], 1203: [6, 6], 1204: [4, 4, 4], 1205: [5, 5, 5], 1206: [6, 6, 6] }[lt] || [4, 4];
      const target_camp_list = [];
      const target_hero_list = [];
      const matchUnitsByGroup = [];
      let uidSeq = 920001;
      for (let gi = 0; gi < groupSizes.length; gi++) {
        const cap = groupSizes[gi];
        const botPick = bots.length ? bots[(bots.indexOf(b) + gi) % bots.length] : null;
        const bt = botPick ? PVP.buildBotTeam(botPick) : null;
        const rawInfos = bt ? bt.heroInfos : [];
        const rawUnits = bt ? bt.battleUnits : [];
        const gCamp = [];
        const gUnits = [];
        for (let k = 0; k < cap && k < rawInfos.length; k++) {
          const uid = uidSeq++;
          const hi = Object.assign({}, rawInfos[k], { uid });
          const bu = Object.assign({}, rawUnits[k], { uid, pos: k + 1 });
          target_hero_list.push(hi);
          gCamp.push({ uid, pos: k + 1 });
          gUnits.push(bu);
        }
        target_camp_list.push({ group: gi + 1, hero_list: gCamp, trainer_treasure: {}, suit_camp: {} });
        matchUnitsByGroup.push(gUnits);
      }
      lad.lastMatchUnits = matchUnitsByGroup;
      send(14282, {
        result: 0, phase: lad.phase, dan: lad.dan, score: lad.score,
        role_info: b ? PVP.botSimpleRole(b) : PVP.mySimpleRole(),
        target_camp_list,
        target_hero_list,
        end_time: now() + 300,
      });
    },
    14283: (r, send) => {
      const dan = +r.dan || lad.dan;
      if (!lad.danDrawn.includes(dan)) {
        lad.danDrawn.push(dan);
        const cfg = ((C.get('level_ladder_duan_json') || {})[lad.phase] || {})[dan];
        BAG.giveItems((cfg && cfg.reward) || [[90, 200], [2, 150]], send);
      }
      send(14283, { result: 0, dan });
    },
    14284: (r, send) => {
      const num = +r.challege_num || 5;
      if (!lad.phaseDrawn.includes(num)) {
        lad.phaseDrawn.push(num);
        const cfg = ((C.get('level_ladder_duan_box_json') || {})[lad.phase] || {})[num];
        BAG.giveItems((cfg && cfg.reward) || [[20901, 30], [10012, 200]], send);
      }
      send(14284, { result: 0, challege_num: num });
    },
    14285: (r, send) => send(14285, { result: 0, battle_log_list: lad.logs.slice(0, 15) }),
    14286: (r, send) => {
      const n = Math.max(1, +r.buy_num || 1);
      BAG.takeItems([[2, n * 100]], send);
      lad.buyCount += n; lad.challengeCount += n;
      send(14286, { result: 0, challenge_count: n });
    },
    14287: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const b = bots.find(x => x.role_id === lad.lastMatchBotId) || bots[0];
      const phaseCfg = (C.get('level_ladder_phase_json') || {})[lad.phase] || { lineup_type: 1201 };
      const lt = phaseCfg.lineup_type || 1201;
      const myGroups = (ctx.getCampGroups ? ctx.getCampGroups(lt) : [{ group: 1, hero_list: ctx.lineup() }])
        .filter(g => g && g.hero_list && g.hero_list.length > 0);
      const botGroups = Array.isArray(lad.lastMatchUnits) && lad.lastMatchUnits.length
        ? lad.lastMatchUnits
        : [b ? PVP.buildBotTeam(b).battleUnits.slice(0, 4) : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), 12)];
      const rounds = Math.max(1, Math.min(myGroups.length || 1, botGroups.length || 1));
      const battles = [];
      let mergedStat = [];
      let wins = 0, losses = 0;
      let firstScript = null;
      for (let g = 0; g < rounds; g++) {
        const myU = (myGroups[g] && ctx.buildTeamFromHeroList)
          ? ctx.buildTeamFromHeroList(myGroups[g].hero_list)
          : ctx.myTeam();
        const myTeamG = myU.length ? myU : ctx.myTeam();
        const enTeamG = (botGroups[g] && botGroups[g].length) ? botGroups[g] : botGroups[0];
        const simG = B.simulate(myTeamG, enTeamG);
        if (simG.win) wins++; else losses++;
        const scG = B.buildScript(simG, 'bg_102', { report_type: 1, dun_type: 120 });
        if (!firstScript) firstScript = scG.battle_result_1;
        const bi = scG.battle_result_1.battles[0];
        if (bi) {
          bi.batch = g + 1;
          battles.push(bi);
        }
        if (g === 0) mergedStat = scG.battle_result_1.stat || [];
      }
      const overallWin = wins >= losses;
      const battleResult = Object.assign({}, firstScript, {
        battles,
        stat: mergedStat,
        result: overallWin ? 1 : 2,
      });
      lad.dailyTotal++; lad.phaseCount++; lad.seasonTotal++;
      if (lad.challengeCount > 0) lad.challengeCount--;
      const delta = overallWin ? 100 : -20;
      if (overallWin) { lad.dailyWin++; lad.seasonWin++; lad.winStreak++; } else lad.winStreak = 0;
      lad.score = Math.max(0, lad.score + delta);
      ladderAdvanceDan();
      const rew = overallWin ? [[90, 150], [1, 100000]] : [[90, 50], [1, 40000]];
      BAG.giveItems(rew, send);
      const speList = [{ id: 1, num: delta, desc: 'Điểm Thiên Thang' }];
      if (ctx.registerBattleReward) {
        ctx.registerBattleReward(battleResult.battle_id, {
          dun_type: 120,
          dun_id: lad.phase,
          items: toItems(rew),
          spe_list: speList,
          win: overallWin,
          skipGive: true,
        });
      }
      lad.logs.unshift({
        battle_id: battleResult.battle_id, battle_result: overallWin ? 1 : 2,
        score: lad.score, score_change: delta,
        role_info: b ? PVP.botSimpleRole(b) : PVP.mySimpleRole(), battle_time: now(),
      });
      send(14287, {
        result: 0, battle_result: battleResult,
        item_list: toItems(rew), spe_list: speList,
      });
    },

    // ----- Đấu Trường Địa Lao Mới / Underground New (14351–14380) -----
    14351: (r, send) => send(14351, unewInfoPayload()),
    14352: (r, send) => {
      ensureUnewHires();
      const h = unew.hires.find(x => x.hero.uid === +r.hero_uid);
      const bid = +r.berry_id || 70001;
      if (h && !h.unlock_berry_list.includes(bid)) h.unlock_berry_list.push(bid);
      send(14352, { result: 0, hero_uid: +r.hero_uid || 0, berry_id: bid });
    },
    14353: (r, send) => {
      ensureUnewHires();
      const hid = +r.hire_uid || 137;
      const card = DH.pickCardForHero(hid > 1000 ? Math.floor(hid / 10000) : hid, 200, true);
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildCustomFormation([{ pos: 1, card_id: card, lev: 220, uid: unew.nextHireUid++ }], baseHeroes, { scaleFactor: 1.0 });
      const hire = { hero: DH.unitToHeroInfo(units[0]), berry_id: 70001, berry_star: 5, stone_point: 18, berry_point: 5, weapon_point: 40, unlock_berry_list: [70001, 70002] };
      unew.hires.push(hire);
      if (unew.freeHireNum > 0) unew.freeHireNum--;
      send(14353, { result: 0, hire });
    },
    14354: (r, send) => {
      ensureUnewHires();
      (r.promote_list || []).forEach(p => {
        const h = unew.hires.find(x => x.hero.uid === p.id);
        if (!h) return;
        (p.hire_point_list || []).forEach(pt => {
          if (pt.type === 1) h.stone_point = pt.point_val;
          else if (pt.type === 2) h.weapon_point = pt.point_val;
          else if (pt.type === 3) h.berry_point = pt.point_val;
        });
      });
      send(14354, { result: 0 });
    },
    14355: (r, send) => send(14355, { result: 0, red_list: [{ type: 1, is_red: 1 }] }),
    14356: (r, send) => {
      ensureUnewHires();
      const h = unew.hires.find(x => x.hero.uid === +r.hero_uid);
      if (h) h.berry_id = +r.berry_id || 70001;
      send(14356, { result: 0, hero_uid: +r.hero_uid || 0, berry_id: +r.berry_id || 70001 });
    },
    14357: (r, send) => {
      ensureUnewHires();
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const scaleFactor = clamp(0.45 + unew.curId * 0.03, 0.45, 1.1);
      const enemy = DH.buildFormationFromBag(null, baseHeroes, { scaleFactor, lev: 120 + unew.curId * 10 });
      const sim = B.simulate(ctx.myTeam(), enemy);
      const script = B.buildScript(sim, 'bg_104');
      if (unew.remainNum > 0) unew.remainNum--;
      if (sim.win) {
        unew.curId++;
        BAG.giveItems([[93, 5], [94, 1500], [1, 100000], [10103, 5]], send);
      }
      send(14357, { result: 0, battle_result: script.battle_result_1 });
      send(14351, unewInfoPayload());
    },
    14358: (r, send) => { ensureUnewHires(); send(14358, { result: 0, hire_list: unew.hires }); },
    14359: (r, send) => {
      const id = +r.id || 1;
      if (!unew.drawList.includes(id)) {
        unew.drawList.push(id);
        BAG.giveItems([[94, 2000], [2, 200], [10006, 2]], send);
      }
      send(14359, { result: 0, id });
    },
    14361: (r, send) => {
      const tbl = C.get('underground_new_shop_json') || {};
      const list = Object.values(tbl).slice(0, 20).map((x, i) => ({
        uid: x.good_index || (i + 1), good_index: x.good_index || (i + 1),
        buy_count: unew.shopBuy[x.good_index] || 0, is_new: 0,
      }));
      send(14361, { result: 0, good_list: list });
    },
    14362: (r, send) => {
      const uid = +r.uid || 100, num = Math.max(1, +r.num || 1);
      const cfg = (C.get('underground_new_shop_json') || {})[uid];
      if (cfg && Array.isArray(cfg.price) && cfg.price.length) {
        const pay = BAG.takeItems(cfg.price.map(([id, c]) => [id, c * num]), send);
        if (!pay.ok) return send(14362, { result: 2, good_info: { uid, good_index: uid, buy_count: unew.shopBuy[uid] || 0, is_new: 0 } });
      }
      unew.shopBuy[uid] = (unew.shopBuy[uid] || 0) + num;
      BAG.giveItems(cfg && cfg.item ? cfg.item.map(([id, c]) => [id, c * num]) : [[93, 4 * num]], send);
      send(14362, { result: 0, good_info: { uid, good_index: uid, buy_count: unew.shopBuy[uid], is_new: 0 } });
    },
    14363: (r, send) => {
      const tbl = C.get('underground_new_guess_task_json') || {};
      const list = Object.values(tbl).map(t => ({
        id: t.task_id, finish_num: unew.guessCount, need_num: t.task_target || 2,
        status: unew.guessDrawn.includes(t.task_id) ? 2 : (unew.guessCount >= (t.task_target || 2) ? 1 : 0),
      }));
      send(14363, { result: 0, task_list: list });
    },
    14364: (r, send) => {
      const tid = +r.task_id || 101;
      if (!unew.guessDrawn.includes(tid)) {
        unew.guessDrawn.push(tid);
        const t = (C.get('underground_new_guess_task_json') || {})[tid];
        BAG.giveItems((t && t.task_reward) || [[92, 2]], send);
      }
      send(14364, { result: 0, task_id: tid });
    },
    14365: (r, send) => {
      unew.guessBetRole = +r.target_id || 1;
      unew.guessCount++;
      BAG.giveItems([[94, 500], [2, 50]], send);
      send(14365, { result: 0, target_id: unew.guessBetRole, participation_number: 128, atk_suppport_rate: 58, def_suppport_rate: 42 });
    },
    14366: (r, send) => { ensureUnewHires(); send(14366, { result: 0, hire_hero_list: unew.hires.map(x => x.hero) }); },
    14367: (r, send) => send(14367, { result: 0, hero_id_list: [] }),
    14368: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const b0 = bots[0], b1 = bots[1] || bots[0];
      const mkGuess = (b, rate) => {
        const bt0 = b ? PVP.buildBotTeam(b) : null;
        return {
          hero_list: bt0 ? bt0.heroInfos : [],
          camp_list: bt0 ? [{ group: 1, hero_list: bt0.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }] : [],
          role_icon: { face_id: b ? b.face_id : 1, frame_id: 0 },
          role_id: b ? b.role_id : 100001, role_name: b ? b.name : 'Red Kanto',
          support_rate: rate, power: b ? PVP.botSimpleRole(b).power : 3000000,
        };
      };
      send(14368, {
        result: 0, end_time: now() + 3600, participation_number: 120, battle_id: 0,
        battle_result: 0, status: 1, bet_role_id: unew.guessBetRole,
        atk: mkGuess(b0, 56), def: mkGuess(b1, 44),
      });
    },
    14369: (r, send) => send(14369, { result: 0, guess_log_list: unew.guessLogs }),
    14370: (r, send) => send(14370, {
      result: 0, status: 2, end_time: now() + 86400 * 6, next_start_time: now() + 86400 * 7,
      guess_status: 1, guess_start_time: now() - 600, is_red: 1,
    }),
    14371: (r, send) => send(14371, {
      result: 0, dan: unew.pvpDan, score: unew.pvpScore, weather: 58001,
      daily_win_count: unew.pvpDailyWin, daily_total_count: unew.pvpDailyTotal,
      season_win_count: unew.pvpSeasonWin, season_total_count: unew.pvpSeasonTotal,
      challenge_count: unew.pvpChallenge, win_streak_count: unew.pvpStreak,
      dan_achieve_reward_list: unew.pvpDanDrawn, reward_list: unew.pvpBoxDrawn,
      buy_count: unew.pvpBuy, srv_lev: 200,
    }),
    14372: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const b = bots[Math.floor(Math.random() * Math.max(1, bots.length))];
      unew.lastPvpBotId = b ? b.role_id : 0;
      const bt0 = b ? PVP.buildBotTeam(b) : null;
      send(14372, {
        result: 0, dan: unew.pvpDan, score: unew.pvpScore,
        role_info: b ? PVP.botSimpleRole(b) : PVP.mySimpleRole(),
        target_camp_list: bt0 ? [{ group: 1, hero_list: bt0.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }] : [],
        target_hero_list: bt0 ? bt0.heroInfos : [],
      });
    },
    14373: (r, send) => {
      const dan = +r.dan || unew.pvpDan;
      if (!unew.pvpDanDrawn.includes(dan)) {
        unew.pvpDanDrawn.push(dan);
        const cfg = (C.get('underground_new_dan_json') || {})[dan];
        BAG.giveItems((cfg && cfg.reward) || [[94, 500]], send);
      }
      send(14373, { result: 0, dan });
    },
    14374: (r, send) => {
      const id = +r.id || 1;
      if (!unew.pvpBoxDrawn.includes(id)) {
        unew.pvpBoxDrawn.push(id);
        const cfg = (C.get('underground_new_box_reward_json') || {})[id];
        BAG.giveItems((cfg && cfg.reward) || [[10103, 25], [2, 200]], send);
      }
      send(14374, { result: 0, id });
    },
    14375: (r, send) => send(14375, { result: 0, battle_log_list: unew.pvpLogs.slice(0, 15) }),
    14376: (r, send) => {
      const n = Math.max(1, +r.buy_num || 1);
      BAG.takeItems([[2, n * 50]], send);
      unew.pvpBuy += n; unew.pvpChallenge += n;
      send(14376, { result: 0, total_buy_count: unew.pvpBuy, challenge_count: unew.pvpChallenge });
    },
    14377: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const b = bots.find(x => x.role_id === unew.lastPvpBotId) || bots[0];
      const enemy = b ? PVP.buildBotTeam(b).battleUnits : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), 10);
      const sim = B.simulate(ctx.myTeam(), enemy);
      const script = B.buildScript(sim, 'bg_104');
      unew.pvpDailyTotal++; unew.pvpSeasonTotal++;
      if (unew.pvpChallenge > 0) unew.pvpChallenge--;
      const delta = sim.win ? 120 : -20;
      if (sim.win) { unew.pvpDailyWin++; unew.pvpSeasonWin++; unew.pvpStreak++; } else unew.pvpStreak = 0;
      unew.pvpScore = Math.max(0, unew.pvpScore + delta);
      unewPvpAdvanceDan();
      const rew = sim.win ? [[94, 800], [1, 100000]] : [[94, 300], [1, 40000]];
      BAG.giveItems(rew, send);
      unew.pvpLogs.unshift({
        battle_id: script.battle_result_1.battle_id, battle_result: sim.win ? 1 : 2,
        score: unew.pvpScore, score_change: delta,
        role_info: b ? PVP.botSimpleRole(b) : PVP.mySimpleRole(), battle_time: now(),
      });
      send(14377, { result: 0, battle_result: script.battle_result_1, item_list: toItems(rew), spe_list: [{ id: 1, num: delta, desc: 'Điểm Địa Lao PVP' }] });
    },
    14378: (r, send) => {
      const fl = Math.max(1, +r.floor || unew.curId);
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildFormationFromBag(null, baseHeroes, { scaleFactor: 0.6, lev: 120 + fl * 10 });
      send(14378, {
        result: 0,
        monster_list: units.map(u => ({ hero: DH.unitToHeroInfo(u), berry_id: 70001, berry_star: 5, stone_point: 18, berry_point: 5, weapon_point: 40, unlock_berry_list: [70001] })),
        enemyCamps: DH.unitsToCamp(units),
      });
    },
    14379: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = [
        { role_id: role.role_id || 1, name: role.name || 'Binh', lev: role.lev || 200, rank: 1, dun_num: unew.curId, role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, guild_name: (ctx.getGuildName && ctx.getGuildName()) || 'Thần Thú Hội', over_time: now(), power: PVP ? PVP.teamPower() : 5000000, battle_id: 0 },
        ...bots.map((b, i) => ({ role_id: b.role_id, name: b.name, lev: b.lev || 180, rank: i + 2, dun_num: 20 - i * 3, role_icon: { face_id: b.face_id || 1, frame_id: 0 }, guild_name: 'Hội Quán Kanto', over_time: now() - 600, power: PVP.botSimpleRole(b).power, battle_id: 0 })),
      ].sort((a, b) => b.dun_num - a.dun_num);
      rows.forEach((x, i) => { x.rank = i + 1; });
      const myR = rows.find(x => x.role_id === (role.role_id || 1));
      send(14379, { result: 0, my_rank: myR ? myR.rank : 1, my_floor: unew.curId, rank_list: rows });
    },
    14380: (r, send) => send(14380, { result: 0, hero_list: ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean) }),

    // ----- Giải Vô Địch Thế Giới / World Tournament (14391–14409) -----
    14391: (r, send) => send(14391, {
      result: 0, cur_stage: wt.curStage, group_id: wt.groupId, cur_group_id: clamp(wt.groupId, 1, 9),
      cur_dun_id: wt.curDunId, round: wt.round, sub_round: wt.subRound,
      round_battle_status: 1, cur_weather: 58001,
      round_begin_time: now() - 3600, round_end_time: now() + 86400 * 3,
      difficulty: wt.difficulty, remain_lineup_num: wt.remainLineup,
      first_week_end_time: now() + 86400 * 5, pvp_start_time: now() + 86400 * 5, is_red: 1,
    }),
    14392: (r, send) => {
      const tTbl = C.get('world_tournament_task_json') || {};
      const list = Object.values(tTbl).filter(x => x && x.group_id === wt.groupId).slice(0, 8).map(t => ({
        id: t.id, finish_num: t.value || 1, need_num: t.value || 1, status: 1,
      }));
      send(14392, { result: 0, task_list: list });
    },
    14393: (r, send) => send(14393, { result: 0 }),
    14394: (r, send) => {
      const did = wt.curDunId;
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const { cfg: dCfg, units } = DH.buildDunFormation(did, baseHeroes, { scaleFactor: 0.6 });
      const sim = B.simulate(ctx.myTeam(), units);
      const script = B.buildScript(sim, (dCfg && dCfg.scene) || 'bg_102');
      if (sim.win) {
        if (!wt.passedDuns.includes(did)) wt.passedDuns.push(did);
        const chRow = (C.get('world_tournament_challenge_json') || {})[did];
        const rew = (Array.isArray(chRow) && Array.isArray(chRow[7])) ? chRow[7] : [[1, 75000], [21300, 15], [96, 1]];
        BAG.giveItems(rew, send);
        wt.curDunId = getWtNextDun(did);
      }
      send(14394, { result: 0, battle_result: script.battle_result_1 });
      H[14391]({}, send);
    },
    14395: (r, send) => { wt.registered = 1; send(14395, { result: 0 }); },
    14396: (r, send) => {
      const mySr = PVP.mySimpleRole(), b0 = PVP.bots()[0];
      const mkBase = (sr, res) => ({ role_id: sr.role_id, role_name: sr.name, power: sr.power || 3000000, srv_id: 1, face_id: sr.role_icon.face_id || 1, frame_id: 0, battle_result: res });
      send(14396, {
        result: 0, round: +r.round || 1,
        battle_log_list: b0 ? [{ battle_id: 1, group_id: 1, session: 1, battle_time: now() - 600, atk_role: mkBase(mySr, 1), def_role: mkBase(PVP.botSimpleRole(b0), 2) }] : [],
      });
    },
    14397: (r, send) => {
      const mySr = PVP.mySimpleRole(), b0 = PVP.bots()[0];
      send(14397, {
        result: 0,
        group_list: b0 ? [{ group_id: 1, battle_id: 1, atk_role: simpleToTrainerRole(mySr, 2000), def_role: simpleToTrainerRole(PVP.botSimpleRole(b0), 1800) }] : [],
      });
    },
    14398: (r, send) => {
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === +r.role_id) || (PVP && PVP.bots()[0]);
      const bt0 = bot ? PVP.buildBotTeam(bot) : null;
      send(14398, {
        result: 0, lineup_type: 1, simple_role: bot ? PVP.botSimpleRole(bot) : PVP.mySimpleRole(),
        hero_list: bt0 ? bt0.heroInfos : [],
        camp_list: bt0 ? [{ group: 1, hero_list: bt0.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }] : [],
      });
    },
    14399: (r, send) => { if (wt.remainLineup > 0) wt.remainLineup--; send(14399, { result: 0, remain_lineup_num: wt.remainLineup }); },
    14400: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = [PVP.mySimpleRole(), ...bots.map(b => PVP.botSimpleRole(b))].map((sr, i) => ({
        role_id: sr.role_id, role_name: sr.name, lev: sr.lev || 180, power: sr.power || 3000000,
        srv_id: 1, rank: i + 1, face_id: sr.role_icon.face_id || 1, frame_id: 0,
      }));
      send(14400, { result: 0, group_id: +r.group_id || 1, rank_list: rows });
    },
    14401: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = [PVP.mySimpleRole(), ...bots.map(b => PVP.botSimpleRole(b))].map((sr, i) => ({
        base_rank_info: { role_id: sr.role_id, role_name: sr.name, lev: sr.lev || 180, power: sr.power || 3000000, srv_id: 1, rank: i + 1, face_id: sr.role_icon.face_id || 1, frame_id: 0 },
        dun_id: 3301001 + Math.max(0, 10 - i * 2), battle_id: 0, pass_time: now() - i * 600,
      }));
      send(14401, { result: 0, my_rank: 1, rank_list: rows });
    },
    14402: (r, send) => {
      const mySr = PVP.mySimpleRole(), b0 = PVP.bots()[0];
      const toWtRole = sr => ({ role_id: sr.role_id, role_name: sr.name, lev: sr.lev || 180, srv_id: 1, icon: sr.role_icon });
      send(14402, {
        result: 0, champion: mySr,
        schedule_list: b0 ? [{ round: 1, index: 1, battle_result: 1, battle_id: 1, atk_role: toWtRole(mySr), def_role: toWtRole(PVP.botSimpleRole(b0)) }] : [],
      });
    },
    14403: (r, send) => send(14403, { result: 0, round: wt.round, sub_round: wt.subRound }),
    14404: (r, send) => {
      const mySr = PVP.mySimpleRole();
      send(14404, {
        result: 0, period: wt.period, free_num: wt.freeNum, cur_num: wt.curNum,
        draw_ach_list: wt.drawAchList, is_need_choose: 0,
        num_list: [{ index: 1001, num: wt.curNum }], choose_list: wt.chooseList,
        king_simple_role: { role_id: mySr.role_id, name: mySr.name, face_id: mySr.role_icon.face_id || 1, frame_id: 0, srv_id: 1, power: mySr.power },
      });
    },
    14405: (r, send) => {
      const n = Math.max(1, +r.num || 1);
      if (n === 1 && wt.freeNum > 0) wt.freeNum--;
      else if (BAG.count(96) >= n) BAG.takeItems([[96, n]], send);
      else BAG.takeItems([[2, n * 1000]], send);
      wt.curNum += n;
      const rew = [];
      for (let i = 0; i < n; i++) {
        if (i === 0 && Math.random() < 0.15) {
          const cid = wt.chooseList[0] || 1170105;
          spawnCard(cid, send);
          rew.push({ type: 2, id: cid, num: 1 });
        } else {
          const pick = [[21300, 100], [21301, 5], [10006, 2], [2, 200]][Math.floor(Math.random() * 4)];
          BAG.giveItems([pick], send);
          rew.push({ type: 1, id: pick[0], num: pick[1] });
        }
      }
      send(14405, { result: 0, num: n, reward: rew });
    },
    14406: (r, send) => {
      if (Array.isArray(r.choose_list) && r.choose_list.length) wt.chooseList = r.choose_list;
      send(14406, { result: 0 });
    },
    14407: (r, send) => {
      const dn = +r.draw_num || 40;
      if (!wt.drawAchList.includes(dn)) {
        wt.drawAchList.push(dn);
        const cid = wt.chooseList[0] || 1170105;
        spawnCard(cid, send);
        send(14407, { result: 0, draw_num: dn, card_list: [{ type: 2, id: cid, num: 1 }] });
      } else {
        send(14407, { result: 1, draw_num: dn, card_list: [] });
      }
    },
    14408: (r, send) => send(14408, { result: 0, round: wt.round }),
    14409: (r, send) => send(14409, { result: 0, battle_id: 0, dun_list: wt.passedDuns.slice(-10) }),
  };

  function pushInit(send) {
    ensureUnewHires();
    H[14280]({}, send);
    H[14281]({}, send);
    H[14351]({}, send);
    H[14370]({}, send);
    H[14371]({}, send);
    H[14391]({}, send);
    H[14392]({}, send);
    H[14404]({}, send);
    H[14995]({}, send);
  }

  return {
    handlers: H,
    pushInit,
    dump: () => ({ v: 1, lad, unew, wt }),
    load: d => {
      if (!d) return;
      if (d.lad) Object.assign(lad, d.lad);
      if (d.unew) Object.assign(unew, d.unew);
      if (d.wt) Object.assign(wt, d.wt);
    },
  };
}

module.exports = { make };
