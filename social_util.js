// Thần Thú GO – Nhóm Tiện Ích, Bồi Dưỡng Phụ, Đập Trứng Mới, Hộp Tự Chọn & Chat:
// - Bàn Tay Vàng / Đổi Vàng (4651–4652) từ golden_hand_basic_json / golden_hand_cost_json
// - Hộp Tự Chọn Pet & Trang Bị (4026, 4029, 4030–4036), Mở rộng ô túi Pet (4032–4033)
// - Tự động phân giải Pet rác (4681–4682), Điểm danh bù (4303, 4305)
// - Đập Trứng Vàng Phiên Bản Mới (6071–6075, 6077, 7010) từ new_egg_basic_json / new_egg_jackpot_json / new_egg_shop_json
// - Chat Thế Giới / Bang / Riêng với bot trả lời (4201–4202, 4204, 4210–4213)
// - Các gói hệ thống phụ (4006, 4007, 4051, 4391–4396, 4401, 4695–4696, 6091–6094, 7000, 15001–15002)
const C = require('./cfg');
const TB = require('./battle_tables.json');

const now = () => Math.floor(Date.now() / 1000);
const toItems = l => (l || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] } : { id: +x.id, num: +x.num });

function make(ctx) { // ctx: { role, BAG, B, G, heroes, BASE_N, POOL, heroOf, PVP, getCurDun, myTeam, lineup, hub, getGuildId }
  const { role, BAG, B, G, PVP, hub } = ctx;

  const st = {
    day: '',
    // Bàn Tay Vàng (tier 1..3 -> số lần đã rút hôm nay)
    ghDraw: { 1: 0, 2: 0, 3: 0 },
    // Mở rộng ô túi Pet
    heroBagBuy: 0,
    // Tự động phân giải pet rác
    autoDecompose: 0,
    // Điểm danh bù
    signPatchDays: [],
    // Đập Trứng Mới (6071–6077)
    eggThemeIdx: 1,
    eggDayFree: 3,
    eggPity: 0,
    eggPrizeTimes: 0,
    eggDrawTimes: 0,
    eggScore: 0,
    eggShopBuy: {}, // index -> count
    // Chat
    worldChat: [
      { role_id: 100001, srv_id: 1, role_icon: { face_id: 1, frame_id: 0 }, titile_id: 1, name: 'Red Kanto', time: now() - 600, content: 'Chào mừng đến với Thần Thú GO! Chúc bạn săn được nhiều Pokémon mạnh!', vip_lev: 15, msg_type: 0, cross_island: [], medal_list: [], bubble: 0 },
      { role_id: 100002, srv_id: 1, role_icon: { face_id: 2, frame_id: 0 }, titile_id: 2, name: 'Cynthia Sinnoh', time: now() - 300, content: 'Đội hình hôm nay vào Tháp Vô Tận với Đấu Trường thử sức đi nào!', vip_lev: 14, msg_type: 0, cross_island: [], medal_list: [], bubble: 0 },
    ],
    guildChat: [
      { role_id: 100002, srv_id: 1, role_icon: { face_id: 2, frame_id: 0 }, titile_id: 2, name: 'Cynthia Sinnoh', time: now() - 240, content: 'Nhớ đánh Boss Bang và Thí Luyện Bang nhận điểm cống hiến nhé!', vip_lev: 14, msg_type: 0, cross_island: [], medal_list: [], bubble: 0 },
    ],
    privChat: {}, // role_id -> [{ index, is_send, send_time, content }]
    // Hướng dẫn tân thủ: tài khoản mới Lv.1 VIP 0 bắt đầu hướng dẫn từ đầu (step=0, groups=[]); Admin/Offline mặc định đã hoàn thành hết 22 nhóm
    guideStep: ctx.isFreshNewbie ? 0 : 9999,
    guideGroups: ctx.isFreshNewbie ? [] : Array.from({ length: 22 }, (_, i) => i + 1),
    guideTaskDrawn: [],
    logPoints: [],
  };

  function checkDay() {
    const d = new Date().toISOString().slice(0, 10);
    if (st.day !== d) {
      st.day = d;
      st.ghDraw = { 1: 0, 2: 0, 3: 0 };
      st.eggDayFree = 3;
    }
  }

  function spawnPetCard(cardId, send) {
    const hid = Math.floor(cardId / 10000);
    const tpl = ctx.heroes.slice(0, ctx.BASE_N).find(h => h.hero_id === hid && h.ref) || ctx.POOL[0];
    if (!tpl) return null;
    const h = G.spawn(tpl, ctx.heroes.length + 1, 1, TB.cards[cardId] ? cardId : tpl.card_id);
    ctx.heroes.push(h);
    if (send) send(4001, { hero_list: [h] });
    return h;
  }

  // ===== 1. Bàn Tay Vàng (golden_hand_basic_json / golden_hand_cost_json) =====
  function ghCoins() {
    const tbl = C.get('golden_hand_basic_json') || {};
    const dun = (ctx.getCurDun && ctx.getCurDun()) || 100101;
    const row = tbl[dun] || tbl[100101] || tbl[0] || { tier_1: 150000, tier_2: 350000, tier_3: 800000 };
    return {
      1: Math.max(50000, row.tier_1 || 150000),
      2: Math.max(120000, row.tier_2 || 350000),
      3: Math.max(300000, row.tier_3 || 800000),
    };
  }
  function ghPayload() {
    checkDay();
    const coins = ghCoins();
    return {
      next_rf_time: now() + 3600 * 6,
      golden_hand_tier_list: [1, 2, 3].map(t => ({
        tier_type: t,
        coin_num: coins[t],
        draw_times: st.ghDraw[t] || 0,
      })),
    };
  }

  // ===== 2. Hộp Tự Chọn Pet & Trang Bị (4030–4036) =====
  const DEFAULT_HERO_CHOICES = [1460105, 1410105, 1740105, 1730105, 1510105, 1520105, 1480105, 1590105, 1400105, 1420105].filter(c => TB.cards[c]);
  const DEFAULT_EQM_CHOICES = [[71081, 1], [71082, 1], [71083, 1], [71084, 1]];

  function resolveChoiceCards(itemId) {
    try {
      const useTbl = C.get('item_use_json') || {};
      const u = useTbl[itemId];
      if (u && Array.isArray(u.args) && u.args.length) {
        const cards = u.args.map(x => Array.isArray(x) ? +x[0] : +x).filter(c => TB.cards[c]);
        if (cards.length) return cards;
      }
    } catch {}
    return DEFAULT_HERO_CHOICES;
  }

  function resolveEqmBoxItems(itemId) {
    try {
      const useTbl = C.get('item_use_json') || {};
      const u = useTbl[itemId];
      if (u && Array.isArray(u.args) && u.args.length) {
        const items = u.args.map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] || 1 } : { id: +x, num: 1 }).filter(x => x.id > 0);
        if (items.length) return items;
      }
    } catch {}
    return toItems(DEFAULT_EQM_CHOICES);
  }

  // ===== 3. Đập Trứng Vàng Phiên Bản Mới (6071–6077, 7010) =====
  function getNewEggThemes() {
    const jp = C.get('new_egg_jackpot_json') || {};
    const themes = Object.values(jp).filter(x => x && x.is_theme === 1 && x.card_conf && TB.cards[x.card_conf]);
    return themes.length ? themes : [{ index: 1, card_conf: 1370105, weight: 25, maxNum: 10 }];
  }
  function getNewEggShopList() {
    const sh = C.get('new_egg_shop_json') || {};
    return Object.values(sh).filter(x => x && x.index).sort((a, b) => a.index - b.index);
  }
  function newEggBasicPayload() {
    checkDay();
    const shopList = getNewEggShopList().map(x => ({ index: x.index, buy_num: st.eggShopBuy[x.index] || 0 }));
    return {
      theme_index: st.eggThemeIdx,
      day_free_num: st.eggDayFree,
      theme_cur_num: st.eggPity,
      theme_max_num: 20,
      shop_list: shopList,
      theme_prize_times: st.eggPrizeTimes,
      rf_next_time: now() + 86400,
      draw_times: st.eggDrawTimes,
    };
  }
  function newEggConfigPayload() {
    const themes = getNewEggThemes();
    const curTheme = themes.find(x => x.index === st.eggThemeIdx) || themes[0];
    const shopCfg = getNewEggShopList().slice(0, 40).map(x => ({
      index: x.index,
      gain_item: toItems(x.item),
      loss_item: toItems(x.cost),
      max_num: x.quota || 10,
    }));
    const basic = C.get('new_egg_basic_json') || {};
    return {
      preview_card_list: themes.slice(0, 20).map(x => ({ theme_index: x.index, card_id: x.card_conf, weight: x.weight || 25 })),
      preview_list: [
        { type: 2, id: curTheme.card_conf, num: 1 },
        { type: 1, id: 43, num: 10 },
        { type: 1, id: 10006, num: 5 },
        { type: 1, id: 10153, num: 2 },
      ],
      preview_all_list: [{ weight: 100, egg_chest_item: [{ type: 2, id: curTheme.card_conf, num: 1 }, { type: 1, id: 43, num: 5 }] }],
      score: 10,
      max_num: 20,
      one_cost_item: toItems(basic.one_cost_item || [[10055, 1]]),
      one_cost_gold: toItems(basic.one_cost_gold || [[2, 200]]),
      ten_cost_item: toItems(basic.ten_cost_item || [[10055, 10]]),
      ten_cost_gold: toItems(basic.ten_cost_gold || [[2, 1800]]),
      thr_cost_item: toItems(basic.thr_cost_item || [[10055, 30]]),
      thr_cost_gold: toItems(basic.thr_cost_gold || [[2, 5000]]),
      egg_shop_list: shopCfg,
    };
  }

  function doNewEggDraw(drawType, send) {
    checkDay();
    const count = drawType === 3 ? 30 : (drawType === 2 ? 10 : 1);
    if (count === 1 && st.eggDayFree > 0) st.eggDayFree--;
    else if (BAG.count(10055) >= count) BAG.takeItems([[10055, count]], send);
    else BAG.takeItems([[2, count * 180]], send);

    const themes = getNewEggThemes();
    const curTheme = themes.find(x => x.index === st.eggThemeIdx) || themes[0];
    const items = [];
    const bagGive = [[43, count * 10]]; // Xu Trứng Mới (item 43) để mua trong new_egg_shop_json!
    for (let i = 0; i < count; i++) {
      st.eggDrawTimes++;
      st.eggPity++;
      st.eggScore += 10;
      if (st.eggPity >= 20 || Math.random() < 0.08) {
        st.eggPity = 0;
        st.eggPrizeTimes++;
        spawnPetCard(curTheme.card_conf, send);
        items.push({ type: 2, id: curTheme.card_conf, num: 1 });
      } else {
        const pool = [[1, 100000], [27, 40000], [20601, 200], [10006, 2], [43, 15], [10103, 5]];
        const p = pool[Math.floor(Math.random() * pool.length)];
        bagGive.push(p);
        items.push({ type: 1, id: p[0], num: p[1] });
      }
    }
    BAG.giveItems(bagGive, send);
    return items;
  }

  // ===== 4. Chat Bot Replies =====
  const BOT_REPLIES = [
    'Đội hình bạn nhìn mạnh quá, ra Đấu Trường giao lưu vài ván nhé!',
    'Cày Cột Trụ Trời với Thí Luyện Thần Thánh lên lực chiến nhanh lắm đó!',
    'Chúc bạn quay Đập Trứng Vàng ra đúng thần thú mong muốn nha!',
    'Mình vừa vượt xong Tứ Thiên Vương, nhớ nhận rương huy chương nhé!',
  ];

  const H = {
    // ----- Hệ thống nhỏ & Khung ảnh -----
    4006: (r, send) => send(4006, { result: 0, frame_id: 0 }),
    4007: (r, send) => send(4007, { result: 0 }),
    4051: (r, send) => {
      const sys = [];
      for (let i = 1; i <= 120; i++) sys.push(i);
      send(4051, { sys_list: sys });
    },
    4401: (r, send) => send(4401, { result: 0 }),
    4695: (r, send) => send(4695, { log_list: st.logPoints }),
    4696: (r, send) => {
      (r.add_log || []).forEach(s => { if (!st.logPoints.includes(s)) st.logPoints.push(s); });
      send(4696, { log_list: st.logPoints });
    },
    6091: (r, send) => send(6091, { spe_red_list: [] }),
    6092: (r, send) => send(6092, { spe_red_tag: { id: 0, param_id: 0 } }),
    6093: (r, send) => send(6093, { spe_red_tag: { id: 0, param_id: 0 } }),
    6094: (r, send) => send(6094, { result: 0 }),
    7000: (r, send) => send(7000, { result: 0, simple_role_list: PVP ? [PVP.mySimpleRole(), ...PVP.bots().map(b => PVP.botSimpleRole(b))] : [] }),

    // ----- Mua/Tách vật phẩm & Hộp tự chọn Pet/Trang bị (4026, 4029–4036) -----
    4026: (r, send) => {
      const id = +r.item_id || 10006, num = Math.max(1, +r.num || 1);
      const cost = num * 50;
      const pay = BAG.takeItems([[2, cost]], send);
      if (!pay.ok) return send(4026, { result: 2, buy_list: [] });
      BAG.giveItems([[id, num]], send);
      send(4026, { result: 0, buy_list: [{ item_id: id, buy_num: num }] });
    },
    4029: (r, send) => {
      const it = r.item || {};
      if (it.id && it.num > 0) {
        BAG.takeItems([[it.id, it.num]], send);
        BAG.giveItems([[1, 50000 * it.num], [27, 20000 * it.num]], send);
      }
      send(4029, { result: 0 });
    },
    4030: (r, send) => send(4030, { result: 0, card_id: resolveChoiceCards(+r.item_id || 0) }),
    4031: (r, send) => {
      const itemId = +r.item_id || 0, cardId = +r.card_id || DEFAULT_HERO_CHOICES[0];
      if (itemId && BAG.count(itemId) > 0) BAG.takeItems([[itemId, 1]], send);
      spawnPetCard(cardId, send);
      send(4031, { result: 0, card_id: cardId });
    },
    4032: (r, send) => send(4032, { buy_num: st.heroBagBuy, max_buy_num: 200, one_cost_gold: 50 }),
    4033: (r, send) => {
      const n = Math.max(1, +r.buy_num || 1);
      const pay = BAG.takeItems([[2, n * 50]], send);
      if (!pay.ok) return send(4033, { result: 2, all_buy_num: st.heroBagBuy });
      st.heroBagBuy += n;
      send(4033, { result: 0, all_buy_num: st.heroBagBuy });
    },
    4034: (r, send) => {
      const itemId = +r.item_id || 0, num = Math.max(1, +r.num || 1);
      if (itemId && BAG.count(itemId) >= num) BAG.takeItems([[itemId, num]], send);
      const pool = resolveEqmBoxItems(itemId);
      const got = [];
      for (let i = 0; i < num; i++) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        got.push({ id: pick.id, num: pick.num });
      }
      BAG.giveItems(got, send);
      send(4034, { result: 0, item_list: got });
    },
    4035: (r, send) => send(4035, { result: 0, item_list: resolveEqmBoxItems(+r.item_id || 0) }),
    4036: (r, send) => {
      const itemId = +r.item_id || 0, num = Math.max(1, +r.num || 1), chooseId = +r.choose_item_id || 71081;
      if (itemId && BAG.count(itemId) >= num) BAG.takeItems([[itemId, num]], send);
      const got = [{ id: chooseId, num }];
      BAG.giveItems(got, send);
      send(4036, { result: 0, item_list: got });
    },

    // ----- Tự động phân giải Pet rác (4681–4682) -----
    4681: (r, send) => send(4681, { status: st.autoDecompose }),
    4682: (r, send) => {
      st.autoDecompose = r.status ? 1 : 0;
      send(4682, { result: 0, status: st.autoDecompose });
    },

    // ----- Bàn Tay Vàng / Đổi Vàng (4651–4652) -----
    4651: (r, send) => send(4651, ghPayload()),
    4652: (r, send) => {
      checkDay();
      const tier = Math.max(1, Math.min(3, +r.tier || 1));
      const costCfg = (C.get('golden_hand_cost_json') || {})[tier];
      const cost = (costCfg && Array.isArray(costCfg.cost)) ? costCfg.cost : (tier === 1 ? [] : [[2, tier === 2 ? 20 : 50]]);
      if (cost.length) {
        const pay = BAG.takeItems(cost, send);
        if (!pay.ok) return send(4652, { result: 2, golden_hand_info: { tier_type: tier, coin_num: 0, draw_times: st.ghDraw[tier] || 0 } });
      }
      st.ghDraw[tier] = (st.ghDraw[tier] || 0) + 1;
      const coins = ghCoins()[tier];
      BAG.giveItems([[1, coins]], send);
      send(4652, { result: 0, golden_hand_info: { tier_type: tier, coin_num: coins, draw_times: st.ghDraw[tier] } });
    },

    // ----- Điểm danh bù (4303, 4305) -----
    4303: (r, send) => {
      const day = Math.max(1, Math.min(30, +r.nth_day || 1));
      const signCfg = ((C.get('sign_json') || {})[1] || {})[day];
      BAG.giveItems((signCfg && signCfg.item_list) || [[2, 100], [10006, 1]], send);
      if (!st.signPatchDays.includes(day)) st.signPatchDays.push(day);
      send(4303, { result: 0, nth_day: day });
    },
    4305: (r, send) => {
      const day = Math.max(1, Math.min(30, +r.nth_day || 1));
      BAG.takeItems([[2, 20]], send);
      const signCfg = ((C.get('sign_json') || {})[1] || {})[day];
      BAG.giveItems((signCfg && signCfg.item_list) || [[2, 100], [10006, 1]], send);
      if (!st.signPatchDays.includes(day)) st.signPatchDays.push(day);
      send(4305, { result: 0, nth_day: day });
    },

    // ----- Hướng dẫn & Nhiệm vụ tân thủ (4391–4396) -----
    4391: (r, send) => { st.guideStep = +r.step || st.guideStep; send(4391, { step: st.guideStep }); },
    4392: (r, send) => {
      const g = +r.group || 0;
      if (g > 0 && !st.guideGroups.includes(g)) st.guideGroups.push(g);
      if (st.guideGroups.length >= 22) st.guideStep = 9999;
      send(4392, { group: g });
    },
    4393: (r, send) => send(4393, { step_group: st.guideGroups, step: st.guideStep }),
    4395: (r, send) => send(4395, { batch: 1, guide_task: [] }),
    4396: (r, send) => {
      const id = +r.id || 1;
      if (!st.guideTaskDrawn.includes(id)) { st.guideTaskDrawn.push(id); BAG.giveItems([[2, 100]], send); }
      send(4396, { result: 0, id });
    },

    // ----- Chat Thế Giới, Bang Hội & Chat Riêng (4201–4204, 4210–4213) -----
    4201: (r, send) => {
      const chan = +r.chan || 1;
      const content = String(r.content || '').trim();
      if (!content) return send(4201, { result: 1 });
      const msg = {
        role_id: role.role_id || 1, srv_id: 1, role_icon: role.role_icon || { face_id: 1, frame_id: 0 },
        titile_id: 1, name: role.name || 'Binh', time: now(), content,
        vip_lev: role.vip_lev || 15, msg_type: 0, cross_island: [], medal_list: [], bubble: 0,
      };
      send(4201, { result: 0 });
      if (ctx.chatHook && ctx.chatHook(chan, msg, send)) return; // kênh riêng của các chế độ 2024 (Đội Liên Hợp...)
      if (hub) {
        if (chan === 2) {
          const gid = ctx.getGuildId ? ctx.getGuildId() : 0;
          if (gid) hub.postGuildChat(gid, msg);
          else send(4202, { chan: 2, content_list: [msg] });
        } else {
          hub.postWorldChat(msg);
          if (hub.onlineCount() < 2 && PVP && PVP.bots().length) {
            const bot = PVP.bots()[Math.floor(Math.random() * PVP.bots().length)];
            hub.postWorldChat({
              role_id: bot.role_id, srv_id: 1, role_icon: { face_id: bot.face_id || 1, frame_id: bot.frame_id || 0 },
              titile_id: 1, name: bot.name, time: now() + 1,
              content: BOT_REPLIES[Math.floor(Math.random() * BOT_REPLIES.length)],
              vip_lev: bot.vip_lev || 14, msg_type: 0, cross_island: [], medal_list: [], bubble: 0,
            });
          }
        }
        return;
      }
      const list = chan === 2 ? st.guildChat : st.worldChat;
      list.push(msg);
      if (list.length > 30) list.shift();
      send(4202, { chan, content_list: [msg] });
      // Bot thân thiện trả lời nhẹ trong phòng chat
      if (PVP && PVP.bots().length) {
        const bot = PVP.bots()[Math.floor(Math.random() * PVP.bots().length)];
        const reply = {
          role_id: bot.role_id, srv_id: 1, role_icon: { face_id: bot.face_id || 1, frame_id: bot.frame_id || 0 },
          titile_id: 1, name: bot.name, time: now() + 1,
          content: BOT_REPLIES[Math.floor(Math.random() * BOT_REPLIES.length)],
          vip_lev: bot.vip_lev || 14, msg_type: 0, cross_island: [], medal_list: [], bubble: 0,
        };
        list.push(reply);
        if (list.length > 30) list.shift();
        send(4202, { chan, content_list: [reply] });
      }
    },
    4202: (r, send) => {
      const chan = +r.chan || 1, room = ctx.chatLog && ctx.chatLog(chan);
      if (room) return send(4202, { chan, content_list: room });
      if (hub) {
        const gid = ctx.getGuildId ? ctx.getGuildId() : 0;
        return send(4202, { chan, content_list: chan === 2 ? hub.getGuildChat(gid) : hub.getWorldChat() });
      }
      send(4202, { chan, content_list: chan === 2 ? st.guildChat : st.worldChat });
    },
    4204: (r, send) => send(4204, { result: 0 }),
    4210: (r, send) => {
      const list = [];
      if (hub) {
        hub.allProfiles().filter(p => p.role_id !== (role.role_id || 1)).forEach(p => {
          const msgs = hub.getPrivateChat(role.role_id || 1, p.role_id);
          const last = msgs[msgs.length - 1];
          list.push({
            role_id: p.role_id, role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 },
            title_list: [], name: p.name, unread_num: 0,
            last_msg_time: last ? last.send_time : (p.lastSeen || now()),
            content: last ? last.content : 'Người chơi Online — bấm để nhắn tin!',
          });
        });
      }
      const bots = PVP ? PVP.bots() : [];
      bots.slice(0, 5).forEach(b => {
        const msgs = st.privChat[b.role_id] || [];
        const last = msgs[msgs.length - 1];
        list.push({
          role_id: b.role_id, role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
          title_list: [], name: b.name, unread_num: 0,
          last_msg_time: last ? last.send_time : now() - 600,
          content: last ? last.content : 'Chào bạn! Khi nào giao lưu 1 trận nhé!',
        });
      });
      send(4210, { priv_chat_role_list: list });
    },
    4211: (r, send) => {
      const rid = +r.role_id || 0;
      const real = hub && hub.getProfile(rid);
      if (real) {
        return send(4211, {
          priv_chat_role_info: {
            role_id: real.role_id, role_icon: { face_id: real.face_id || 1, frame_id: real.frame_id || 0 },
            title_list: [], name: real.name, unread_num: 0, last_msg_time: real.lastSeen || now(), content: 'Người chơi Online',
          },
        });
      }
      const bot = (PVP ? PVP.bots() : []).find(b => b.role_id === rid) || (PVP && PVP.bots()[0]);
      send(4211, {
        priv_chat_role_info: {
          role_id: bot ? bot.role_id : 100001,
          role_icon: { face_id: bot ? bot.face_id : 1, frame_id: 0 },
          title_list: [], name: bot ? bot.name : 'Red Kanto',
          unread_num: 0, last_msg_time: now(), content: 'Sẵn sàng đấu bất cứ lúc nào!',
        },
      });
    },
    4212: (r, send) => {
      const tid = +r.t_role_id || 100001;
      if (hub && hub.getProfile(tid)) {
        return send(4212, { t_role_id: tid, chat_list: hub.getPrivateChat(role.role_id || 1, tid) });
      }
      const list = st.privChat[tid] || [{ index: 1, is_send: 0, send_time: now() - 300, content: 'Chào bạn! Đội hình hôm nay thế nào?' }];
      send(4212, { t_role_id: tid, chat_list: list });
    },
    4213: (r, send) => {
      const tid = +r.t_role_id || 100001;
      const content = String(r.content || '').trim();
      if (hub && hub.getProfile(tid)) {
        const list = hub.postPrivateChat(role.role_id || 1, tid, content);
        send(4213, { result: 0 });
        send(4212, { t_role_id: tid, chat_list: list });
        return;
      }
      const list = st.privChat[tid] || (st.privChat[tid] = []);
      list.push({ index: list.length + 1, is_send: 1, send_time: now(), content });
      list.push({ index: list.length + 1, is_send: 0, send_time: now() + 1, content: 'Ok bạn ơi, lúc nào cũng sẵn sàng PK!' });
      if (list.length > 30) list.splice(0, list.length - 30);
      send(4213, { result: 0 });
      send(4212, { t_role_id: tid, chat_list: list.slice(-10) });
    },

    // ----- Đập Trứng Vàng Phiên Bản Mới (6071–6075, 6077, 7010) -----
    6071: (r, send) => send(6071, newEggBasicPayload()),
    6077: (r, send) => send(6077, newEggConfigPayload()),
    6072: (r, send) => {
      const themes = getNewEggThemes();
      const curTheme = themes.find(x => x.index === st.eggThemeIdx) || themes[0];
      send(6072, { result: 0, type: +r.type || 1, sub_type: +r.sub_type || 1, items: [{ type: 2, id: curTheme.card_conf, num: 1 }] });
    },
    6073: (r, send) => {
      const ty = +r.type || 1;
      const items = doNewEggDraw(ty, send);
      send(6073, { result: 0, type: ty, sub_type: +r.sub_type || 1, items });
      send(6071, newEggBasicPayload());
    },
    6074: (r, send) => {
      st.eggThemeIdx = +r.theme_index || 1;
      send(6074, { theme_index: st.eggThemeIdx, result: 0 });
      send(6071, newEggBasicPayload());
    },
    6075: (r, send) => {
      const idx = +r.index || 1, num = Math.max(1, +r.num || 1);
      const cfg = (C.get('new_egg_shop_json') || {})[idx];
      if (!cfg) return send(6075, { result: 1, index: idx, buy_num: 0 });
      const used = st.eggShopBuy[idx] || 0;
      if (used + num > (cfg.quota || 10)) return send(6075, { result: 2, index: idx, buy_num: used });
      if (Array.isArray(cfg.cost) && cfg.cost.length) {
        const pay = BAG.takeItems(cfg.cost.map(([id, c]) => [id, c * num]), send);
        if (!pay.ok) return send(6075, { result: 3, index: idx, buy_num: used });
      }
      st.eggShopBuy[idx] = used + num;
      BAG.giveItems((cfg.item || []).map(([id, c]) => [id, c * num]), send);
      send(6075, { result: 0, index: idx, buy_num: st.eggShopBuy[idx] });
    },
    7010: (r, send) => {
      const bots = PVP ? PVP.bots() : [];
      const rows = bots.map((b, i) => ({
        rank: 0, role_id: b.role_id, name: b.name,
        role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
        lev: b.lev || 180, score: 500 - i * 70,
      }));
      rows.push({
        rank: 0, role_id: role.role_id || 1, name: role.name || 'Binh',
        role_icon: role.role_icon || { face_id: 1, frame_id: 0 },
        lev: role.lev || 200, score: st.eggScore,
      });
      rows.sort((a, b) => b.score - a.score);
      rows.forEach((x, i) => { x.rank = i + 1; });
      const myR = rows.find(x => x.role_id === (role.role_id || 1));
      send(7010, { my_rank: myR ? myR.rank : 1, rank_list: rows });
    },

    // ----- Trận thử nghiệm tự do / Treo máy nhanh (15001–15002) -----
    15001: (r, send) => {
      const toUnits = list => (list || []).map((x, i) => ({
        card: TB.cards[x.card_id] ? x.card_id : 1460315,
        pos: x.pos || (i + 1),
        attr: { 1: 500000, 2: 65000, 3: 25000, 35: 65000, 36: 25000, 24: 110 },
      }));
      const atk = (r.atk_list && r.atk_list.length) ? toUnits(r.atk_list) : ctx.myTeam();
      const def = (r.def_list && r.def_list.length) ? toUnits(r.def_list) : B.makeEnemyTeam(ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean), 10);
      const script = B.buildScript(B.simulate(atk, def), 'bg_101');
      send(15001, { result: 0, battle_result: script.battle_result_1 });
    },
    15002: (r, send) => send(15002, { result: 0, battle_result: { result: 1, actors: [], rounds: [] } }),
  };

  function skipGuide(send) {
    st.guideStep = 9999;
    st.guideGroups = Array.from({ length: 22 }, (_, i) => i + 1);
    if (send) send(4393, { step_group: st.guideGroups, step: st.guideStep });
  }

  function pushInit(send) {
    checkDay();
    send(4393, { step_group: st.guideGroups, step: st.guideStep });
    send(4651, ghPayload());
    send(4681, { status: st.autoDecompose });
    send(6077, newEggConfigPayload());
    send(6071, newEggBasicPayload());
    send(4202, { chan: 1, content_list: st.worldChat });
  }

  return {
    handlers: H,
    pushInit,
    skipGuide,
    dump: () => ({ v: 1, st }),
    load: d => { if (d && d.st) Object.assign(st, d.st); },
  };
}

module.exports = { make };
