// Thần Thú GO – Demo Clan / Guild Offline (8000–8032, 8051–8059, 8101–8103).
// Có sẵn Demo Clan 'Thần Thú Hội' (tự duyệt vào ngay, 5 thành viên bot, đơn xin vào, quyên góp, lì xì, Thí Luyện Hội, Boss Hội).
const TB = require('./battle_tables.json');
const CFG = { demoGuilds: [], bossCardId: 1460315, bossLev: 120 };
try { Object.assign(CFG, require('./guild.json')); } catch (e) { console.log('guild.json lỗi:', e.message); }

const now = () => Math.floor(Date.now() / 1000);

function make(ctx) { // ctx: { role, B, BAG, myTeam, PVP, hub }
  const { role, B, BAG, PVP, hub } = ctx;
  const st = {
    myGuildId: 0,       // 0 = chưa vào (hiện danh sách demo clan -> bấm gia nhập là vào ngay!)
    myJob: 1,           // 1 = Hội trưởng để thử được mọi tính năng quản lý clan
    donate: 500,
    donateTimes: 0,
    customGuilds: {},   // guild_id -> { guild_id, icon, name, leader_name, lev, exp, need_lev, apply_cond, notice }
    kickedBots: [],
    botJobs: {},        // role_id -> job (2 phó hội, 3 thành viên)
    applicants: [
      { role_id: 200001, name: 'Ash Pallet', face_id: 1, lev: 140, vip: 10 },
      { role_id: 200002, name: 'Misty Cerulean', face_id: 2, lev: 135, vip: 8 },
    ],
    acceptedExtra: [],
    logs: [],
    redBags: [
      { id: 1, red_index: 1, source_role_id: 100002, source_role_name: 'Cynthia Sinnoh', face_id: 2, claimed: false, gold: 500 },
      { id: 2, red_index: 2, source_role_id: 100003, source_role_name: 'Steven Hoenn', face_id: 3, claimed: false, gold: 800 },
    ],
    redBagGetNum: 0,
    trialRemain: 5,
    trialTotalPk: 8,
    trialRewardStatus: 1,
    trialWins: {},      // barrier_id -> count
    bossRemain: 5,
    bossHarm: 0,
  };

  function allGuilds() {
    if (hub) return hub.listGuilds();
    const map = {};
    (CFG.demoGuilds || []).forEach(g => { map[g.guild_id] = Object.assign({}, g); });
    Object.values(st.customGuilds).forEach(g => { map[g.guild_id] = Object.assign({}, map[g.guild_id] || {}, g); });
    return Object.values(map);
  }
  const getGuild = id => hub ? hub.getGuild(id) : (allGuilds().find(g => g.guild_id === id) || null);
  const myGuild = () => st.myGuildId ? getGuild(st.myGuildId) : null;

  function ensureCustom(g) {
    if (hub) { hub.touchWorld(); return g; }
    if (!st.customGuilds[g.guild_id]) st.customGuilds[g.guild_id] = Object.assign({}, g);
    return st.customGuilds[g.guild_id];
  }

  function membersList() {
    if (hub) {
      const g = myGuild();
      const list = [];
      if (g && g.members) {
        Object.values(g.members).forEach(m => {
          const p = hub.getProfile(m.role_id);
          const isMe = m.role_id === (role.role_id || 1);
          list.push({
            role_id: m.role_id,
            name: isMe ? (role.name || 'HLV') : ((p && p.name) || ('HLV_' + m.role_id)),
            role_icon: isMe ? (role.role_icon || { face_id: 1, frame_id: 0 }) : { face_id: (p && p.face_id) || 1, frame_id: (p && p.frame_id) || 0 },
            job: m.job || 3,
            lev: isMe ? (role.lev || 1) : ((p && p.lev) || 1),
            donate: m.donate || 0,
            vip: isMe ? (role.vip_lev || 6) : ((p && p.vip_lev) || 6),
            last_visit_time: isMe ? now() : ((p && p.lastSeen) || now()),
            is_old: 1,
          });
        });
      }
      if (g && g.isDemo) {
        (PVP ? PVP.bots() : []).forEach((b, i) => {
          list.push({
            role_id: b.role_id, name: b.name, role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
            job: i === 0 ? 2 : 3, lev: b.lev || 180, donate: 1200 - i * 150, vip: b.vip_lev || 15, last_visit_time: now() - (i + 1) * 600, is_old: 1,
          });
        });
      }
      return list;
    }
    const bots = (PVP ? PVP.bots() : []).filter(b => !st.kickedBots.includes(b.role_id));
    const list = [];
    if (st.myGuildId) {
      list.push({
        role_id: role.role_id || 1,
        name: role.name || 'Binh',
        role_icon: role.role_icon || { face_id: 1, frame_id: 0 },
        job: st.myJob || 1,
        lev: role.lev || 200,
        donate: st.donate,
        vip: role.vip_lev || 20,
        last_visit_time: now(),
        is_old: 1,
      });
    }
    bots.forEach((b, i) => {
      list.push({
        role_id: b.role_id,
        name: b.name,
        role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
        job: st.botJobs[b.role_id] || (i === 0 ? 2 : 3),
        lev: b.lev || 180,
        donate: 1200 - i * 150,
        vip: b.vip_lev || 15,
        last_visit_time: now() - (i + 1) * 600,
        is_old: 1,
      });
    });
    st.acceptedExtra.forEach(a => {
      list.push({
        role_id: a.role_id, name: a.name, role_icon: { face_id: a.face_id || 1, frame_id: 0 },
        job: 3, lev: a.lev || 130, donate: 100, vip: a.vip || 8, last_visit_time: now() - 120, is_old: 0,
      });
    });
    return list;
  }

  function guildInfoObj(g) {
    const mems = membersList();
    return {
      guild_id: g.guild_id,
      name: g.name,
      leader_name: st.myGuildId === g.guild_id && st.myJob === 1 ? (role.name || 'Binh') : g.leader_name,
      lev: g.lev || 5,
      exp: g.exp || 2500,
      job: st.myJob || 1,
      need_lev: g.need_lev || 1,
      apply_cond: g.apply_cond || 0,
      notice: g.notice || 'Demo Clan Thần Thú GO',
      mem_num: mems.length,
      donate: st.donate,
      donate_times: st.donateTimes,
      icon: g.icon || 1,
      can_impeach: 0,
    };
  }

  function pushGuildId(send) {
    const g = myGuild();
    send(8000, { guild_id: g ? g.guild_id : 0, lev: g ? g.lev : 0, guild_name: g ? g.name : '' });
  }

  function bossHeroInfo() {
    const card = TB.cards[CFG.bossCardId] ? CFG.bossCardId : 1460315;
    const hid = TB.cards[card][0];
    return {
      uid: 999001, hero_id: hid, lev: CFG.bossLev || 120, card_id: card, exp: 0,
      stone: { stage: 0 },
      attr: [{ key: 1, value: 5000000 }, { key: 2, value: 25000 }, { key: 3, value: 10000 }, { key: 35, value: 25000 }, { key: 36, value: 10000 }, { key: 24, value: 95 }, { key: 34, value: 2500000 }],
      berry_eqm: 0, hero_god_item: [], weapon_lev: 1, lock: 0,
      hero_orb_list: [], hero_orb_suit_list: [], hero_adv_god_list: [],
      share_type: 0, real_lev: CFG.bossLev || 120, share_pos: 0,
      heart_soul_list: [], talent_list: [], origin_info: { hero_uid: 999001, level: 0, strengthen_lev: 0, break_lev: 0, skill_list: [], talent_list: [] },
    };
  }

  const TRIAL_BARRIERS = [
    { id: 1, card_id: 1480209, cards: [1480209, 1450315, 1660209, 1250315, 1390315, 1440315], scale: 0.65 },
    { id: 2, card_id: 1470315, cards: [1470315, 1500209, 1720209, 1240315, 1380315, 1430315], scale: 0.85 },
    { id: 3, card_id: 1460315, cards: [1460315, 1650209, 1710209, 1260315, 1370315, 1420315], scale: 1.05 },
  ];

  const handlers = {
    8000: (r, send) => pushGuildId(send),
    8001: (r, send) => {
      const g = myGuild();
      if (!g) return send(8001, { result: 1, guild_info: { guild_id: 0, name: '', leader_name: '', lev: 0, exp: 0, job: 0, need_lev: 1, apply_cond: 0, notice: '', mem_num: 0, donate: 0, donate_times: 0, icon: 1, can_impeach: 0 } });
      send(8001, { result: 0, guild_info: guildInfoObj(g) });
    },
    8002: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const guild_list = allGuilds().map(g => ({
        guild_id: g.guild_id, icon: g.icon || 1, name: g.name, leader_name: g.leader_name,
        lev: g.lev || 5, exp: g.exp || 2500, need_lev: g.need_lev || 1,
        has_apply: 0,
        mem_num: hub ? (Object.keys(g.members || {}).length + (g.isDemo ? bots.length : 0)) : Math.max(5, bots.length),
        apply_cond: g.apply_cond || 0,
      }));
      send(8002, { index: r.index || 1, guild_list });
    },
    8003: (r, send) => {
      const g = getGuild(r.guild_id) || allGuilds()[0];
      if (!g) return send(8003, { result: 1, guild_id: r.guild_id });
      if (hub) {
        hub.joinGuild(g.guild_id, role.role_id || 1, role.name || 'HLV');
        st.myGuildId = g.guild_id;
        st.myJob = (g.members && g.members[role.role_id || 1] && g.members[role.role_id || 1].job) || 3;
      } else {
        st.myGuildId = g.guild_id;
        st.myJob = 1; // cấp quyền Hội trưởng để test trọn bộ tính năng Clan
        st.logs.unshift({ log_time: now(), role_id: role.role_id || 1, name: role.name || 'Binh', log_type: 1 });
      }
      console.log('  Gia nhập Clan:', g.name);
      send(8003, { result: 0, guild_id: g.guild_id });
      pushGuildId(send);
      send(8001, { result: 0, guild_info: guildInfoObj(g) });
    },
    8004: (r, send) => {
      let g;
      if (hub) {
        g = hub.createGuild(role.role_id || 1, role.name || 'HLV', r.name, r.icon || 1);
        st.myGuildId = g.guild_id; st.myJob = 1;
      } else {
        const gid = 2000 + Object.keys(st.customGuilds).length + 1;
        g = {
          guild_id: gid, icon: r.icon || 1, name: (r.name || 'Clan Mới').trim() || 'Clan Mới',
          leader_name: role.name || 'Binh', lev: 1, exp: 0, need_lev: 1, apply_cond: 0,
          notice: 'Chào mừng tới ' + (r.name || 'Clan Mới') + '!',
        };
        st.customGuilds[gid] = g;
        st.myGuildId = gid; st.myJob = 1;
      }
      console.log('  Tạo Clan mới:', g.name);
      send(8004, { result: 0 });
      pushGuildId(send);
      send(8001, { result: 0, guild_info: guildInfoObj(g) });
    },
    8005: (r, send) => {
      const g = myGuild(); if (g) ensureCustom(g).notice = r.notice || '';
      send(8005, { result: 0, notice: r.notice || '' });
    },
    8006: (r, send) => {
      const idx = st.applicants.findIndex(a => a.role_id === r.to_role_id);
      if (idx >= 0) {
        const a = st.applicants.splice(idx, 1)[0];
        if (r.agree === 1) st.acceptedExtra.push(a);
      }
      send(8006, { result: 0, to_role_id: r.to_role_id, agree: r.agree });
    },
    8007: (r, send) => { const g = myGuild(); if (g) ensureCustom(g).need_lev = r.lev || 1; send(8007, { result: 0, lev: r.lev || 1 }); },
    8008: (r, send) => { const g = myGuild(); if (g) ensureCustom(g).apply_cond = r.apply_cond || 0; send(8008, { result: 0, apply_cond: r.apply_cond || 0 }); },
    8009: (r, send) => send(8009, { guild_mem_list: membersList(), impeach_num: 0, impeach_status: 0 }),
    8010: (r, send) => { st.botJobs[r.to_role_id] = r.job || 3; send(8010, { result: 0, to_role_id: r.to_role_id, job: r.job || 3 }); },
    8011: (r, send) => {
      if (!st.kickedBots.includes(r.to_role_id)) st.kickedBots.push(r.to_role_id);
      st.acceptedExtra = st.acceptedExtra.filter(x => x.role_id !== r.to_role_id);
      send(8011, { result: 0, to_role_id: r.to_role_id });
    },
    8012: (r, send) => send(8012, { result: 0 }),
    8013: (r, send) => send(8013, {
      guild_apply_list: st.applicants.map(a => ({
        role_id: a.role_id, name: a.name, role_icon: { face_id: a.face_id || 1, frame_id: 0 },
        lev: a.lev, vip: a.vip, last_visit_time: now() - 300,
      })),
    }),
    8014: (r, send) => { if (hub && st.myGuildId) hub.leaveGuild(st.myGuildId, role.role_id || 1); st.myGuildId = 0; send(8014, { result: 0 }); pushGuildId(send); },
    8015: (r, send) => {
      const q = (r.name || '').toLowerCase();
      const guild_list = allGuilds().filter(g => !q || g.name.toLowerCase().includes(q)).map(g => ({
        guild_id: g.guild_id, icon: g.icon || 1, name: g.name, leader_name: g.leader_name,
        lev: g.lev || 5, exp: g.exp || 2500, need_lev: g.need_lev || 1, has_apply: 0, mem_num: hub ? Math.max(1, Object.keys(g.members || {}).length) : 5, apply_cond: g.apply_cond || 0,
      }));
      send(8015, { guild_list });
    },
    8016: (r, send) => {
      const g = myGuild();
      const isGold = r.type === 2;
      const addExp = isGold ? 30 : 10, addDon = isGold ? 100 : 10, rewCoin = isGold ? 200 : 40;
      st.donate += addDon; st.donateTimes++;
      if (hub && g) hub.donateGuild(g.guild_id, role.role_id || 1, role.name || 'HLV', addExp, addDon);
      else if (g) ensureCustom(g).exp = (g.exp || 2500) + addExp;
      BAG.giveItems([[16, rewCoin], [1, 30000]], send);
      st.logs.unshift({ log_time: now(), role_id: role.role_id || 1, name: role.name || 'Binh', log_type: 2 });
      send(8016, { result: 0 });
      if (g) send(8001, { result: 0, guild_info: guildInfoObj(getGuild(g.guild_id)) });
    },
    8017: (r, send) => {
      const g = myGuild();
      const baseLogs = (hub && g && g.logs && g.logs.length) ? g.logs : (st.logs.length ? st.logs : [
        { log_time: now() - 3600, role_id: 100002, name: 'Cynthia Sinnoh', log_type: 1 },
        { log_time: now() - 1800, role_id: 100003, name: 'Steven Hoenn', log_type: 2 },
      ]);
      send(8017, { log_list: baseLogs.slice(0, 20) });
    },
    8018: (r, send) => { const g = myGuild(); if (g && r.name) ensureCustom(g).name = r.name; send(8018, { result: 0, name: r.name || '' }); pushGuildId(send); },
    8019: (r, send) => send(8019, { result: 0 }),
    8020: (r, send) => { if (hub && st.myGuildId) hub.leaveGuild(st.myGuildId, role.role_id || 1); st.myGuildId = 0; send(8020, { result: 0 }); pushGuildId(send); },

    // ===== LÌ XÌ CLAN (8030–8032) =====
    8030: (r, send) => {
      const g = myGuild();
      const bags = (hub && g && Array.isArray(g.redBags)) ? g.redBags : st.redBags;
      const rid = role.role_id || 1;
      send(8030, {
        my_red_bag_list: [{ red_index: 1, target_num: 1, num: 1, status: 1 }],
        guild_red_bag_list: bags.map(rb => ({ id: rb.id, role_id: rb.source_role_id, red_index: rb.red_index, status: (rb.claimed || (rb.claimedBy && rb.claimedBy.includes(rid))) ? 2 : 1 })),
        get_num: st.redBagGetNum,
      });
    },
    8031: (r, send) => {
      if (hub && st.myGuildId) {
        const res = hub.claimGuildRedBag(st.myGuildId, r.id, role.role_id || 1);
        const rb = res && res.bag;
        const gold = rb && !res.already ? rb.gold : 200;
        if (rb && !res.already) { st.redBagGetNum++; BAG.giveItems([[2, gold]], send); }
        return send(8031, {
          result: 0, gold,
          red_bag_info: {
            id: rb ? rb.id : 1, red_index: rb ? rb.red_index : 1, max_num: 10,
            record_list: [{ role_id: role.role_id || 1, name: role.name || 'HLV', gold }],
            source_role_id: rb ? rb.source_role_id : 100002,
            source_role_name: rb ? rb.source_role_name : 'Cynthia Sinnoh',
            source_role_icon: { face_id: rb ? rb.face_id : 2, frame_id: 0 },
          },
        });
      }
      const rb = st.redBags.find(x => x.id === r.id) || st.redBags[0];
      const gold = rb && !rb.claimed ? rb.gold : 200;
      if (rb && !rb.claimed) { rb.claimed = true; st.redBagGetNum++; BAG.giveItems([[2, gold]], send); }
      send(8031, {
        result: 0, gold,
        red_bag_info: {
          id: rb ? rb.id : 1, red_index: rb ? rb.red_index : 1, max_num: 5,
          record_list: [{ role_id: role.role_id || 1, name: role.name || 'Binh', gold }],
          source_role_id: rb ? rb.source_role_id : 100002,
          source_role_name: rb ? rb.source_role_name : 'Cynthia Sinnoh',
          source_role_icon: { face_id: rb ? rb.face_id : 2, frame_id: 0 },
        },
      });
    },
    8032: (r, send) => {
      if (hub && st.myGuildId) {
        hub.addGuildRedBag(st.myGuildId, role.role_id || 1, role.name || 'HLV', (role.role_icon && role.role_icon.face_id) || 1, r.red_index || 1, 500);
        return send(8032, { result: 0 });
      }
      const nid = st.redBags.length + 1;
      st.redBags.push({ id: nid, red_index: r.red_index || 1, source_role_id: role.role_id || 1, source_role_name: role.name || 'Binh', face_id: 1, claimed: false, gold: 500 });
      send(8032, { result: 0 });
    },

    // ===== THÍ LUYỆN CLAN (8051–8059) =====
    8051: (r, send) => send(8051, { status: 1, next_status_time: now() + 86400 }),
    8052: (r, send) => {
      const pw = PVP ? PVP.teamPower() : 300000;
      send(8052, {
        result: 0, status: 1, next_status_time: now() + 86400, remain_num: st.trialRemain,
        total_pk_num: st.trialTotalPk, reward_total_pk_num: 5, reward_total_pk_num_status: st.trialRewardStatus,
        reward_item_list: [{ uid: 2, id: 2, num: 500 }, { uid: 16, id: 16, num: 500 }],
        barrier_list: TRIAL_BARRIERS.map(tb => ({
          id: tb.id, power: Math.round(pw * tb.scale), card_id: tb.card_id,
          log_list: [{ role_id: 100002, role_name: 'Cynthia Sinnoh', result: 1 }],
          mon_list: tb.cards.map(c => ({ card_id: c, lev: 120 })),
          reward: [{ uid: 2, id: 2, num: 200 * tb.id }, { uid: 16, id: 16, num: 150 * tb.id }],
        })),
        notice_time: 0,
      });
    },
    8053: (r, send) => {
      const pw = PVP ? PVP.teamPower() : 300000;
      const tb = TRIAL_BARRIERS.find(x => x.id === +r.barrier_id) || TRIAL_BARRIERS[0];
      send(8053, {
        total_pk_num: st.trialTotalPk,
        remain_num: st.trialRemain,
        barrier: {
          id: tb.id, power: Math.round(pw * tb.scale), card_id: tb.card_id,
          log_list: [{ role_id: 100002, role_name: 'Cynthia Sinnoh', result: 1 }],
          mon_list: tb.cards.map(c => ({ card_id: c, lev: 120 })),
          reward: [{ uid: 2, id: 2, num: 200 * tb.id }, { uid: 16, id: 16, num: 150 * tb.id }],
        },
      });
    },
    8054: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const role_log_list = [
        { role_id: role.role_id || 1, role_name: role.name || 'Binh', power: PVP ? PVP.teamPower() : 300000, win_list: [1, 1], score: 150 + st.trialTotalPk * 20 },
        ...bots.map((b, i) => ({ role_id: b.role_id, role_name: b.name, power: PVP.botSimpleRole(b).power, win_list: [1, 1, 1], score: 300 - i * 30 })),
      ];
      send(8054, { result: 0, rank: 1, score: 1200, total_pk_num: st.trialTotalPk, pk_role_num: role_log_list.length, role_log_list });
    },
    8055: (r, send) => send(8055, {
      rank_list: allGuilds().map((g, i) => ({ rank: i + 1, guild_id: g.guild_id, guild_name: g.name, pk_num: 12 - i * 3, score: 1500 - i * 300 })),
    }),
    8056: (r, send) => {
      const tb = TRIAL_BARRIERS.find(x => x.id === r.barrier_id) || TRIAL_BARRIERS[0];
      const fakeBot = { role_id: 9900 + tb.id, name: 'Thí Luyện #' + tb.id, lev: 120, powerScale: tb.scale, cards: tb.cards };
      const bt = PVP.buildBotTeam(fakeBot);
      const sim = B.simulate(ctx.myTeam(), bt.battleUnits);
      const script = B.buildScript(sim, 'bg_102');
      if (st.trialRemain > 0) st.trialRemain--;
      st.trialTotalPk++;
      if (sim.win) { st.trialWins[tb.id] = (st.trialWins[tb.id] || 0) + 1; BAG.giveItems([[2, 200 * tb.id], [16, 150 * tb.id]], send); }
      send(8056, { result: 0, battle_result: script.battle_result_1 });
    },
    8058: (r, send) => { st.trialRewardStatus = 2; BAG.giveItems([[2, 500], [16, 500]], send); send(8058, { result: 0, reward_total_pk_num_status: 2 }); },
    8059: (r, send) => send(8059, { result: 0, expire_time: now() + 300 }),

    // ===== BOSS CLAN (8101–8103) =====
    8101: (r, send) => send(8101, {
      day_remain_num: st.bossRemain,
      boss: bossHeroInfo(),
      reward_preview: [{ uid: 2, id: 2, num: 500 }, { uid: 16, id: 16, num: 500 }, { uid: 1, id: 1, num: 200000 }],
      rank_reward_list: [1, 2, 3].map(rk => ({ rank: rk, reward_list: [{ uid: 2, id: 2, num: 600 - rk * 100 }, { uid: 16, id: 16, num: 500 - rk * 100 }] })),
      end_time: now() + 86400,
    }),
    8102: (r, send) => {
      const g = myGuild();
      const bots = PVP ? PVP.bots() : [];
      const entries = [];
      if (hub && g && g.bossHarm) {
        Object.entries(g.bossHarm).forEach(([rid, dmg]) => {
          const p = hub.getProfile(+rid);
          entries.push({ role_id: +rid, name: (+rid === (role.role_id || 1)) ? (role.name || 'HLV') : ((p && p.name) || ('HLV_' + rid)), harm_value: dmg });
        });
      }
      if (!entries.some(x => x.role_id === (role.role_id || 1))) {
        entries.push({ role_id: role.role_id || 1, name: role.name || 'Binh', harm_value: st.bossHarm });
      }
      if (!hub || (g && g.isDemo)) {
        bots.forEach((b, i) => entries.push({ role_id: b.role_id, name: b.name, harm_value: 2500000 - i * 350000 }));
      }
      entries.sort((a, b) => b.harm_value - a.harm_value);
      const rank_list = entries.map((x, i) => ({ rank: i + 1, role_id: x.role_id, name: x.name, harm_value: x.harm_value }));
      const myRank = rank_list.findIndex(x => x.role_id === (role.role_id || 1)) + 1;
      send(8102, { my_rank: myRank, harm_value: st.bossHarm, rank_list });
    },
    8103: (r, send) => {
      const bossCard = TB.cards[CFG.bossCardId] ? CFG.bossCardId : 1460315;
      const my = ctx.myTeam();
      const avgHp = my.reduce((s, u) => s + ((u.attr && u.attr[1]) || 200000), 0) / Math.max(1, my.length);
      const avgAtk = my.reduce((s, u) => s + ((u.attr && u.attr[2]) || 20000), 0) / Math.max(1, my.length);
      const bossTeam = [{
        card: bossCard, pos: 5, hero_id: TB.cards[bossCard][0], boss: true,
        attr: { 1: Math.max(2000000, Math.round(avgHp * 25)), 2: Math.round(avgAtk * 0.7), 3: Math.round(avgAtk * 0.35), 35: Math.round(avgAtk * 0.7), 36: Math.round(avgAtk * 0.35), 24: 90 },
      }];
      const sim = B.simulate(my, bossTeam);
      const script = B.buildScript(sim, 'bg_102');
      const hurm = Math.max(1, Math.round((sim.stats && sim.stats.dmgMine) || 100000));
      st.bossHarm += hurm;
      if (hub && st.myGuildId) hub.recordGuildBossDmg(st.myGuildId, role.role_id || 1, hurm);
      if (st.bossRemain > 0) st.bossRemain--;
      BAG.giveItems([[1, 150000], [16, 300], [2, 200]], send);
      console.log('  Boss Clan gây sát thương:', hurm, '| tổng:', st.bossHarm);
      send(8103, { result: 0, battle_result: script.battle_result_1, hurm, day_remain_num: st.bossRemain });
    },
  };

  return {
    handlers,
    myGuildId: () => st.myGuildId || 0,
    myGuildName: () => (myGuild() || {}).name || '',
    pushGuildId,
    dump: () => ({ v: 1, st }),
    load: d => { if (d && d.st) Object.assign(st, d.st); },
  };
}

module.exports = { make, CFG };
