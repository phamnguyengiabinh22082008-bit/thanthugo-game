// Thần Thú GO – Hệ thống Liên Server: Tháp Chiến Đấu (14000–14006), Hải Đảo cũ (14070–14091),
// Đảo Du Hành / Island Travel (14181–14227) & Đảo Chiến Bang Mới / Cross Island New (14321–14346).
const C = require('./cfg');
const DH = require('./dun_helper');

const now = () => Math.floor(Date.now() / 1000);
const toItems = l => (l || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] } : { id: +x.id, num: +x.num });
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function make(ctx) { // ctx: { role, BAG, B, myTeam, lineup, heroOf, PVP, getGuildName }
  const { role, BAG, B, PVP } = ctx;

  // =========================================================================
  // 1. THÁP CHIẾN ĐẤU / BATTLE TOWER (14000–14006)
  // =========================================================================
  const bt = {
    battleTimes: 0,
    buyTimes: 0,
    buffIndex: 0,
    stage: 0,
    stageRewards: [],
  };

  function btOpponent() {
    const bots = PVP ? PVP.bots() : [];
    const b = bots[bt.stage % Math.max(1, bots.length)];
    return b ? PVP.botSimpleRole(b) : (PVP ? PVP.mySimpleRole() : { role_id: 100001, name: 'Red Kanto', role_icon: { face_id: 1, frame_id: 0 }, lev: 180, power: 2000000, vip_lev: 15, srv_id: 1 });
  }

  // =========================================================================
  // 2. HẢI ĐẢO CŨ / CROSS ISLAND (14070–14091)
  // =========================================================================
  const isl = {
    remainNum: 10,
    buyNum: 0,
    robNum: 5,
    score: 1200,
    nodes: {},         // id -> { id, type, ownerRoleId, ownerName, startTime, endTime }
    shopBuy: {},       // id -> count
    shopRefresh: 0,
    reports: [],
    supported: [],
  };

  function ensureOldIslands() {
    if (Object.keys(isl.nodes).length) return;
    const bots = PVP ? PVP.bots() : [];
    for (let id = 1; id <= 12; id++) {
      const b = bots[(id - 1) % Math.max(1, bots.length)];
      isl.nodes[id] = {
        id,
        type: id <= 2 ? 4 : (id <= 5 ? 3 : (id <= 8 ? 2 : 1)),
        ownerRoleId: b ? b.role_id : 0,
        ownerName: b ? b.name : '',
        startTime: now() - 1800,
        endTime: now() + 3600 * 6,
      };
    }
  }

  function oldNodeObj(n) {
    const isMe = n.ownerRoleId === (role.role_id || 1);
    const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === n.ownerRoleId);
    const sr = isMe ? (PVP ? PVP.mySimpleRole() : null) : (bot ? PVP.botSimpleRole(bot) : null);
    return {
      id: n.id,
      type: n.type,
      role_info: {
        role_id: sr ? sr.role_id : 0,
        name: sr ? sr.name : '',
        role_icon: sr ? sr.role_icon : { face_id: 1, frame_id: 0 },
        vip: sr ? (sr.vip_lev || 10) : 0,
        lev: sr ? (sr.lev || 150) : 0,
        power: sr ? (sr.power || 1000000) : 0,
        server_id: 1,
        guild_id: 1001,
        guild_name: isMe ? ((ctx.getGuildName && ctx.getGuildName()) || 'Thần Thú Hội') : 'Hội Quán Kanto',
        guild_icon: 1,
        start_time: n.startTime || now(),
        end_time: n.endTime || (now() + 3600 * 6),
        max_hp: 100,
        cur_hp: 100,
      },
      protect_time: 0,
      protect_role_id: 0,
      protect_role_name: '',
    };
  }

  // =========================================================================
  // 3. ĐẢO DU HÀNH / ISLAND TRAVEL (14181–14227)
  // =========================================================================
  const it = {
    allPveNum: 0,
    skillValue: 1500,
    canDrawSkill: 600,
    star: 0,
    taskLev: 1,
    duns: {},          // dun_id -> { star_flag, hero_uid, pass_num, is_boss_pass, harm_value }
    posHeroes: {},     // pos (1..8) -> { hero_uid, energy, dun_id }
    activeStars: [],   // global star blessings claimed
    activeSkills: [],  // skill_id from island_travel_skill_json
    tasksDrawn: [],
    groupName: 'Đội Thần Thú',
    guesses: [],
    supported: [],
  };

  function ensureTravelPos() {
    if (Object.keys(it.posHeroes).length) return;
    const ln = ctx.lineup().slice(0, 6);
    ln.forEach((l, i) => {
      it.posHeroes[i + 1] = { hero_uid: l.uid, energy: 20, dun_id: 0 };
    });
  }

  function travelDunList(floor) {
    const tbl = C.get('island_travel_dun_json') || {};
    const list = Object.values(tbl).filter(d => d && +d.floor === +floor).sort((a, b) => a.dun_id - b.dun_id);
    return list.map(d => {
      const s = it.duns[d.dun_id] || { star_flag: 0, hero_uid: 0, pass_num: 0, is_boss_pass: 0, harm_value: 0 };
      const mbList = Array.isArray(d.monster_bag_list) && d.monster_bag_list.length ? d.monster_bag_list : [10101];
      return {
        dun_id: d.dun_id,
        star_flag: s.star_flag,
        hero_uid: s.hero_uid,
        monster_bag_id: mbList[0],
        pass_num: s.pass_num,
        is_boss_pass: s.is_boss_pass,
        harm_value: s.harm_value,
      };
    });
  }

  // =========================================================================
  // 4. ĐẢO CHIẾN BANG MỚI / CROSS ISLAND NEW (14321–14346)
  // =========================================================================
  const inew = {
    score: 1500,
    devValue: 800,
    battleNum: 6,
    battleMaxNum: 6,
    buffValue: 1000,
    buffNum: 0,
    curArea: 1,
    maxArea: 5,
    teams: {},         // teamId (1..3) -> { heroUids: [], islandId: 0, debuffNum: 0 }
    islands: {},       // islandId -> { guildId, guildName, guards: [{ role_id, role_name, face_id, team_id, debuff_num }], protectTime }
    logs: [],
    battleLogs: [],
    challengeNum: 0,
    tasksDrawn: [],
  };

  function ensureIslandNew() {
    if (!Object.keys(inew.teams).length) {
      inew.teams[1] = { heroUids: ctx.lineup().map(l => l.uid), islandId: 0, debuffNum: 0 };
      inew.teams[2] = { heroUids: [], islandId: 0, debuffNum: 0 };
      inew.teams[3] = { heroUids: [], islandId: 0, debuffNum: 0 };
    }
    if (!Object.keys(inew.islands).length) {
      const arenaTbl = C.get('island_new_arena_json') || {};
      const bots = PVP ? PVP.bots() : [];
      for (const [k, cfg] of Object.entries(arenaTbl)) {
        const iid = +cfg.island_id || +k;
        const b = bots[iid % Math.max(1, bots.length)];
        inew.islands[iid] = {
          id: iid,
          area_id: cfg.area_id || 1,
          island_type: cfg.island_type || 1,
          guild_id: iid % 3 === 0 ? 1001 : 1002,
          guild_name: iid % 3 === 0 ? ((ctx.getGuildName && ctx.getGuildName()) || 'Thần Thú Hội') : 'Hội Quán Kanto',
          guards: b ? [{ role_id: b.role_id, role_icon: { face_id: b.face_id || 1, frame_id: 0 }, role_name: b.name, debuff_num: 0, team_id: 1 }] : [],
          protect_time: 0,
        };
      }
    }
  }

  function islandNewNodeObj(islObj) {
    return {
      id: islObj.id,
      status: 1,
      protect_time: islObj.protect_time || 0,
      protect_role_id: 0,
      protect_role_name: '',
      srv_id: 1,
      guild_id: islObj.guild_id || 1001,
      guild_name: islObj.guild_name || 'Thần Thú Hội',
      guild_icon: 1,
      total_power: (PVP ? PVP.teamPower() : 5000000) * Math.max(1, (islObj.guards || []).length),
      guard_info: islObj.guards || [],
      reward: [{ min: 5, items: [{ id: 34, num: 30 + (islObj.island_type || 1) * 10 }] }],
    };
  }

  function islandNewTeamList() {
    ensureIslandNew();
    return [1, 2, 3].map(tid => {
      const tm = inew.teams[tid] || { heroUids: [], islandId: 0, debuffNum: 0 };
      const hs = (tm.heroUids || []).map(u => ctx.heroOf(u)).filter(Boolean);
      return {
        team: tid,
        hero_list: hs,
        camp_list: [{ group: 1, hero_list: hs.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }],
        island_id: tm.islandId || 0,
        debuff_num: tm.debuffNum || 0,
        guard_num: tm.islandId ? 1 : 0,
      };
    });
  }

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const H = {
    // ----- Tháp Chiến Đấu / Battle Tower (14000–14006) -----
    14000: (r, send) => send(14000, { is_open: 1 }),
    14001: (r, send) => send(14001, {
      battle_times: clamp(bt.battleTimes, 0, 255),
      buy_times: bt.buyTimes,
      buff_index: clamp(bt.buffIndex, 0, 255),
      stage: clamp(bt.stage, 0, 12),
      battle_role: btOpponent(),
      stage_reward: bt.stageRewards,
    }),
    14002: (r, send) => {
      const next = clamp(bt.buffIndex + 1, 1, 6);
      const cfg = (C.get('cross_battle_tower_inspire_json') || {})[next];
      if (cfg && Array.isArray(cfg.cost)) BAG.takeItems(cfg.cost, send);
      bt.buffIndex = next;
      send(14002, { result: 0, buff_index: bt.buffIndex });
    },
    14003: (r, send) => {
      const n = Math.max(1, +r.buy_num || 1);
      BAG.takeItems([[2, n * 50]], send);
      bt.buyTimes += n;
      send(14003, { result: 0, buy_times: bt.buyTimes });
    },
    14004: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const b = bots[bt.stage % Math.max(1, bots.length)];
      const enemy = b ? PVP.buildBotTeam(b).battleUnits : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), bt.stage + 3);
      const buffMul = 1 + bt.buffIndex * 0.12;
      const myUnits = ctx.myTeam().map(u => {
        const at = Object.assign({}, u.attr);
        at[1] = Math.round((at[1] || 200000) * buffMul);
        at[2] = Math.round((at[2] || 30000) * buffMul);
        at[35] = Math.round((at[35] || 30000) * buffMul);
        return Object.assign({}, u, { attr: at });
      });
      const sim = B.simulate(myUnits, enemy);
      const script = B.buildScript(sim, 'bg_102');
      bt.battleTimes++;
      if (sim.win) {
        if (bt.stage < 12) bt.stage++;
        BAG.giveItems([[1, 120000], [2, 100], [34, 500]], send);
      }
      send(14004, { result: 0, battle_result: script.battle_result_1 });
      H[14001]({}, send);
    },
    14006: (r, send) => {
      const sid = +r.stage_id || 3;
      if (!bt.stageRewards.includes(sid)) {
        bt.stageRewards.push(sid);
        BAG.giveItems([[2, 200 * Math.max(1, Math.floor(sid / 3))], [10006, 2], [10103, 10]], send);
      }
      send(14006, { result: 0, stage_id: sid });
    },

    // ----- Hải Đảo Cũ / Cross Island (14070–14091) -----
    14070: (r, send) => send(14070, {
      guild_add: [{ num: 2, rate: 10 }, { num: 4, rate: 20 }],
      type_list: [1, 2, 3, 4].map(t => ({
        type: t, name: ['Đảo Thường', 'Đảo Trung', 'Đảo Cao', 'Đảo Huyền Thoại'][t - 1],
        icon: 'island_icon_' + t, reward: [{ min: 10, items: [{ id: 34, num: 20 * t }] }],
        power: 500000 * t, card_id: [1250315, 1460315, 1410315, 1740315][t - 1], desc: 'Đảo tài nguyên',
      })),
      rank_reward_list: [{ type: 1, reward_list: [{ rank: 1, reward: [{ id: 2, num: 1000 }, { id: 34, num: 5000 }], desc: 'Hạng 1' }] }],
      buy_price: [{ num: 1, price: [{ id: 2, num: 50 }] }, { num: 2, price: [{ id: 2, num: 100 }] }],
      title: 'Hải Đảo Liên Server',
      reward_preview: [{ id: 34, num: 1000 }, { id: 2, num: 500 }, { id: 10055, num: 5 }],
      refresh_cost: [{ min_num: 1, max_num: 99, cost: [{ id: 2, num: 100 }] }],
    }),
    14071: (r, send) => send(14071, {
      status: 1, has_reward: 1, status_end_time: now() + 86400 * 3,
      remain_num: isl.remainNum, buy_num: isl.buyNum, total_page: 2,
      rob_num: isl.robNum, score: isl.score, red_status: 1, rob_status: 1,
    }),
    14072: (r, send) => {
      ensureOldIslands();
      const page = Math.max(1, +r.cur_page || 1);
      const all = Object.values(isl.nodes).sort((a, b) => a.id - b.id);
      const slice = all.slice((page - 1) * 6, page * 6);
      send(14072, { result: 0, total_page: 2, cur_page: page, node_list: slice.map(oldNodeObj) });
    },
    14073: (r, send) => {
      ensureOldIslands();
      const n = isl.nodes[+r.id || 1] || isl.nodes[1];
      send(14073, { result: 0, node_info: oldNodeObj(n) });
    },
    14074: (r, send) => {
      ensureOldIslands();
      const id = +r.id || 1;
      const n = isl.nodes[id] || isl.nodes[1];
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === n.ownerRoleId) || (PVP && PVP.bots()[0]);
      const enemy = bot ? PVP.buildBotTeam(bot).battleUnits : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), 10);
      const sim = B.simulate(ctx.myTeam(), enemy);
      const script = B.buildScript(sim, 'bg_102');
      if (isl.remainNum > 0) isl.remainNum--;
      if (sim.win) {
        n.ownerRoleId = role.role_id || 1;
        n.ownerName = role.name || 'Binh';
        n.startTime = now();
        n.endTime = now() + 3600 * 6;
        isl.score += 200;
        BAG.giveItems([[34, 600], [1, 100000]], send);
      }
      send(14074, { result: 0, id, battle_result: script.battle_result_1 });
    },
    14075: (r, send) => { ensureOldIslands(); send(14075, { node: oldNodeObj(isl.nodes[+r.id || 1] || isl.nodes[1]) }); },
    14076: (r, send) => {
      BAG.giveItems([[34, 800], [1, 120000]], send);
      send(14076, { result: 0, id: +r.id || 1 });
    },
    14077: (r, send) => {
      const n = Math.max(1, +r.num || 1);
      BAG.takeItems([[2, n * 50]], send);
      isl.buyNum += n; isl.remainNum += n;
      send(14077, { result: 0, buy_num: isl.buyNum, remain_num: isl.remainNum });
    },
    14078: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = [
        { rank: 1, plat_id: 1, server_id: 1, role_id: role.role_id || 1, role_lev: role.lev || 200, name: role.name || 'Binh', role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, power: PVP ? PVP.teamPower() : 5000000, value: isl.score },
        ...bots.map((b, i) => ({ rank: i + 2, plat_id: 1, server_id: 1, role_id: b.role_id, role_lev: b.lev || 180, name: b.name, role_icon: { face_id: b.face_id || 1, frame_id: 0 }, power: PVP.botSimpleRole(b).power, value: 1800 - i * 250 })),
      ].sort((a, b) => b.value - a.value);
      rows.forEach((x, i) => { x.rank = i + 1; });
      send(14078, { rank_list: rows, my_rank_value: isl.score, rank_item_id: 34 });
    },
    14079: (r, send) => send(14079, { report_list: isl.reports }),
    14080: (r, send) => {
      const rew = [[34, 1500], [2, 300], [10055, 2]];
      BAG.giveItems(rew, send);
      send(14080, { result: 0, reward: toItems(rew) });
    },
    14081: (r, send) => {
      const cfg = C.get('island_new_shop_json') || {};
      const items = Object.values(cfg).map(x => ({
        id: x.index, shop_type: x.shop_type || 1, item: toItems(x.item), discount: x.discount || 10,
        cost: toItems(x.cost), max_num: x.max_time || 5, num: isl.shopBuy[x.index] || 0, act_discount: 0,
      }));
      send(14081, {
        shop_type_list: [{ shop_type: 1, name: 'Tiệm Pet', act_redirect: '' }, { shop_type: 2, name: 'Tiệm Ngọc', act_redirect: '' }],
        item_list: items, day_refresh_num: isl.shopRefresh, next_refresh_time: now() + 86400,
      });
    },
    14082: (r, send) => {
      const id = +r.id || 101, num = Math.max(1, +r.num || 1);
      const cfg = Object.values(C.get('island_new_shop_json') || {}).find(x => x.index === id);
      if (cfg && Array.isArray(cfg.cost)) BAG.takeItems(cfg.cost.map(([cid, c]) => [cid, c * num]), send);
      isl.shopBuy[id] = (isl.shopBuy[id] || 0) + num;
      BAG.giveItems(cfg && cfg.item ? cfg.item.map(([cid, c]) => [cid, c * num]) : [[40037, 10 * num]], send);
      send(14082, { result: 0, id, num });
    },
    14083: (r, send) => { isl.shopRefresh++; isl.shopBuy = {}; send(14083, { result: 0 }); },
    14084: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const list = bots.map((b, i) => ({
        role_id: b.role_id, name: b.name, role_icon: { face_id: b.face_id || 1, frame_id: 0 },
        lev: b.lev || 180, rank: i + 1, power: PVP.botSimpleRole(b).power, score: 1500 - i * 180, status: 1, guild_name: 'Hội Quán Kanto',
      }));
      send(14084, { result: 0, page: +r.page || 1, rank: 1, score: isl.score, harm: 500000, role_list: list });
    },
    14085: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = bots.map((b, i) => ({ rank: i + 1, plat_id: 1, server_id: 1, role_id: b.role_id, role_lev: b.lev || 180, name: b.name, role_icon: { face_id: b.face_id || 1, frame_id: 0 }, score: 1600 - i * 200, total_harm: 1000000 - i * 100000 }));
      send(14085, { result: 0, score: isl.score, harm: 800000, role_list: rows });
    },
    14086: (r, send) => send(14086, {
      result: 0, score: isl.score, harm: 1200000,
      role_list: [{ rank: 1, plat_id: 1, server_id: 1, guild_id: 1001, guild_name: (ctx.getGuildName && ctx.getGuildName()) || 'Thần Thú Hội', guild_icon: 1, score: 4500, total_harm: 3500000 }],
    }),
    14087: (r, send) => {
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === +r.role_id) || (PVP && PVP.bots()[0]);
      const enemy = bot ? PVP.buildBotTeam(bot).battleUnits : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), 10);
      const sim = B.simulate(ctx.myTeam(), enemy);
      const script = B.buildScript(sim, 'bg_102');
      if (sim.win) { isl.score += 180; BAG.giveItems([[34, 500], [1, 100000]], send); }
      send(14087, { result: 0, role_id: +r.role_id || 0, score: isl.score, battle_result: script.battle_result_1 });
    },
    14088: (r, send) => {
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === +r.role_id) || (PVP && PVP.bots()[0]);
      const bt0 = bot ? PVP.buildBotTeam(bot) : null;
      send(14088, { result: 0, role_id: +r.role_id || 0, hero_list: bt0 ? bt0.heroInfos : [], camp_list: bt0 ? [{ group: 1, hero_list: bt0.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }] : [], claw_lev: 50 });
    },
    14089: (r, send) => {
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === +r.role_id) || (PVP && PVP.bots()[0]);
      const bt0 = bot ? PVP.buildBotTeam(bot) : null;
      send(14089, { result: 0, role_id: +r.role_id || 0, node_id: +r.node_id || 1, hero_list: bt0 ? bt0.heroInfos : [], camp_list: bt0 ? [{ group: 1, hero_list: bt0.heroInfos.map((h, i) => ({ uid: h.uid, pos: i + 1 })), trainer_treasure: {}, suit_camp: {} }] : [], claw_lev: 50 });
    },
    14090: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      send(14090, {
        result: 0, support_role_list: isl.supported, my_rank: 1,
        role_list: bots.slice(0, 3).map((b, i) => ({ rank: i + 1, role_id: b.role_id, name: b.name, fashion_use_list: [], srv_id: 1, power: PVP.botSimpleRole(b).power, score: 1600 - i * 150, total_harm: 900000 })),
      });
    },
    14091: (r, send) => {
      const rid = +r.role_id || 0;
      if (rid && !isl.supported.includes(rid)) { isl.supported.push(rid); BAG.giveItems([[2, 100]], send); }
      send(14091, { result: 0, support_role_list: isl.supported });
    },

    // ----- Đảo Du Hành / Island Travel (14181–14227) -----
    14181: (r, send) => send(14181, {
      status: 1, status_end_time: now() + 86400 * 6,
      reward_list: [{ id: 13006, num: 2 }, { id: 88, num: 10 }, { id: 2, num: 500 }],
      red_list: [{ type: 1 }],
    }),
    14182: (r, send) => send(14182, {
      result: 0, all_pve_num: it.allPveNum, skill_value: it.skillValue,
      hour_skill_value: 200, can_draw_skill_value: it.canDrawSkill,
      star: it.star, task_lev: it.taskLev, open_day: 30,
    }),
    14183: (r, send) => {
      const did = +r.dun_id || 1001;
      const dCfg = (C.get('island_travel_dun_json') || {})[did];
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const scaleFactor = clamp(0.45 + ((dCfg && dCfg.floor) || 1) * 0.05, 0.45, 1.0);
      const enemyUnits = DH.buildFormationFromBag(null, baseHeroes, { scaleFactor, lev: 200 });
      const sim = B.simulate(ctx.myTeam(), enemyUnits);
      const script = B.buildScript(sim, 'bg_103');
      if (sim.win) {
        it.allPveNum++;
        const prev = it.duns[did] || { star_flag: 0, hero_uid: 0, pass_num: 0, is_boss_pass: 0, harm_value: 0 };
        const addedStars = prev.star_flag < 7 ? 3 - [1, 2, 4].filter(b => prev.star_flag & b).length : 0;
        prev.star_flag = 7; // 3 sao (1|2|4)
        prev.pass_num++;
        prev.is_boss_pass = 1;
        prev.harm_value = Math.max(prev.harm_value, (sim.stats && sim.stats.dmgMine) || 500000);
        it.duns[did] = prev;
        it.star += addedStars;
        it.skillValue += 250;
        BAG.giveItems([[27, 100000], [20601, 100], [88, 2], [2, 100]], send);
      }
      send(14183, { result: 0, dun_id: did, battle_result: script.battle_result_1 });
    },
    14191: (r, send) => {
      ensureTravelPos();
      const pos_list = [];
      const hero_list = [];
      for (let p = 1; p <= 8; p++) {
        const slot = it.posHeroes[p] || { hero_uid: 0, energy: 20, dun_id: 0 };
        pos_list.push({ pos: p, hero_uid: slot.hero_uid, energy: slot.energy, is_lock: 0, dun_id: slot.dun_id });
        if (slot.hero_uid) { const h = ctx.heroOf(slot.hero_uid); if (h) hero_list.push(h); }
      }
      send(14191, { result: 0, hero_list, pos_list });
    },
    14192: (r, send) => {
      const fl = clamp(+r.floor || 1, 1, 10);
      send(14192, { result: 0, floor: fl, dun_list: travelDunList(fl) });
    },
    14193: (r, send) => send(14193, { result: 0, global_star: Math.max(120, it.star + 100), active_list: it.activeStars }),
    14194: (r, send) => {
      const sn = +r.star_num || 30;
      if (!it.activeStars.includes(sn)) { it.activeStars.push(sn); BAG.giveItems([[2, 150], [13006, 1]], send); }
      send(14194, { result: 0, star_num: sn });
    },
    14196: (r, send) => send(14196, {
      result: 0, task_lev: +r.task_lev || it.taskLev, lev_status: 1,
      task_list: [
        { id: 1, value: it.allPveNum, target_value: 1, status: it.tasksDrawn.includes(1) ? 2 : (it.allPveNum >= 1 ? 1 : 0), desc: 'Vượt 1 ải Đảo Du Hành', reward_list: [{ id: 2, num: 100 }], redirect: '' },
        { id: 2, value: it.star, target_value: 3, status: it.tasksDrawn.includes(2) ? 2 : (it.star >= 3 ? 1 : 0), desc: 'Đạt 3 sao Đảo Du Hành', reward_list: [{ id: 2, num: 150 }], redirect: '' },
      ],
      lev_list: [1, 2, 3].map(lv => ({ lev: lv, reward_list: [{ id: 2, num: 200 * lv }, { id: 13006, num: 1 }] })),
    }),
    14197: (r, send) => {
      const id = +r.task_id || 1;
      if (!it.tasksDrawn.includes(id)) { it.tasksDrawn.push(id); BAG.giveItems([[2, 150]], send); }
      send(14197, { result: 0, task_id: id });
    },
    14198: (r, send) => { it.taskLev++; BAG.giveItems([[2, 300], [13006, 1]], send); send(14198, { result: 0, task_lev: it.taskLev }); },
    14199: (r, send) => { it.skillValue += it.canDrawSkill; it.canDrawSkill = 0; send(14199, { result: 0, skill_value: it.skillValue }); },
    14200: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = bots.map((b, i) => ({
        rank: i + 1, simple_role: PVP.botSimpleRole(b), value: 30 - i * 4,
        hero_list: [], camp_list: [], is_support: it.supported.includes(b.role_id) ? 1 : 0,
      }));
      send(14200, {
        result: 0, rank_type: 1, rank_list: rows, my_rank: 1,
        reward_list: [{ rank: 1, reward: [{ id: 80034, num: 1 }], desc: 'Hạng 1' }],
        remain_support_num: 5, my_rank_value: it.star,
      });
    },
    14202: (r, send) => {
      const did = +r.dun_id || 1001, uid = +r.hero_uid || 0;
      const cur = it.duns[did] || { star_flag: 0, hero_uid: 0, pass_num: 0, is_boss_pass: 0, harm_value: 0 };
      cur.hero_uid = +r.action_type === 2 ? 0 : uid;
      it.duns[did] = cur;
      send(14202, { result: 0, dun_id: did, hero_uid: cur.hero_uid });
    },
    14203: (r, send) => send(14203, {
      result: 0,
      skill_type_list: [1, 2, 3, 4, 5].map(rt => ({
        skill_race_type: rt, skill_type_lev: 1,
        active_skill_list: it.activeSkills.filter(sid => Math.floor(sid / 1000) === rt),
        attr_list: [], ext_attr_list: [],
      })),
    }),
    14204: (r, send) => {
      const sid = +r.skill_id || 1011;
      if (!it.activeSkills.includes(sid)) it.activeSkills.push(sid);
      send(14204, { result: 0, skill_id: sid });
    },
    14205: (r, send) => {
      ensureTravelPos();
      const pos = clamp(+r.pos || 1, 1, 8), uid = +r.hero_uid || 0;
      it.posHeroes[pos] = { hero_uid: uid, energy: 20, dun_id: 0 };
      send(14205, { result: 0, hero_uid: uid, pos });
    },
    14206: (r, send) => {
      const pos = clamp(+r.pos || 1, 1, 8);
      if (it.posHeroes[pos]) it.posHeroes[pos].hero_uid = 0;
      send(14206, { result: 0, pos });
    },
    14221: (r, send) => {
      const mySr = PVP ? PVP.mySimpleRole() : { role_id: 1, name: role.name || 'Binh', role_icon: role.role_icon, lev: role.lev, power: role.power, vip_lev: 15, srv_id: 1 };
      const b0 = PVP && PVP.bots()[0];
      send(14221, {
        result: 0, battle_time: now() + 3600, name: it.groupName, king_role_id: role.role_id || 1,
        role_list: [{ pos: 1, role: mySr, hero_list: [], camp_list: [], battle_id: 0, battle_result: 1, battle_pos_type: 1 }],
        target_king_role_id: b0 ? b0.role_id : 100001, target_name: 'Đội Kanto',
        target_role_list: b0 ? [{ pos: 1, role: PVP.botSimpleRole(b0), hero_list: [], camp_list: [], battle_id: 0, battle_result: 2, battle_pos_type: 1 }] : [],
        guess_list: it.guesses, battle_result: 1,
      });
    },
    14222: (r, send) => { it.groupName = String(r.new_name || it.groupName).slice(0, 20); send(14222, { result: 0, new_name: it.groupName }); },
    14223: (r, send) => send(14223, { result: 0 }),
    14224: (r, send) => {
      it.guesses.push({ pos: +r.pos || 1, role_id: +r.role_id || 1, is_win: +r.is_win || 1, value: +r.star_num || 10 });
      send(14224, { result: 0, pos: +r.pos || 1, role_id: +r.role_id || 1, is_win: +r.is_win || 1, star_num: +r.star_num || 10, remain_star_num: Math.max(0, it.star) });
    },
    14225: (r, send) => {
      const rid = +r.role_id || 0;
      if (rid && !it.supported.includes(rid)) { it.supported.push(rid); BAG.giveItems([[2, 80]], send); }
      send(14225, { result: 0, role_id: rid });
    },
    14226: (r, send) => send(14226, { result: 0, hero_list: ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean) }),
    14227: (r, send) => {
      const rec = B.getBattleLog(+r.log_id);
      send(14227, { result: rec ? 0 : 1, log_id: +r.log_id || 0, data: rec ? rec.data : { battle_id: 0, max_big_round_num: 15, battles: [], stat: [], result: 1, bg_map: 'bg_102', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 }, guide_group_list: [], show_flag: 0 } });
    },

    // ----- Đảo Chiến Bang Mới / Cross Island New (14321–14346) -----
    14321: (r, send) => send(14321, { result: 0, status: 2, status_end_time: now() + 86400 * 6, red: 1 }),
    14322: (r, send) => {
      ensureIslandNew();
      send(14322, {
        result: 0, world_lev: 200, cur_weather: 58001, score: inew.score, rank: 1,
        dev_value: inew.devValue, battle_num: inew.battleNum, battle_max_num: inew.battleMaxNum,
        next_recover_time: now() + 3600, max_area: inew.maxArea, cur_area: inew.curArea,
        lineup_team_flag: 1, tip: 0,
      });
    },
    14323: (r, send) => {
      ensureIslandNew();
      const aid = +r.area_id || 1;
      inew.curArea = aid;
      const list = Object.values(inew.islands).filter(x => x.area_id === aid).map(islandNewNodeObj);
      send(14323, { result: 0, area_id: aid, island_list: list });
    },
    14324: (r, send) => {
      ensureIslandNew();
      const islObj = inew.islands[+r.id || 1] || Object.values(inew.islands)[0];
      send(14324, { result: 0, island: islandNewNodeObj(islObj) });
    },
    14325: (r, send) => send(14325, { result: 0, team_list: islandNewTeamList() }),
    14326: (r, send) => {
      ensureIslandNew();
      (r.team_info || []).forEach(ti => {
        const tid = clamp(+ti.team || 1, 1, 3);
        const uids = ((ti.camp_group_list && ti.camp_group_list[0] && ti.camp_group_list[0].hero_list) || []).map(x => x.uid).filter(u => ctx.heroOf(u));
        inew.teams[tid] = Object.assign(inew.teams[tid] || { islandId: 0, debuffNum: 0 }, { heroUids: uids });
      });
      send(14326, { result: 0, lineup_team_flag: 1, team_list: islandNewTeamList() });
    },
    14327: (r, send) => {
      ensureIslandNew();
      const tid = clamp(+r.team_id || 1, 1, 3), iid = +r.island_id || 1, pos = +r.pos || 1;
      const tm = inew.teams[tid];
      if (tm) tm.islandId = iid;
      const islObj = inew.islands[iid];
      if (islObj) {
        islObj.guards = (islObj.guards || []).filter(g => g.role_id !== (role.role_id || 1));
        islObj.guards.push({ role_id: role.role_id || 1, role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, role_name: role.name || 'Binh', debuff_num: 0, team_id: tid });
        islObj.guild_name = (ctx.getGuildName && ctx.getGuildName()) || 'Thần Thú Hội';
      }
      send(14327, { result: 0, team_id: tid, island_id: iid, pos });
    },
    14328: (r, send) => {
      ensureIslandNew();
      const list = [1, 2, 3].map(tid => {
        const tm = inew.teams[tid] || { heroUids: [], islandId: 0, debuffNum: 0 };
        const h0 = tm.heroUids[0] && ctx.heroOf(tm.heroUids[0]);
        return { team: tid, lev: h0 ? h0.lev : 200, card_id: h0 ? h0.card_id : 1460315, debuff_num: tm.debuffNum || 0, island_id: tm.islandId || 0 };
      });
      send(14328, { result: 0, buff_value: inew.buffValue, guard_time: 3600, expect_buff_value: 250, buff_num: inew.buffNum, team_list: list });
    },
    14329: (r, send) => {
      inew.buffNum = Math.min(4, inew.buffNum + 1);
      inew.buffValue = Math.max(0, inew.buffValue - 250);
      send(14329, { result: 0, buff_num: inew.buffNum, buff_value: inew.buffValue });
    },
    14330: (r, send) => {
      const tid = clamp(+r.team_id || 1, 1, 3);
      if (inew.teams[tid]) inew.teams[tid].debuffNum = 0;
      send(14330, { result: 0, debuff_num: 0, team_id: tid, buff_value: inew.buffValue });
    },
    14331: (r, send) => send(14331, { result: 0, log_list: inew.logs }),
    14332: (r, send) => { BAG.giveItems([[34, 800], [2, 150]], send); inew.logs = []; send(14332, { result: 0 }); },
    14333: (r, send) => {
      ensureIslandNew();
      const list = Object.values(inew.islands).slice(0, 8).map(islandNewNodeObj);
      send(14333, { result: 0, type: +r.type || 1, island_list: list });
    },
    14334: (r, send) => {
      ensureIslandNew();
      const iid = +r.island_id || 1;
      send(14334, { result: 0, island_id: iid, island: islandNewNodeObj(inew.islands[iid] || Object.values(inew.islands)[0]) });
    },
    14335: (r, send) => send(14335, { result: 0, island_new_battle_log_list: inew.battleLogs }),
    14336: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = [
        { rank: 1, role_id: role.role_id || 1, srv_id: 1, name: role.name || 'Binh', role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, power: PVP ? PVP.teamPower() : 5000000, score: inew.score },
        ...bots.map((b, i) => ({ rank: i + 2, role_id: b.role_id, srv_id: 1, name: b.name, role_icon: { face_id: b.face_id || 1, frame_id: 0 }, power: PVP.botSimpleRole(b).power, score: 1800 - i * 250 })),
      ].sort((a, b) => b.score - a.score);
      rows.forEach((x, i) => { x.rank = i + 1; });
      const myR = rows.find(x => x.role_id === (role.role_id || 1));
      send(14336, { result: 0, my_rank: myR ? myR.rank : 1, my_score: inew.score, rank_list: rows });
    },
    14337: (r, send) => {
      const tTbl = C.get('island_new_task_json') || {};
      const list = Object.values(tTbl).map(t => ({
        id: t.id,
        status: inew.tasksDrawn.includes(t.id) ? 2 : (inew.challengeNum >= t.num ? 1 : 0),
        val: inew.challengeNum,
        reward: toItems(t.reward),
        desc: t.desc || '',
      }));
      send(14337, { result: 0, challenge_num: inew.challengeNum, task_list: list });
    },
    14338: (r, send) => {
      const id = +r.id || 1;
      if (!inew.tasksDrawn.includes(id)) {
        inew.tasksDrawn.push(id);
        const t = (C.get('island_new_task_json') || {})[id];
        BAG.giveItems((t && t.reward) || [[2, 100]], send);
      }
      send(14338, { result: 0, id });
    },
    14341: (r, send) => {
      ensureIslandNew();
      const iid = +r.id || 1, tid = clamp(+r.team_id || 1, 1, 3), cost = Math.max(1, +r.cost_num || 1);
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const enemy = DH.buildFormationFromBag(10500004, baseHeroes, { scaleFactor: 0.6 });
      const sim = B.simulate(ctx.myTeam(), enemy);
      const script = B.buildScript(sim, 'bg_102');
      inew.challengeNum++;
      if (inew.battleNum > 0) inew.battleNum = Math.max(0, inew.battleNum - cost);
      if (sim.win) { inew.score += 250; BAG.giveItems([[34, 600], [1, 120000]], send); }
      send(14341, {
        result: 0, battle_result: script.battle_result_1, id: iid, team_id: tid,
        debuff_num: 0, result_status: sim.win ? 1 : 2, protect_time: now() + 300, old_island_id: 0, cost_num: cost,
      });
    },
    14342: (r, send) => {
      ensureIslandNew();
      const iid = +r.id || 1, tid = clamp(+r.team_id || 1, 1, 3), cost = Math.max(1, +r.cost_num || 1);
      const bot = PVP && PVP.bots()[0];
      const enemy = bot ? PVP.buildBotTeam(bot).battleUnits : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), 10);
      const sim = B.simulate(ctx.myTeam(), enemy);
      inew.challengeNum++;
      if (sim.win) { inew.score += 300; BAG.giveItems([[34, 800], [2, 100]], send); }
      const target_list = bot ? [{
        group_index: 1, pos: 1,
        role_info: {
          role_id: bot.role_id, role_name: bot.name, role_icon: { face_id: bot.face_id || 1, frame_id: 0 },
          srv_id: 1, power: PVP.botSimpleRole(bot).power, fashion_use_list: [], lev: bot.lev || 180,
          hero_list: (bot.cards || []).slice(0, 6).map((c, i) => ({ card_id: c, pos: i + 1, lev: bot.lev || 180 })),
          trainer_treasure: {}, suit_camp: {},
        },
        battle_result: sim.win ? 1 : 2, my_debuff_num: 0, score_change: sim.win ? 300 : 50,
      }] : [];
      send(14342, {
        result: 0, id: iid, team_id: tid, debuff_num: 0, target_list,
        score_change: sim.win ? 300 : 50, score: inew.score,
        result_status: sim.win ? 1 : 2, protect_time: now() + 300, old_island_id: 0, cost_num: cost,
      });
    },
    14343: (r, send) => {
      Object.values(inew.teams).forEach(t => { t.islandId = 0; });
      send(14343, { result: 0, team_list: islandNewTeamList() });
    },
    14344: (r, send) => send(14344, { result: 0 }),
    14345: (r, send) => {
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === +r.role_id) || (PVP && PVP.bots()[0]);
      const bt0 = bot ? PVP.buildBotTeam(bot) : null;
      send(14345, {
        result: 0, team_id: +r.team_id || 1,
        t_role: bot ? PVP.botSimpleRole(bot) : PVP.mySimpleRole(),
        hero_list: bt0 ? bt0.heroInfos : [], trainer_treasure: {}, suit_camp: {},
        team_power: bot ? PVP.botSimpleRole(bot).power : 5000000,
      });
    },
    14346: (r, send) => send(14346, { result: 0, island_id: +r.island_id || 1 }),
  };

  function pushInit(send) {
    ensureOldIslands();
    ensureTravelPos();
    ensureIslandNew();
    H[14000]({}, send);
    H[14001]({}, send);
    H[14070]({}, send);
    H[14071]({}, send);
    H[14181]({}, send);
    H[14321]({}, send);
  }

  return {
    handlers: H,
    pushInit,
    dump: () => ({ v: 1, bt, isl, it, inew }),
    load: d => {
      if (!d) return;
      if (d.bt) Object.assign(bt, d.bt);
      if (d.isl) Object.assign(isl, d.isl);
      if (d.it) Object.assign(it, d.it);
      if (d.inew) Object.assign(inew, d.inew);
    },
  };
}

module.exports = { make };
