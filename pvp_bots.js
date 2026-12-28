// Thần Thú GO – Bot PvP Offline: BXH (7002–7005), Đấu Trường (12001–12020), Võ Đài LSV (14050–14063), Giải Đấu LSV (14101–14161) + Heartbeat (3999).
// Cấu hình danh sách bot (1-5+ con): pvp_bots.json
const C = require('./cfg'), TB = require('./battle_tables.json');
const CFG = { bots: [] };
try { Object.assign(CFG, require('./pvp_bots.json')); } catch (e) { console.log('pvp_bots.json lỗi:', e.message); }

const now = () => Math.floor(Date.now() / 1000);
const HB = () => { try { return C.get('hero_basic_json'); } catch { return {}; } };

function make(ctx) { // ctx: { role, heroes, live, lineup, heroOf, myTeam, B, BAG, G, getCurDun, getGuildName, hub }
  const { role, B, BAG, G, hub } = ctx;
  const st = {
    arenaRank: 6,
    highestRank: 6,
    leftCount: 10,
    buyCount: 0,
    supportNum: 3,
    supported: [],
    drawedScore: [],
    drawedIndex: [],
    reports: [],
    crossArenaRank: 6,
    crossArenaMaxRank: 6,
    crossArenaPkNum: 10,
    crossArenaBuyNum: 0,
    crossArenaWin: 0,
    crossArenaChests: [],
    crossArenaRankRewards: [],
    crossArenaSupport: [],
    crossArenaLogs: [],
    crossAtkNum: 10,
    crossAtkBuy: 0,
    crossAtkScore: 1800,
    crossAtkWin: 0,
    crossAtkCoin: 2500,
    crossAtkFresh: 0,
    crossAtkMissions: [1, 2, 3].map(id => ({ id, status: 1 })),
    crossAtkSupport: [],
    botRanks: {},       // role_id -> arena rank
    crossBotRanks: {},  // role_id -> cross arena rank
    botScores: {},      // role_id -> cross atk score
  };

  function initBotState() {
    (CFG.bots || []).forEach((b, i) => {
      if (!st.botRanks[b.role_id]) st.botRanks[b.role_id] = i + 1;
      if (!st.crossBotRanks[b.role_id]) st.crossBotRanks[b.role_id] = i + 1;
      if (!st.botScores[b.role_id]) st.botScores[b.role_id] = b.score || (2500 - i * 200);
    });
  }
  initBotState();

  function teamPower() {
    const ln = ctx.lineup ? ctx.lineup() : [];
    let p = 0;
    ln.forEach(l => {
      const h = ctx.heroOf(l.uid);
      if (h) p += ((h.attr.find(a => a.key === 34) || {}).value || 0);
    });
    return Math.max(p, 150000);
  }

  function mySimpleRole() {
    const gname = ctx.getGuildName ? ctx.getGuildName() : '';
    return {
      role_id: role.role_id || 1,
      role_icon: role.role_icon || { face_id: 1, frame_id: 0 },
      fashion_use_list: [],
      name: role.name || 'Binh',
      srv_id: role.srv_id || 1,
      power: teamPower(),
      vip_lev: role.vip_lev || 20,
      lev: role.lev || 200,
      guild_name: gname || '',
      title_list: [],
      attr_list: role.attr_list || [],
      taoist_id: 0,
      medal_list: [],
      token_list: [],
      claw_lev: 1,
    };
  }

  function botSimpleRole(b) {
    const pw = Math.max(100000, Math.round(teamPower() * (b.powerScale || 1)));
    return {
      role_id: b.role_id,
      role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
      fashion_use_list: [],
      name: b.name,
      srv_id: b.srv_id || 1,
      power: pw,
      vip_lev: b.vip_lev || 15,
      lev: b.lev || 180,
      guild_name: b.guild_name || 'Thần Thú Hội',
      title_list: [],
      attr_list: [],
      taoist_id: 0,
      medal_list: [],
      token_list: [],
      claw_lev: 1,
    };
  }

  // Tạo đội 6 pet chuẩn cho 1 bot (dùng để xem đội hình & đánh trận thật qua B.simulate)
  function buildBotTeam(b) {
    const my = ctx.myTeam();
    const avg = (k, def) => {
      const vals = my.map(u => (u.attr && u.attr[k]) || 0).filter(x => x > 0);
      return vals.length ? vals.reduce((a, c) => a + c, 0) / vals.length : def;
    };
    const f = b.powerScale || 1.0;
    const baseHp = Math.max(150000, avg(1, 250000) * f * 1.70);
    const baseAtk = Math.max(15000, avg(2, 35000) * f * 0.88);
    const baseDef = Math.max(8000, avg(3, 15000) * f * 1.15);
    const baseSpAtk = Math.max(15000, avg(35, 35000) * f * 0.88);
    const baseSpDef = Math.max(8000, avg(36, 15000) * f * 1.15);
    const baseSpd = Math.max(85, avg(24, 110));
    const secKeys = [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41];
    const secDefaults = { 4: 2000, 5: 1500, 6: 3500, 7: 1500, 10: 1500, 14: 1800 };
    const cards = (b.cards && b.cards.length ? b.cards : [1460315, 1410315, 1690315, 1510315, 1520315, 1480315]).slice(0, 6);
    const battleUnits = [];
    const heroInfos = [];
    const campList = [];
    cards.forEach((rawCard, i) => {
      const card = TB.cards[rawCard] ? rawCard : +TB.okcards[i % TB.okcards.length];
      const hid = TB.cards[card][0];
      const pos = i + 1;
      const uid = b.role_id * 10 + pos;
      const mult = 0.94 + (i % 3) * 0.06;
      const attrMap = {
        1: Math.round(baseHp * mult),
        2: Math.round(baseAtk * mult),
        3: Math.round(baseDef * mult),
        35: Math.round(baseSpAtk * mult),
        36: Math.round(baseSpDef * mult),
        24: Math.round(baseSpd * (0.92 + i * 0.03)),
      };
      secKeys.forEach(k => {
        const v = Math.round(Math.max(secDefaults[k] || 0, avg(k, 0) * Math.min(0.88, 0.65 * f)));
        if (v > 0) attrMap[k] = v;
      });
      const pw = G ? G.powerOf(attrMap) : Math.round(teamPower() * f / 6);
      const attrArr = Object.keys(attrMap).map(k => ({ key: +k, value: attrMap[k] }));
      attrArr.push({ key: 34, value: pw });
      battleUnits.push({ card, pos, hero_id: hid, lev: Math.min(500, b.lev || 150), attr: attrMap });
      heroInfos.push({
        uid, hero_id: hid, lev: Math.min(500, b.lev || 150), card_id: card, exp: 0,
        stone: { stage: 0 }, attr: attrArr, berry_eqm: 0, hero_god_item: [],
        weapon_lev: 1, lock: 0, hero_orb_list: [], hero_orb_suit_list: [], hero_adv_god_list: [],
        share_type: 0, real_lev: Math.min(500, b.lev || 150), share_pos: 0,
        heart_soul_list: [], talent_list: [], origin_info: { hero_uid: uid, level: 0, strengthen_lev: 0, break_lev: 0, skill_list: [], talent_list: [] }
      });
      campList.push({ uid, pos });
    });
    return { battleUnits, heroInfos, campGroup: [{ group: 1, hero_list: campList, trainer_treasure: {}, suit_camp: {} }] };
  }

  const findBot = rid => (CFG.bots || []).find(b => b.role_id === rid) || (CFG.bots || [])[0];
  const realPeers = () => hub ? hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1)) : [];
  const sparBattles = new Set();
  function resolveOpponent(rid) {
    const p = hub && hub.getProfile(+rid);
    if (p && p.role_id !== (role.role_id || 1)) {
      let team = p.teamSnapshot;
      if (!team || !team.battleUnits || !team.battleUnits.length) {
        const uid = p.role_id * 10 + 1;
        const attrMap = { 1: 3000, 2: 400, 3: 200, 35: 400, 36: 200, 24: 100 };
        const attrArr = Object.keys(attrMap).map(k => ({ key: +k, value: attrMap[k] })).concat([{ key: 34, value: 1800 }]);
        team = {
          battleUnits: [{ card: 1230104, pos: 1, hero_id: 123, lev: 1, attr: attrMap }],
          heroInfos: [{
            uid, hero_id: 123, lev: 1, card_id: 1230104, exp: 0, stone: { stage: 0 }, attr: attrArr,
            berry_eqm: 0, hero_god_item: [], weapon_lev: 0, lock: 0, hero_orb_list: [], hero_orb_suit_list: [],
            hero_adv_god_list: [], share_type: 0, real_lev: 1, share_pos: 0, heart_soul_list: [], talent_list: [],
            origin_info: { hero_uid: uid, level: 0, strengthen_lev: 0, break_lev: 0, skill_list: [], talent_list: [] },
          }],
          campGroup: [{ group: 1, hero_list: [{ uid, pos: 1 }], trainer_treasure: {}, suit_camp: {} }],
        };
      }
      return {
        isReal: true, role_id: p.role_id, name: p.name, lev: p.lev || 1,
        face_id: p.face_id || 1, frame_id: p.frame_id || 0, vip_lev: p.vip_lev || 0, srv_id: 1,
        power: p.power || 1800, sr: hub.profileToSimpleRole(p), team,
      };
    }
    const b = findBot(+rid);
    if (!b) return null;
    return {
      isReal: false, role_id: b.role_id, name: b.name, lev: b.lev || 150,
      face_id: b.face_id || 1, frame_id: b.frame_id || 0, vip_lev: b.vip_lev || 15, srv_id: b.srv_id || 1,
      power: botSimpleRole(b).power, sr: botSimpleRole(b), team: buildBotTeam(b),
    };
  }
  function handleSparReward(battleId, send) {
    if (!sparBattles.has(battleId)) return false;
    sparBattles.delete(battleId);
    send(15010, { result: 0, battle_id: battleId, dun_type: 101, dun_id: 0, item_list: [], spe_list: [] });
    return true;
  }

  function allArenaRoles() {
    initBotState();
    const list = (CFG.bots || []).map(b => ({
      rank: st.botRanks[b.role_id] || 1,
      total_support: 10 + (b.role_id % 7),
      simple_role: botSimpleRole(b),
      is_support: st.supported.includes(b.role_id) ? 1 : 0,
    }));
    const myRank = (hub && hub.getProfile(role.role_id || 1) && hub.getProfile(role.role_id || 1).arenaRank) || st.arenaRank;
    realPeers().forEach(p => {
      list.push({
        rank: p.arenaRank || 10,
        total_support: 5,
        simple_role: hub.profileToSimpleRole(p),
        is_support: st.supported.includes(p.role_id) ? 1 : 0,
      });
    });
    list.push({
      rank: myRank,
      total_support: 5,
      simple_role: mySimpleRole(),
      is_support: 0,
    });
    return list.sort((a, b) => a.rank - b.rank);
  }

  function allCrossArenaRoles() {
    initBotState();
    const list = (CFG.bots || []).map(b => ({
      rank: st.crossBotRanks[b.role_id] || 1,
      role_info: botSimpleRole(b),
      hero_simple_list: (b.cards || []).slice(0, 6).map(c => ({ card_id: c, card_lev: b.lev || 150 })),
      win_num: 12 - (b.role_id % 5),
    }));
    const myCards = (ctx.lineup ? ctx.lineup() : []).map(l => {
      const h = ctx.heroOf(l.uid);
      return h ? { card_id: h.card_id, card_lev: h.lev } : null;
    }).filter(Boolean);
    list.push({
      rank: st.crossArenaRank,
      role_info: mySimpleRole(),
      hero_simple_list: myCards,
      win_num: st.crossArenaWin,
    });
    return list.sort((a, b) => a.rank - b.rank);
  }

  function allCrossAtkRoles() {
    initBotState();
    const list = (CFG.bots || []).map(b => ({
      rank: 0,
      score: st.botScores[b.role_id] || b.score || 2000,
      role_id: b.role_id,
      icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
      name: b.name,
      power: botSimpleRole(b).power,
      lev: b.lev || 180,
      is_advanced: 1,
    }));
    list.push({
      rank: 0,
      score: st.crossAtkScore,
      role_id: role.role_id || 1,
      icon: role.role_icon || { face_id: 1, frame_id: 0 },
      name: role.name || 'Binh',
      power: teamPower(),
      lev: role.lev || 200,
      is_advanced: 1,
    });
    list.sort((a, b) => b.score - a.score);
    list.forEach((x, i) => { x.rank = i + 1; });
    return list;
  }

  const arenaBaseObj = () => ({
    baseInfo: {
      rank: st.arenaRank, buyCount: st.buyCount, leftCount: st.leftCount,
      highestRank: st.highestRank, power: teamPower(), supportNum: st.supportNum,
      luckRank: 3, battle_time: 0, supportRoleList: st.supported, sign: 'Thần Thú GO Offline',
    },
  });
  const pushArenaBase = send => send(12001, arenaBaseObj());

  const handlers = {
    // Heartbeat (trả unix_time đúng gói 3999 để client không tự ngắt kết nối/relogin)
    3999: (r, send) => send(3999, { unix_time: now() }),

    // ===== BẢNG XẾP HẠNG (7002–7005) =====
    7002: (r, send) => {
      const entries = [
        { role_id: role.role_id || 1, lev: role.lev || 1, name: role.name || 'Binh', role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, sr: mySimpleRole() },
        ...realPeers().map(p => ({ role_id: p.role_id, lev: p.lev || 1, name: p.name, role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 }, sr: hub.profileToSimpleRole(p) })),
        ...(CFG.bots || []).map(b => ({ role_id: b.role_id, lev: b.lev, name: b.name, role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 }, sr: botSimpleRole(b) })),
      ].sort((a, b) => b.lev - a.lev || (b.sr.power - a.sr.power));
      const rank_list = entries.map((x, i) => ({ role_id: x.role_id, lev: x.lev, rank: i + 1, name: x.name, title_list: [], role_icon: x.role_icon }));
      const myRank = rank_list.findIndex(x => x.role_id === (role.role_id || 1)) + 1;
      send(7002, { rank_first: entries[0].sr, my_rank: myRank, rank_list });
    },
    7003: (r, send) => {
      const all = allArenaRoles();
      const rank_list = all.map((a, i) => ({ role_id: a.simple_role.role_id, rank: i + 1, lev: a.simple_role.lev, name: a.simple_role.name, title_list: [], role_icon: a.simple_role.role_icon }));
      const myRank = rank_list.findIndex(x => x.role_id === (role.role_id || 1)) + 1;
      send(7003, { rank_first: all[0].simple_role, my_rank: myRank || st.arenaRank, rank_list });
    },
    7004: (r, send) => {
      const hb = HB();
      const myTop = (ctx.live ? ctx.live() : []).slice().sort((a, b) => ((b.attr.find(x => x.key === 34) || {}).value || 0) - ((a.attr.find(x => x.key === 34) || {}).value || 0))[0];
      const myTopPw = myTop ? ((myTop.attr.find(x => x.key === 34) || {}).value || 0) : teamPower();
      const myTopName = myTop ? ((hb[myTop.hero_id] || {}).hero_name || ('Pet #' + myTop.hero_id)) : 'Rayquaza';
      const entries = [
        { role_id: role.role_id || 1, name: role.name || 'Binh', pet_name: myTopName, power: myTopPw, pet_lev: myTop ? myTop.lev : 1, role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, sr: mySimpleRole() },
        ...realPeers().map(p => ({
          role_id: p.role_id, name: p.name, pet_name: p.topPetName || 'Pokémon',
          power: p.topPetPower || Math.round((p.power || 100000) / 6), pet_lev: p.topPetLev || 1,
          role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 }, sr: hub.profileToSimpleRole(p),
        })),
        ...(CFG.bots || []).map(b => {
          const cid = (b.cards && b.cards[0]) || 1460315;
          const hid = Math.floor(cid / 10000);
          return {
            role_id: b.role_id, name: b.name,
            pet_name: (hb[hid] || {}).hero_name || ('Pet #' + hid),
            power: Math.round(Math.max(myTopPw, 50000) * (b.powerScale || 1)),
            pet_lev: b.lev || 150,
            role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
            sr: botSimpleRole(b),
          };
        }),
      ].sort((a, b) => b.power - a.power);
      const rank_list = entries.map((x, i) => ({ role_id: x.role_id, rank: i + 1, name: x.name, pet_name: x.pet_name, power: x.power, pet_lev: x.pet_lev, role_icon: x.role_icon }));
      const myRank = rank_list.findIndex(x => x.role_id === (role.role_id || 1)) + 1;
      send(7004, { rank_first: entries[0].sr, my_rank: myRank, my_hero_uid: myTop ? myTop.uid : 1, rank_list });
    },
    7005: (r, send) => {
      const curDun = ctx.getCurDun ? ctx.getCurDun() : 100101;
      const entries = [
        { role_id: role.role_id || 1, name: role.name || 'Binh', lev: role.lev || 1, dun_id: curDun, role_icon: role.role_icon || { face_id: 1, frame_id: 0 }, sr: mySimpleRole() },
        ...realPeers().map(p => ({ role_id: p.role_id, name: p.name, lev: p.lev || 1, dun_id: p.curDun || 100101, role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 }, sr: hub.profileToSimpleRole(p) })),
        ...(CFG.bots || []).map(b => ({ role_id: b.role_id, name: b.name, lev: b.lev, dun_id: b.towerDun || 100110, role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 }, sr: botSimpleRole(b) })),
      ].sort((a, b) => b.dun_id - a.dun_id);
      const rank_list = entries.map((x, i) => ({ role_id: x.role_id, name: x.name, lev: x.lev, rank: i + 1, dun_id: x.dun_id, role_icon: x.role_icon }));
      const myRank = rank_list.findIndex(x => x.role_id === (role.role_id || 1)) + 1;
      send(7005, { rank_first: entries[0].sr, my_rank: myRank, cur_dun_id: curDun, rank_list });
    },

    // ===== ĐẤU TRƯỜNG / ARENA (12001–12020) =====
    12001: (r, send) => send(12001, arenaBaseObj()),
    12002: (r, send) => { send(12001, arenaBaseObj()); send(12002, { arenaRole: allArenaRoles() }); },
    12003: (r, send) => {
      const rawId = +r.roleID, isSpar = rawId < 0, rid = Math.abs(rawId);
      const opp = resolveOpponent(rid);
      if (!opp) return send(12003, { challengeRole: { roleID: rawId, lev: 100, faceID: 1, name: 'Bot', power: 100000, hero_list: [], camp_list: [], claw_lev: 1 } });
      send(12003, { challengeRole: { roleID: isSpar ? -opp.role_id : opp.role_id, lev: opp.lev, faceID: opp.face_id, name: opp.name, power: opp.power, hero_list: opp.team.heroInfos, camp_list: opp.team.campGroup, claw_lev: 1 } });
    },
    12005: (r, send) => {
      if (st.leftCount > 0) st.leftCount--;
      const rew = [{ id: 1, num: 50000 }, { id: 2, num: 100 }];
      BAG.giveItems(rew, send);
      send(12005, { result: 0, arena_score: 2, item_list: rew.map(x => ({ uid: x.id, id: x.id, num: x.num })) });
    },
    12006: (r, send) => send(12006, { arenaRank: allArenaRoles() }),
    12007: (r, send) => send(12007, { arenaRank: allArenaRoles().slice(0, 5) }),
    12014: (r, send) => { send(12001, arenaBaseObj()); send(12014, { arenaNST: allArenaRoles().slice(0, 10) }); },
    12018: (r, send) => send(12018, { arenaRank: allArenaRoles().slice(0, 5) }),
    12008: (r, send) => {
      if (!st.supported.includes(r.roleID)) { st.supported.push(r.roleID); st.supportNum = Math.max(0, st.supportNum - 1); BAG.giveItems([[1, 20000]], send); }
      send(12008, { result: 0, roleID: r.roleID });
    },
    12015: (r, send) => {
      (CFG.bots || []).slice(0, 3).forEach(b => { if (!st.supported.includes(b.role_id)) st.supported.push(b.role_id); });
      st.supportNum = 0; BAG.giveItems([[1, 60000]], send);
      send(12015, { result: 0 });
    },
    12009: (r, send) => {
      if (!st.drawedScore.includes(r.score)) { st.drawedScore.push(r.score); BAG.giveItems([[2, 200], [1, 50000]], send); }
      send(12009, { result: 0, score: r.score });
    },
    12010: (r, send) => send(12010, { drawedScoreList: st.drawedScore }),
    12011: (r, send) => { const n = Math.max(1, r.num || 1); st.buyCount = Math.min(120, st.buyCount + n); st.leftCount = Math.min(120, st.leftCount + n); send(12011, { result: 0, num: n }); },
    12012: (r, send) => send(12012, { drawedIndexList: st.drawedIndex }),
    12013: (r, send) => { if (!st.drawedIndex.includes(r.index)) { st.drawedIndex.push(r.index); BAG.giveItems([[2, 300]], send); } send(12013, { result: 0, index: r.index }); },
    12016: (r, send) => send(12016, { warfareReports: st.reports.slice(-20).reverse() }),
    12020: (r, send) => {
      const rawId = +r.roleID, isSpar = rawId < 0, rid = Math.abs(rawId);
      const opp = resolveOpponent(rid);
      const sim = B.simulate(ctx.myTeam(), opp.team.battleUnits);
      const script = B.buildScript(sim, 'bg_102');
      script.battle_result_1.atk_icon = role.role_icon || { face_id: 1, frame_id: 0 };
      script.battle_result_1.def_icon = { face_id: opp.face_id, frame_id: opp.frame_id };
      if (isSpar) {
        // PK So Tài Bạn Bè / Giao hữu: không tốn lượt Đấu Trường, không đổi hạng, không nhận thưởng xếp hạng
        sparBattles.add(script.battle_result_1.battle_id);
        console.log('  [' + role.name + '] So tài Bạn Bè vs', opp.name, sim.win ? 'THẮNG' : 'THUA', 'sau', sim.rounds, 'lượt');
        return send(12020, { result: 0, battle_result: script.battle_result_1 });
      }
      if (st.leftCount > 0) st.leftCount--;
      const myProf = hub && hub.getProfile(role.role_id || 1);
      const oldRank = (myProf && myProf.arenaRank) || st.arenaRank;
      if (sim.win) {
        if (opp.isReal && hub) {
          hub.swapArenaRanks(role.role_id || 1, opp.role_id);
          st.arenaRank = (hub.getProfile(role.role_id || 1) || {}).arenaRank || st.arenaRank;
        } else {
          const bRank = st.botRanks[opp.role_id] || 1;
          if (bRank < oldRank) {
            st.botRanks[opp.role_id] = oldRank;
            st.arenaRank = bRank;
            if (hub) hub.setArenaRank(role.role_id || 1, bRank);
          }
        }
        if (st.arenaRank < st.highestRank) st.highestRank = st.arenaRank;
      }
      st.reports.push({
        roleID: opp.role_id, faceID: opp.face_id, faceFrameID: opp.frame_id,
        roleName: opp.name, lev: opp.lev, vipLevel: opp.vip_lev, time: now(),
        rank: st.arenaRank, rankVar: oldRank - st.arenaRank, isWin: sim.win ? 1 : 0, power: opp.power,
      });
      BAG.giveItems(sim.win ? [[1, 80000], [2, 150]] : [[1, 30000]], send);
      console.log('  Đấu trường vs', opp.name, sim.win ? 'THẮNG' : 'THUA', 'hạng', oldRank, '->', st.arenaRank);
      send(12020, { result: 0, battle_result: script.battle_result_1 });
    },

    // ===== VÕ ĐÀI LIÊN SERVER / CROSS ARENA (14050–14063) =====
    14050: (r, send) => send(14050, { is_open: 1 }),
    14051: (r, send) => {
      const all = allCrossArenaRoles();
      const type_list = [1, 2, 3].map(t => ({ type: t, king: all.slice(0, 3), battle_skill: 0, next_battle_skill: 0 }));
      send(14051, { result: 0, my_type: 1, rank: st.crossArenaRank, status: 1, type_list, max_rank: st.crossArenaMaxRank, can_support: st.crossArenaSupport.length < 3 ? 1 : 0 });
    },
    14052: (r, send) => send(14052, { result: 0, type: r.type || 1, refresh_time: now() + 3600, chest_reward_list: st.crossArenaChests, win_num: st.crossArenaWin, pk_remain_num: st.crossArenaPkNum, buy_num: st.crossArenaBuyNum }),
    14053: (r, send) => send(14053, { result: 0, type: r.type || 1, my_rank: st.crossArenaRank, pk_role_list: allCrossArenaRoles().filter(x => x.role_info.role_id !== (role.role_id || 1)) }),
    14054: (r, send) => send(14054, { result: 0, type: r.type || 1, my_rank: st.crossArenaRank, rank_list: allCrossArenaRoles(), support_role_list: st.crossArenaSupport, support_remain_num: Math.max(0, 3 - st.crossArenaSupport.length) }),
    14055: (r, send) => { if (!st.crossArenaChests.includes(r.num)) { st.crossArenaChests.push(r.num); BAG.giveItems([[2, 300], [1, 100000]], send); } send(14055, { result: 0, num: r.num }); },
    14056: (r, send) => send(14056, { log_list: st.crossArenaLogs.slice(-20).reverse() }),
    14058: (r, send) => {
      const b = findBot(r.roleID);
      const bt = buildBotTeam(b);
      const sim = B.simulate(ctx.myTeam(), bt.battleUnits);
      const script = B.buildScript(sim, 'bg_102');
      script.battle_result_1.def_icon = { face_id: b.face_id || 1, frame_id: b.frame_id || 0 };
      if (st.crossArenaPkNum > 0) st.crossArenaPkNum--;
      const oldRank = st.crossArenaRank, bRank = st.crossBotRanks[b.role_id] || 1;
      if (sim.win) {
        st.crossArenaWin++;
        if (bRank < st.crossArenaRank) { st.crossBotRanks[b.role_id] = st.crossArenaRank; st.crossArenaRank = bRank; st.crossArenaMaxRank = Math.min(st.crossArenaMaxRank, bRank); }
      }
      const rew = sim.win ? [{ uid: 2, id: 2, num: 200 }, { uid: 1, id: 1, num: 100000 }] : [{ uid: 1, id: 1, num: 40000 }];
      BAG.giveItems(rew, send);
      st.crossArenaLogs.push({
        battle_result: sim.win ? 1 : 2, target_plat_id: 306, target_role_id: b.role_id, target_role_name: b.name,
        target_srv_id: b.srv_id || 1, target_lev: b.lev, target_role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
        target_power: botSimpleRole(b).power, start_rank: oldRank, end_rank: st.crossArenaRank, battle_time: now(),
      });
      console.log('  Võ đài LSV vs', b.name, sim.win ? 'THẮNG' : 'THUA', 'hạng', oldRank, '->', st.crossArenaRank);
      send(14058, { result: 0, old_rank: oldRank, new_rank: st.crossArenaRank, reward_list: rew, battle_result: script.battle_result_1 });
    },
    14059: (r, send) => { const n = Math.max(1, r.num || 1); st.crossArenaBuyNum += n; st.crossArenaPkNum += n; send(14059, { result: 0, pk_remain_num: st.crossArenaPkNum, buy_num: st.crossArenaBuyNum }); },
    14060: (r, send) => { if (st.crossArenaPkNum > 0) st.crossArenaPkNum--; BAG.giveItems([[2, 100], [1, 60000]], send); send(14060, { result: 0 }); },
    14061: (r, send) => send(14061, { rank_list: st.crossArenaRankRewards }),
    14062: (r, send) => { if (!st.crossArenaRankRewards.includes(r.rank)) { st.crossArenaRankRewards.push(r.rank); BAG.giveItems([[2, 500]], send); } send(14062, { result: 0, rank: r.rank }); },
    14063: (r, send) => { (r.support_role_list || []).forEach(id => { if (!st.crossArenaSupport.includes(id)) st.crossArenaSupport.push(id); }); BAG.giveItems([[1, 50000]], send); send(14063, { result: 0, support_role_list: st.crossArenaSupport, support_remain_num: Math.max(0, 3 - st.crossArenaSupport.length) }); },

    // ===== GIẢI ĐẤU LSV / CROSS ATK (14101–14104, 14151–14161) =====
    14101: (r, send) => send(14101, { step: 1, status_end_time: now() + 86400, reward_list: [], red: 0 }),
    14102: (r, send) => {
      const rank_list = (CFG.bots || []).map((b, i) => ({ rank: i + 1, simple_role: botSimpleRole(b) }));
      send(14102, { rank_list, support_role_id: st.crossAtkSupport });
    },
    14103: (r, send) => {
      if (!st.crossAtkSupport.includes(r.support_role_id)) { st.crossAtkSupport.push(r.support_role_id); BAG.giveItems([[1, 50000]], send); }
      send(14103, { result: 0, support_role_id: st.crossAtkSupport });
    },
    14104: (r, send) => {
      const b = findBot(r.role_id), bt = buildBotTeam(b);
      send(14104, { result: 0, role_id: b.role_id, hero_list: bt.heroInfos, camp_list: bt.campGroup, claw_lev: 1, role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 }, name: b.name, srv_id: b.srv_id || 1 });
    },
    14151: (r, send) => send(14151, {
      status: 1, status_end_time: now() + 86400, rest_battle_num: st.crossAtkNum, is_new: 0,
      fresh_times: st.crossAtkFresh, buy_num: st.crossAtkBuy, is_day_first: 0,
      duan_coin_total: st.crossAtkCoin, day_win_count: st.crossAtkWin, daily_target_info: st.crossAtkMissions,
    }),
    14152: (r, send) => {
      const rank_list = allCrossAtkRoles();
      const king_rank_list = (CFG.bots || []).slice(0, 3).map((b, i) => ({ simple_role: botSimpleRole(b), rank: i + 1, rank_num: 3 - i }));
      const my_rank_role = rank_list.find(x => x.role_id === (role.role_id || 1)) || rank_list[rank_list.length - 1];
      send(14152, { rank_list, king_rank_list, my_rank_role });
    },
    14153: (r, send) => {
      const b = findBot(r.targe_role_id), bt = buildBotTeam(b);
      const sim = B.simulate(ctx.myTeam(), bt.battleUnits);
      const script = B.buildScript(sim, 'bg_102');
      script.battle_result_1.def_icon = { face_id: b.face_id || 1, frame_id: b.frame_id || 0 };
      if (st.crossAtkNum > 0) st.crossAtkNum--;
      if (sim.win) { st.crossAtkWin++; st.crossAtkScore += 120; st.crossAtkCoin += 500; }
      else st.crossAtkScore = Math.max(1000, st.crossAtkScore - 30);
      BAG.giveItems(sim.win ? [[2, 200], [1, 100000]] : [[1, 30000]], send);
      console.log('  Giải đấu LSV vs', b.name, sim.win ? 'THẮNG' : 'THUA', 'điểm', st.crossAtkScore);
      send(14153, { result: 0, battle_result: script.battle_result_1 });
    },
    14154: (r, send) => { const n = Math.max(1, r.buy_num || 1); st.crossAtkBuy += n; st.crossAtkNum += n; send(14154, { result: 0, buy_num_today: st.crossAtkBuy }); },
    14155: (r, send) => {
      const rew = [{ uid: 1, id: 1, num: 100000 }, { uid: 2, id: 2, num: 300 }];
      BAG.giveItems(rew, send);
      send(14155, { reward: rew, result: 0 });
    },
    14156: (r, send) => {
      st.crossAtkFresh++;
      const list = allCrossAtkRoles().filter(x => x.role_id !== (role.role_id || 1));
      const pick = list[st.crossAtkFresh % list.length] || list[0];
      send(14156, { result: 0, match_role: pick });
    },
    14157: (r, send) => {
      const b = findBot(r.targe_role_id), bt = buildBotTeam(b);
      send(14157, { result: 0, claw_lev: 1, hero_list: bt.heroInfos, targe_role_id: b.role_id, camp_group_list: bt.campGroup });
    },
    14158: (r, send) => {
      const m = st.crossAtkMissions.find(x => x.id === r.index);
      if (m) m.status = 2;
      BAG.giveItems([[2, 200], [1, 80000]], send);
      send(14158, { index: r.index, result: 0 });
    },
    14159: (r, send) => send(14159, { shop_list: [{ shop_type: 1, atk_shop_list: [], act_redirect: '' }] }),
    14160: (r, send) => send(14160, { result: 0, shop_type: r.shop_type || 1, fresh_times: ++st.crossAtkFresh, shop_info: { shop_type: r.shop_type || 1, atk_shop_list: [], act_redirect: '' } }),
    14161: (r, send) => send(14161, { result: 0, shop_type: r.shop_type || 1, index: r.index || 1, num: r.num || 1 }),
  };

  return {
    handlers,
    bots: () => CFG.bots || [],
    buildBotTeam,
    botSimpleRole,
    mySimpleRole,
    teamPower,
    pushArenaBase,
    handleSparReward,
    dump: () => ({ v: 1, st }),
    load: d => { if (d && d.st) Object.assign(st, d.st); initBotState(); },
  };
}

module.exports = { make, CFG };
