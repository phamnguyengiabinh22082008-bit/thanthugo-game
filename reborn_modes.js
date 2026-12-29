// Thần Thú GO – Đợt 7 (Reborn & Missing Modes từ phân tích YouTube):
// - Hồi sinh tướng 100% hoàn trả nguyên liệu (5071, 5073, 5018)
// - Boss Thế Giới (11000, 11001, 11003) đánh thật + BXH cá nhân & Hội cùng bot
// - Điện Tinh Linh (12100–12104) 6 ghế canh giữ bởi bot, thách đấu chiếm ghế
// - Đập Trứng Vàng (6001–6010) quay x1/x10, bảo hiểm 20 lần pet chủ đề, BXH bot
// - Nhà Pet (6050–6063) sinh trứng, mở trứng, ghép pet lên bậc, cửa hàng Nhà Pet
// - Giải Vô Địch Liên Server vòng 64 / 16 / Chung Kết & Cá cược (14105, 14110, 14120, 14125, 14126)
const C = require('./cfg'), TB = require('./battle_tables.json'), DH = require('./dun_helper');
const now = () => Math.floor(Date.now() / 1000);

function make(ctx) { // ctx: { role, heroOf, lineup, myTeam, heroes, BASE_N, POOL, BAG, G, LV, B, PVP, getGuildName, hub }
  const { role, heroOf, BAG, G, LV, B, PVP, hub } = ctx;

  const st = {
    // Boss Thế Giới
    wbTimes: 5,
    wbScore: 0,
    wbDrawn: [],
    // Điện Tinh Linh (6 ghế 1..6)
    shrineSeats: {}, // pos -> { role_id, adv_times }
    shrineLogs: {},  // pos -> [battle_simple_log]
    // Đập Trứng Vàng
    eggScore: 0,
    eggFree: 3,
    eggRf: 0,
    eggThemeIdx: 0,
    eggPity: 0,
    eggDrawnScores: [],
    eggHistory: [],
    // Nhà Pet (lưới 3x4: pos = 10*row + col -> 11..13, 21..23, 31..33, 41..43; status: 1=khóa, 2=đã mở; box_status: 0=trống/bóng, 1=pet)
    homeLev: 1,
    homeExp: 50,
    homeCreateTimes: 0,
    homeBuyTimes: 0,
    homeSlots: [],
    homeCards: [],
    homeShopBuy: {},
    homeShopRefresh: 0,
    // Giải đấu LSV đặt cược
    crossSupportRole: 0,
  };

  const THEME_CARDS = [1460105, 1410105, 1740105, 1730105, 1510105, 1520105, 1480105, 1590105];

  function initDefaults() {
    const bots = PVP.bots();
    for (let pos = 1; pos <= 6; pos++) {
      if (!st.shrineSeats[pos]) {
        const b = bots[(pos - 1) % Math.max(1, bots.length)];
        st.shrineSeats[pos] = { role_id: b ? b.role_id : 0, adv_times: 7 - pos };
      }
    }
    const validPos = [11, 12, 13, 21, 22, 23, 31, 32, 33, 41, 42, 43];
    if (!st.homeSlots.length || st.homeSlots[0].pos < 11) {
      st.homeSlots = validPos.map((pos, i) => ({
        pos, status: i < 9 ? 2 : 1, // mở sẵn 9 ô, khóa 3 ô hàng cuối để thử mở khóa
        box_type: 0, pet_type: 0, box_status: 0, pet_lev: 0,
      }));
      // Đặt sẵn 2 Squirtle Lv.1 ở ô 11-12 & 1 quả bóng chờ mở ở ô 13 để người chơi tương tác ngay
      st.homeSlots[0] = { pos: 11, status: 2, box_type: 0, pet_type: 1, box_status: 1, pet_lev: 1 };
      st.homeSlots[1] = { pos: 12, status: 2, box_type: 0, pet_type: 1, box_status: 1, pet_lev: 1 };
      st.homeSlots[2] = { pos: 13, status: 2, box_type: 1, pet_type: 0, box_status: 0, pet_lev: 0 };
      st.homeCards = [{ pet_type: 1, pet_lev: 1 }];
    }
  }
  initDefaults();

  // ===== 1. Hồi Sinh Tướng: tính hoàn trả 100% nguyên liệu từ Lv.1 -> h.lev =====
  function calcRebornRefund(h) {
    if (!h || h.lev <= 1) return [];
    const pot = LV.potentialOf ? LV.potentialOf(h) : 11;
    const sum = {};
    for (let lv = 1; lv < h.lev; lv++) {
      const cost = LV.costOf ? LV.costOf(lv, pot) : [[1, 1000 * lv]];
      cost.forEach(([id, num]) => { sum[id] = (sum[id] || 0) + num; });
    }
    return Object.keys(sum).map(k => ({ id: +k, num: sum[k] })).filter(x => x.num > 0);
  }

  // ===== 2. Boss Thế Giới =====
  function wbRoleRanks() {
    const bots = PVP.bots();
    const list = bots.map((b, i) => ({
      role_id: b.role_id, rank: 0, role_name: b.name,
      score: Math.round((5 - i) * 350000 + 250000),
    }));
    if (hub) {
      hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1) && (p.worldBossDmg || 0) > 0).forEach(p => {
        list.push({ role_id: p.role_id, rank: 0, role_name: p.name, score: p.worldBossDmg });
      });
    }
    list.push({ role_id: role.role_id || 1, rank: 0, role_name: role.name || 'Binh', score: st.wbScore });
    list.sort((a, b) => b.score - a.score);
    list.forEach((x, i) => { x.rank = i + 1; });
    return list;
  }
  function wbGuildRanks() {
    const myG = (ctx.getGuildName && ctx.getGuildName()) || 'Thần Thú Hội';
    const list = [
      { guild_id: 1001, rank: 1, role_num: 6, guild_name: myG, score: 2500000 + st.wbScore },
      { guild_id: 1002, rank: 2, role_num: 5, guild_name: 'Hội Quán Kanto', score: 1900000 },
    ];
    list.sort((a, b) => b.score - a.score);
    list.forEach((x, i) => { x.rank = i + 1; });
    return list;
  }

  // ===== 3. Điện Tinh Linh =====
  function seatToElfRole(pos) {
    const shared = hub && hub.getShrineSeats()[pos];
    if (shared && shared.role_id) {
      const isMe = shared.role_id === (role.role_id || 1);
      const prof = hub.getProfile(shared.role_id);
      const sr = isMe ? PVP.mySimpleRole() : (prof ? hub.profileToSimpleRole(prof) : PVP.mySimpleRole());
      return { pos, mon_adv_times: shared.adv_times || 1, simple_role: sr, monster_power: sr.power || 200000 };
    }
    const seat = st.shrineSeats[pos] || { role_id: 0, adv_times: 1 };
    const isMe = seat.role_id === (role.role_id || 1);
    const bot = PVP.bots().find(b => b.role_id === seat.role_id) || PVP.bots()[0];
    const sr = isMe ? PVP.mySimpleRole() : (bot ? PVP.botSimpleRole(bot) : PVP.mySimpleRole());
    return {
      pos, mon_adv_times: seat.adv_times || 1,
      simple_role: sr, monster_power: sr.power || 200000,
    };
  }

  // ===== 4. Đập Trứng Vàng =====
  const eggThemeCard = () => THEME_CARDS[st.eggThemeIdx % THEME_CARDS.length];
  const eggOneCost = () => (st.eggFree > 0 ? [{ id: 10055, num: 0 }] : [{ id: 10055, num: 1 }]);
  const eggTenCost = () => [{ id: 10055, num: 10 }];
  function eggRanks() {
    const list = PVP.bots().map((b, i) => ({
      rank: 0, role_id: b.role_id, name: b.name,
      role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
      lev: b.lev || 180, score: 450 - i * 60,
    }));
    list.push({
      rank: 0, role_id: role.role_id || 1, name: role.name || 'Binh',
      role_icon: role.role_icon || { face_id: 1, frame_id: 0 },
      lev: role.lev || 200, score: st.eggScore,
    });
    list.sort((a, b) => b.score - a.score);
    list.forEach((x, i) => { x.rank = i + 1; });
    return list;
  }
  const EGG_SCORE_REWARDS = [
    { score: 50, items: [{ type: 1, id: 2, num: 1000 }] },
    { score: 100, items: [{ type: 1, id: 10006, num: 10 }] },
    { score: 200, items: [{ type: 1, id: 10153, num: 3 }] },
    { score: 300, items: [{ type: 1, id: 13002, num: 2 }] },
    { score: 500, items: [{ type: 2, id: 1460105, num: 1 }] },
  ];
  function spawnPetByCard(cardId, send) {
    const hid = Math.floor(cardId / 10000);
    const tpl = ctx.heroes.slice(0, ctx.BASE_N).find(h => h.hero_id === hid && h.ref) || ctx.POOL[0];
    if (!tpl) return null;
    const h = G.spawn(tpl, ctx.heroes.length + 1, 1, TB.cards[cardId] ? cardId : tpl.card_id);
    ctx.heroes.push(h);
    if (send) send(4001, { hero_list: [h] });
    return h;
  }

  // ===== 5. Nhà Pet =====
  function homeLevUp() {
    let levCfg = {}; try { levCfg = C.get('pet_home_lev_json') || {}; } catch {}
    while (true) {
      const next = levCfg[st.homeLev + 1];
      if (!next || st.homeExp < (next.exp || 999999)) break;
      st.homeLev++;
      const unlockCount = Math.max(9, next.box_amount || 9);
      st.homeSlots.forEach((s, i) => { if (i < unlockCount && s.status === 1) s.status = 2; });
    }
  }
  function homeShopInfo(shopId) {
    const bought = st.homeShopBuy[shopId] || {};
    let cfg = {}; try { cfg = (C.get('pet_home_shop_json') || {})[shopId] || {}; } catch {}
    const idxs = Object.keys(cfg).slice(0, 6).map(k => ({ index: +k, num: bought[k] || 0 }));
    return { id: shopId, fresh_times: st.homeShopRefresh, shop_index: idxs };
  }

  const H = {
    // ===== Hồi Sinh Tướng (5071, 5073, 5018) =====
    5073: (r, send) => {
      const h = heroOf(r.hero_uid);
      send(5073, { result: h ? 0 : 1, hero_uid: r.hero_uid || 0, item_list: calcRebornRefund(h) });
    },
    5071: (r, send) => {
      const h = heroOf(r.hero_uid);
      if (!h || h.lev <= 1) return send(5071, { result: 1, hero_uid: r.hero_uid || 0 });
      if (h.hero_id >= 301 && h.hero_id <= 306) return send(5071, { result: 2, hero_uid: h.uid });
      if (ctx.isCoopBound && ctx.isCoopBound(h.uid)) return send(5071, { result: 3, hero_uid: h.uid });
      const items = calcRebornRefund(h);
      h.lev = h.real_lev = 1;
      G.recalc(h);
      const gi = items.length ? BAG.giveItems(items.map(x => [x.id, x.num])) : { attrs: [], items: [] };
      send(5071, { result: 0, hero_uid: h.uid });
      const push = { hero_list: [h] };
      if (gi.attrs && gi.attrs.length) push.attr_list = gi.attrs;
      if (gi.items && gi.items.length) push.item_list = gi.items;
      send(4001, push);
      if (ctx.onHeroMutated) ctx.onHeroMutated(send);
    },
    5018: (r, send) => send(5018, { result: 0, hero_uid: r.hero_uid || [], lineup_type: r.lineup_type || 1, recover_id: r.recover_id || 0 }),

    // ===== Boss Thế Giới (11000, 11001, 11003) =====
    11000: (r, send) => {
      const rr = wbRoleRanks(), gr = wbGuildRanks();
      const myR = rr.find(x => x.role_id === (role.role_id || 1)) || rr[0];
      const dayIdx = (new Date().getDay() % 7) * 2 + (new Date().getHours() >= 15 ? 2 : 1);
      const curIdx = Math.max(1, Math.min(14, dayIdx));
      send(11000, {
        result: 0, cur_index: curIdx, next_index: (curIdx % 14) + 1,
        open_time: now() - 3600, end_time: now() + 86400,
        times: st.wbTimes, score: st.wbScore,
        my_guild_rank: gr[0], my_role_rank: myR,
        guild_rank: gr, role_rank: rr, award_score_list: st.wbDrawn,
      });
    },
    11001: (r, send) => {
      if (st.wbTimes <= 0) return send(11001, { result: 1, battle_result: { battle_id: 0, max_big_round_num: 15, battles: [], stat: [], result: 2, bg_map: 'bg_105', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 }, guide_group_list: [], show_flag: 0 } });
      st.wbTimes--;
      const dayIdx = Math.max(1, Math.min(14, (new Date().getDay() % 7) * 2 + (new Date().getHours() >= 15 ? 2 : 1)));
      const wbCfg = (C.get('world_boss_basic_json') || {})[dayIdx] || { dun_id: 1200101, reward_display: [[1, 200000], [10006, 1], [10103, 5]] };
      const dunId = wbCfg.dun_id || 1200101;
      const baseHeroes = ctx.lineup().map(l => heroOf(l.uid)).filter(Boolean);
      const { cfg: dCfg, units: bossTeam } = DH.buildDunFormation(dunId, baseHeroes, { scaleFactor: 0.85, hpMul: 3.5 });
      const sim = B.simulate(ctx.myTeam(), bossTeam);
      const totalDmg = (sim.units || []).filter(u => u.camp === 1).reduce((s, u) => s + (u.statDmg || 0), 0);
      const addScore = Math.max(350000, Math.round(totalDmg * (wbCfg.hurt_score_rate || 1) + (wbCfg.basic_score || 5000)));
      st.wbScore += addScore;
      if (hub) hub.recordWorldBossDmg(role.role_id || 1, addScore);
      const script = B.buildScript(sim, (dCfg && dCfg.scene) || 'bg_105', {
        report_type: 2, dun_type: 12,
        atk_icon: { power: PVP.teamPower(), type: 1, id: role.role_id || 1, role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, name: role.name || 'Binh' },
        def_icon: { power: PVP.teamPower() * 2, type: 2, id: dunId, role_icon: { face_id: 5, frame_id: 0 }, name: (dCfg && dCfg.dun_name) || 'Boss Thế Giới' },
      });
      BAG.giveItems(Array.isArray(wbCfg.reward_display) ? wbCfg.reward_display : [[1, 200000], [2, 200], [27, 50000]], send);
      send(11001, { result: 0, battle_result: script.battle_result_1 });
    },
    11003: (r, send) => {
      const sc = +r.score || 300000;
      if (st.wbDrawn.includes(sc)) return send(11003, { result: 1, award: [], score: sc });
      st.wbDrawn.push(sc);
      let rew = [[1, 100000], [2, 300]];
      try {
        const tbl = (C.get('world_boss_score_json') || {})[1] || {};
        if (tbl[sc] && Array.isArray(tbl[sc].reward)) rew = tbl[sc].reward;
      } catch {}
      BAG.giveItems(rew, send);
      send(11003, { result: 0, award: rew.map(([id, num]) => ({ id, num })), score: sc });
    },

    // ===== Điện Tinh Linh / Elf Shrine (12100–12104) =====
    12100: (r, send) => send(12100, { role_list: [1, 2, 3, 4, 5, 6].map(seatToElfRole) }),
    12101: (r, send) => {
      const pos = Math.max(1, Math.min(6, +r.pos || 1));
      send(12101, { next_battle_time: 0, elf_role: seatToElfRole(pos), arena_rank: 1 });
    },
    12102: (r, send) => {
      const pos = Math.max(1, Math.min(6, +r.pos || 1));
      const shared = hub && hub.getShrineSeats()[pos];
      const seat = shared || st.shrineSeats[pos] || { role_id: 0, adv_times: 1 };
      const realOcc = hub && seat.role_id && seat.role_id !== (role.role_id || 1) && hub.getProfile(seat.role_id);
      const bots = PVP.bots();
      const bot = bots.find(b => b.role_id === seat.role_id) || bots[(pos - 1) % Math.max(1, bots.length)] || null;
      const oppUnits = (realOcc && realOcc.teamSnapshot && realOcc.teamSnapshot.battleUnits && realOcc.teamSnapshot.battleUnits.length)
        ? realOcc.teamSnapshot.battleUnits
        : (bot ? PVP.buildBotTeam(bot).battleUnits : ctx.myTeam());
      const oppName = realOcc ? realOcc.name : (bot ? bot.name : 'Hộ Vệ Điện Tinh Linh');
      const oppId = realOcc ? realOcc.role_id : (bot ? bot.role_id : 0);
      const oppPower = realOcc ? (realOcc.power || 200000) : (bot ? PVP.botSimpleRole(bot).power : PVP.teamPower());
      const oppFace = realOcc ? (realOcc.face_id || 1) : ((bot && bot.face_id) || 1);
      const sim = B.simulate(ctx.myTeam(), oppUnits);
      const logMeta = {
        report_type: 3, dun_type: 31,
        atk_icon: { power: PVP.teamPower(), type: 1, id: role.role_id || 1, role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, name: role.name || 'Binh' },
        def_icon: { power: oppPower, type: 1, id: oppId, role_icon: { face_id: oppFace, frame_id: 0 }, name: oppName },
      };
      const script = B.buildScript(sim, 'bg_102', logMeta);
      (st.shrineLogs[pos] = st.shrineLogs[pos] || []).unshift(Object.assign({ battle_id: script.battle_result_1.battle_id, result: sim.win ? 1 : 2, battle_time: now() }, logMeta));
      if (st.shrineLogs[pos].length > 10) st.shrineLogs[pos].length = 10;
      if (sim.win) {
        const occ = { role_id: role.role_id || 1, adv_times: (seat.adv_times || 1) + 1 };
        st.shrineSeats[pos] = occ;
        if (hub) hub.setShrineSeat(pos, occ);
        BAG.giveItems([[2, 500], [1, 150000]], send);
        send(12103, { elf_role: [seatToElfRole(pos)] });
      }
      send(12102, { result: 0, battle_result: script.battle_result_1 });
    },
    12104: (r, send) => {
      const pos = Math.max(1, Math.min(6, +r.pos || 1));
      send(12104, { pos, log_up_num: (st.shrineLogs[pos] || []).length, battle_logs: st.shrineLogs[pos] || [] });
    },

    // ===== Đập Trứng Vàng / Golden Egg (6001–6010) =====
    6001: (r, send) => send(6001, {
      result: 0,
      preview_card_list: THEME_CARDS.map((card_id, i) => ({ theme_index: i + 1, card_id, weight: 100 })),
      start_time: now() - 86400, gold_time: now() + 86400 * 14, end_time: now() + 86400 * 30,
      preview_list: [
        { type: 2, id: eggThemeCard(), num: 1 },
        { type: 1, id: 10006, num: 5 },
        { type: 1, id: 10153, num: 2 },
        { type: 1, id: 2, num: 500 },
      ],
      preview_all_list: [{ weight: 100, egg_chest_item: [{ type: 2, id: eggThemeCard(), num: 1 }, { type: 1, id: 10006, num: 2 }] }],
      rank_reward_list: [
        { start_rank: 1, end_rank: 1, score: 300, items: [{ id: 2, num: 5000 }, { id: 10006, num: 20 }] },
        { start_rank: 2, end_rank: 3, score: 150, items: [{ id: 2, num: 3000 }, { id: 10006, num: 10 }] },
        { start_rank: 4, end_rank: 10, score: 50, items: [{ id: 2, num: 1500 }, { id: 10006, num: 5 }] },
      ],
      score_reward_list: EGG_SCORE_REWARDS,
      refresh_config_list: [{ min_num: 0, max_num: 999, cost: [{ id: 2, num: 50 }] }],
      score: 10, free_desc: 'Miễn phí 3 lượt mỗi ngày',
    }),
    6002: (r, send) => {
      const ranks = eggRanks();
      const myR = ranks.find(x => x.role_id === (role.role_id || 1));
      send(6002, {
        theme_card_id: eggThemeCard(), score: st.eggScore, day_free_num: st.eggFree,
        rank: myR ? myR.rank : 6, draw_score_list: st.eggDrawnScores,
        one_cost: eggOneCost(), ten_cost: eggTenCost(), rf_num: st.eggRf,
        theme_cur_num: st.eggPity, them_max_num: 20,
      });
    },
    6003: (r, send) => send(6003, { history_list: st.eggHistory }),
    6006: (r, send) => {
      const n = +r.type === 2 ? 10 : 1;
      if (n === 1 && st.eggFree > 0) st.eggFree--;
      else if (BAG.count(10055) >= n) BAG.takeItems([[10055, n]], send);
      const items = [], bagGive = [];
      for (let i = 0; i < n; i++) {
        st.eggPity++;
        st.eggScore += 10;
        if (st.eggPity >= 20 || Math.random() < 0.08) {
          st.eggPity = 0;
          const cid = eggThemeCard();
          spawnPetByCard(cid, send);
          items.push({ type: 2, id: cid, num: 1 });
          st.eggHistory.unshift({ log_id: st.eggHistory.length + 1, role_name: role.name || 'Binh', role_id: role.role_id || 1, items: [{ type: 2, id: cid, num: 1 }] });
          if (st.eggHistory.length > 20) st.eggHistory.length = 20;
        } else {
          const pool = [[1, 80000], [2, 150], [27, 25000], [10006, 2], [20601, 500], [10153, 1]];
          const pick = pool[Math.floor(Math.random() * pool.length)];
          bagGive.push(pick);
          items.push({ type: 1, id: pick[0], num: pick[1] });
        }
      }
      if (bagGive.length) BAG.giveItems(bagGive, send);
      send(6006, { result: 0, type: r.type || 1, score: st.eggScore, items, one_cost: eggOneCost(), ten_cost: eggTenCost() });
    },
    6007: (r, send) => {
      const sc = +r.score || 50;
      if (st.eggDrawnScores.includes(sc)) return send(6007, { result: 1, score: sc, items: [] });
      st.eggDrawnScores.push(sc);
      const cfg = EGG_SCORE_REWARDS.find(x => x.score === sc) || EGG_SCORE_REWARDS[0];
      cfg.items.forEach(it => {
        if (it.type === 2) spawnPetByCard(it.id, send);
        else BAG.giveItems([[it.id, it.num]], send);
      });
      send(6007, { result: 0, score: sc, items: cfg.items });
    },
    6008: (r, send) => send(6008, { result: 0, type: r.type || 1, items: [{ type: 2, id: eggThemeCard(), num: 1 }] }),
    6009: (r, send) => {
      const ranks = eggRanks();
      const myR = ranks.find(x => x.role_id === (role.role_id || 1));
      send(6009, {
        my_rank: myR ? myR.rank : 6, score: st.eggScore, rank_list: ranks,
        rank_reward_list: [
          { start_rank: 1, end_rank: 1, score: 300, items: [{ id: 2, num: 5000 }] },
          { start_rank: 2, end_rank: 10, score: 50, items: [{ id: 2, num: 2000 }] },
        ],
      });
    },
    6010: (r, send) => {
      st.eggRf++; st.eggThemeIdx = (st.eggThemeIdx + 1) % THEME_CARDS.length;
      send(6010, { result: 0 });
    },

    // ===== Nhà Pet / Pet Home (6050–6063) =====
    6050: (r, send) => send(6050, homeInfoPayload()),
    6051: (r, send) => {
      const empty = st.homeSlots.find(s => s.status === 2 && s.box_status === 0 && s.box_type === 0);
      if (!empty || st.homeCreateTimes >= 50 + st.homeBuyTimes) return send(6051, { result: 1, pos: st.homeSlots[0] });
      st.homeCreateTimes++;
      empty.box_type = 1; empty.box_status = 0; empty.pet_type = 0; empty.pet_lev = 0;
      send(6051, { result: 0, pos: empty });
    },
    6052: (r, send) => {
      const slot = st.homeSlots.find(s => s.pos === +r.pos);
      if (!slot || slot.status !== 2 || slot.box_status !== 0 || !slot.box_type) return send(6052, { result: 1, pet_home_lev: st.homeLev, pet_home_exp: st.homeExp, pos: slot || st.homeSlots[0] });
      slot.box_type = 0; slot.box_status = 1; slot.pet_type = 1; slot.pet_lev = 1;
      st.homeExp += 30;
      homeLevUp();
      send(6052, { result: 0, pet_home_lev: st.homeLev, pet_home_exp: st.homeExp, pos: slot });
    },
    6053: (r, send) => {
      const active = st.homeSlots.filter(s => s.status === 2 && s.box_status === 1);
      const posRew = active.map(s => ({ pos: s.pos, reward: [{ id: 36, num: Math.max(2, 2 * Math.pow(2, s.pet_lev - 1)) }] }));
      send(6053, { pos_reward: posRew, next_reward_time: now() + 3600, next_reward_preview: [{ id: 36, num: 24 }] });
    },
    6054: (r, send) => {
      const s1 = st.homeSlots.find(s => s.pos === +r.pos_1), s2 = st.homeSlots.find(s => s.pos === +r.pos_2);
      if (!s1 || !s2 || s1 === s2 || s1.status !== 2 || s2.status !== 2 || s1.box_status !== 1 || s2.box_status !== 1 || s1.pet_lev !== s2.pet_lev) {
        return send(6054, { result: 1, pos_1: +r.pos_1 || 0, pos_2: +r.pos_2 || 0, pet_home_lev: st.homeLev, pet_home_exp: st.homeExp, pos_list: st.homeSlots, pet_card_list: st.homeCards });
      }
      s2.pet_lev = Math.min(15, s2.pet_lev + 1);
      s1.box_status = 0; s1.box_type = 0; s1.pet_type = 0; s1.pet_lev = 0;
      st.homeExp += 60 * s2.pet_lev;
      homeLevUp();
      const card = st.homeCards.find(c => c.pet_type === s2.pet_type);
      if (card) card.pet_lev = Math.max(card.pet_lev, s2.pet_lev);
      else st.homeCards.push({ pet_type: s2.pet_type, pet_lev: s2.pet_lev });
      send(6054, { result: 0, pos_1: s1.pos, pos_2: s2.pos, pet_home_lev: st.homeLev, pet_home_exp: st.homeExp, pos_list: st.homeSlots, pet_card_list: st.homeCards });
    },
    6055: (r, send) => {
      const s = st.homeSlots.find(x => x.pos === +r.pos);
      if (s && s.status === 2) { s.box_type = 0; s.box_status = 0; s.pet_type = 0; s.pet_lev = 0; }
      send(6055, { result: 0, pos: +r.pos || 0 });
    },
    6057: (r, send) => {
      const active = st.homeSlots.filter(s => s.status === 2 && s.box_status === 1);
      const totalCoin = active.reduce((sum, s) => sum + Math.max(4, 4 * Math.pow(2, s.pet_lev - 1)), 0) || 16;
      const rew = [{ id: 36, num: totalCoin }];
      st.homeExp += 50;
      homeLevUp();
      BAG.giveItems([[36, totalCoin]], send);
      send(6057, { result: 0, reward: rew, pet_home_lev: st.homeLev, pet_home_exp: st.homeExp });
    },
    6058: (r, send) => send(6058, { shop_list: [homeShopInfo(1), homeShopInfo(2)] }),
    6059: (r, send) => {
      const sid = +r.shop_id || 1, idx = +r.index || 1, n = Math.max(1, +r.num || 1);
      const b = st.homeShopBuy[sid] || (st.homeShopBuy[sid] = {});
      b[idx] = (b[idx] || 0) + n;
      let rw = [[13007, n]];
      try {
        const row = ((C.get('pet_home_shop_json') || {})[sid] || {})[idx];
        if (row && Array.isArray(row.item)) rw = row.item.map(([id, c]) => [id, c * n]);
      } catch {}
      BAG.giveItems(rw, send);
      send(6059, { result: 0, shop_id: sid, index: idx, num: n });
    },
    6060: (r, send) => {
      const n = Math.max(1, +r.buy_times || 1);
      st.homeBuyTimes += n;
      send(6060, { result: 0, buy_times_1: st.homeBuyTimes });
    },
    6061: (r, send) => {
      const s = st.homeSlots.find(x => x.pos === +r.pos);
      if (s && s.status === 1) s.status = 2;
      send(6061, { result: 0, pos: +r.pos || 0 });
    },
    6062: (r, send) => {
      const sid = +r.shop_id || 1;
      st.homeShopRefresh++; st.homeShopBuy[sid] = {};
      send(6062, { result: 0, pet_shop_info: homeShopInfo(sid) });
    },
    6063: (r, send) => {
      const active = st.homeSlots.filter(s => s.status === 2 && s.box_status === 1);
      const posRew = active.map(s => ({ pos: s.pos, reward: [{ id: 36, num: Math.max(2, 2 * Math.pow(2, s.pet_lev - 1)) }] }));
      const flat = [];
      posRew.forEach(p => p.reward.forEach(it => flat.push([it.id, it.num])));
      if (flat.length) BAG.giveItems(flat, send);
      send(6063, { pos_reward: posRew });
    },

    12017: (r, send) => send(12017, {
      warfareReport: {
        roleID: role.role_id || 1, faceID: (role.role_icon && role.role_icon.face_id) || 1,
        faceFrameID: (role.role_icon && role.role_icon.frame_id) || 0, roleName: role.name || 'Binh',
        lev: Math.min(255, role.lev || 200), vipLevel: Math.min(255, role.vip_lev || 15),
        time: now(), rank: 1, rankVar: 0, isWin: 1, power: PVP.teamPower(),
      },
    }),

    // ===== Giải Đấu Liên Server: Vòng 64 / 16 / Chung Kết & Cá cược (14105, 14110, 14120, 14125, 14126) =====
    14105: (r, send) => {
      const rec = B.getBattleLog(r.log_id);
      if (!rec) return send(14105, { result: 1, log_id: r.log_id || 0, data: { battle_id: 0, max_big_round_num: 15, battles: [], stat: [], result: 1, bg_map: 'bg_102', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 }, guide_group_list: [], show_flag: 0 }, item_list: [], spe_list: [] });
      send(14105, { result: 0, log_id: r.log_id || rec.data.battle_id, data: rec.data, item_list: [], spe_list: [] });
    },
    14110: (r, send) => {
      const bots = PVP.bots();
      const peers = hub ? hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1)).map(p => hub.profileToSimpleRole(p)) : [];
      const role_list = [PVP.mySimpleRole(), ...peers, ...bots.map(b => PVP.botSimpleRole(b))].map((sr, i) => ({
        rank: i + 1, rank_value: 2500 - i * 150, simple_role: sr, is_rise: i < 4 ? 1 : 0,
      }));
      send(14110, { result: 0, role_list });
    },
    14120: (r, send) => {
      const peers = hub ? hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1)).slice(0, 3).map(p => p.role_id) : [];
      const ids = [role.role_id || 1, ...peers, ...PVP.bots().slice(0, 3).map(b => b.role_id)].slice(0, 4);
      send(14120, { result: 0, group_num: 1, role_group: 1, win_role_list: ids });
    },
    14125: (r, send) => {
      const bots = PVP.bots();
      const peerProfs = hub ? hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1)) : [];
      const finalists = [PVP.mySimpleRole(), ...peerProfs.slice(0, 3).map(p => hub.profileToSimpleRole(p)), ...bots.slice(0, 3).map(b => PVP.botSimpleRole(b))].slice(0, 4);
      const role_list = finalists.map((sr, i) => ({
        index: i + 1, role_id: sr.role_id, role_name: sr.name, srv_id: sr.srv_id || 1,
        icon: sr.role_icon, win_list: i < 2 ? [1] : [],
      }));
      const atkHero = (ctx.lineup ? ctx.lineup() : []).map(l => heroOf(l.uid)).filter(Boolean).map(h => ({ card_id: h.card_id, lev: h.lev }));
      const b0 = bots[0], p0 = peerProfs[0];
      const defHero = p0 && p0.teamSnapshot && p0.teamSnapshot.heroInfos
        ? p0.teamSnapshot.heroInfos.map(h => ({ card_id: h.card_id, lev: h.lev }))
        : (b0 ? PVP.buildBotTeam(b0).heroInfos.map(h => ({ card_id: h.card_id, lev: h.lev })) : atkHero);
      send(14125, {
        result: 0, cur_round: 1, role_list,
        round_time_list: [1, 2, 3].map(rd => ({ round: rd, battle_time: now() + rd * 3600 })),
        king: finalists[0], support_cost: [{ id: 1, num: 50000 }],
        support_list: {
          atk_role_id: role.role_id || 1, def_role_id: (p0 && p0.role_id) || (b0 && b0.role_id) || (role.role_id || 1),
          support_role_id: st.crossSupportRole,
          atk_hero_list: [{ group: 1, hero_list: atkHero }],
          def_hero_list: [{ group: 1, hero_list: defHero }],
          status: st.crossSupportRole ? 1 : 0,
        },
      });
    },
    14126: (r, send) => {
      st.crossSupportRole = +r.role_id || 0;
      BAG.giveItems([[2, 300]], send);
      send(14126, { result: 0, role_id: st.crossSupportRole });
    },
  };

  function homeInfoPayload() {
    return {
      pet_home_lev: st.homeLev, pet_home_exp: st.homeExp, assist_status: 1,
      create_times: st.homeCreateTimes, buy_times: st.homeBuyTimes,
      pos_list: st.homeSlots, next_reward_time: now() + 3600,
      next_reward_preview: [{ id: 36, num: 12 }],
      pet_card_list: st.homeCards,
    };
  }

  function pushInit(send) {
    send(6050, homeInfoPayload());
  }

  return {
    handlers: H,
    pushInit,
    dump: () => ({ v: 1, st }),
    load: d => { if (d && d.st) Object.assign(st, d.st); initDefaults(); },
  };
}
module.exports = { make };
