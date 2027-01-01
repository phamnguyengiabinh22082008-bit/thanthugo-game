// Thần Thú GO – Roguelike & Survival PVE:
// - Rừng Sương Mù / Maze (10070–10085): đồ thị 4 chương từ maze_node_json, 244 phù văn maze_rune_json, cửa hàng, thuê pet, hồi máu/hồi sinh.
// - Địa Lao / Underground (10111–10121): 900 tầng underground_basic_json, giữ HP/Nộ giữa các trận, vật phẩm đặc biệt, thương nhân địa lao, BXH bot.
// - Hang Cuối / Ultra Wormhole (10151–10160): cờ nhân phẩm draft pet từ ultrawormhole_hero_json, ghép sao, 51 ải ultrawormhole_monsterbag_json, BXH bot.
const C = require('./cfg');
const TB = require('./battle_tables.json');
const DH = require('./dun_helper');

const now = () => Math.floor(Date.now() / 1000);
const toItems = l => (l || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] } : { id: +x.id, num: +x.num });
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function make(ctx) { // ctx: { role, BAG, B, myTeam, lineup, heroOf, heroes, PVP, getGuildName }
  const { role, BAG, B } = ctx;

  // =========================================================================
  // 1. RỪNG SƯƠNG MÙ / MAZE (10070–10085)
  // =========================================================================
  const MAZE_SHOP_POOL = [
    { item: [10006, 2], price: [2, 160], discount: 7 },
    { item: [20601, 200], price: [1, 150000], discount: 6 },
    { item: [27, 80000], price: [1, 120000], discount: 7 },
    { item: [10056, 3000], price: [2, 120], discount: 8 },
    { item: [10143, 15], price: [2, 100], discount: 7 },
    { item: [10103, 10], price: [2, 180], discount: 6 },
    { item: [13002, 1], price: [2, 220], discount: 7 },
    { item: [10153, 2], price: [2, 150], discount: 8 },
  ];
  const MAZE_HIRE_CARDS = [
    1460315, 1410315, 1740315, 1730315, 1510315, 1520315, 1480315, 1590315,
    1370315, 1400315, 1420315, 1440315, 1450315, 1650315, 1660315, 1710315,
  ].filter(c => TB.cards[c]);

  const maze = {
    chapterId: 1,
    chapterStatus: 0, // 0=đang đi, 1=đã đánh xong Boss chờ mở cổng/nhận rương qua tầng, 2=đã nhận
    nodes: [],        // [{ id, node_type, monster, shop, hero }]
    finishNodes: [],
    chooseNodeId: 0,
    buffs: [],        // rune IDs đã chọn từ maze_rune_json
    pendingBuffs: [], // 3 rune chờ chọn sau khi thắng quái
    hireHeroes: [],   // hero_info đã thuê trong Rừng Sương Mù (uid 700001+)
    hpPct: {},        // uid -> % HP còn lại (0..100)
    nextHireUid: 700001,
    endTime: now() + 86400 * 2,
  };

  function getMazeChapterNodes(chapterId) {
    const all = C.get('maze_node_json') || {};
    return Object.values(all)
      .filter(n => n && +n.chapter_id === +chapterId)
      .sort((a, b) => (a.floor_id - b.floor_id) || (a.pos - b.pos));
  }

  function pickMazeRunes(count = 3, isBoss = false) {
    const all = Object.values(C.get('maze_rune_json') || {}).filter(r => r && r.id);
    const pool = all.filter(r => !maze.buffs.includes(r.id) && (isBoss ? r.type >= 2 : true));
    const src = pool.length >= count ? pool : all;
    const out = [];
    const used = new Set();
    for (let i = 0; i < count && i < src.length; i++) {
      const pick = src[(Math.floor(Math.random() * src.length) + i) % src.length];
      if (!used.has(pick.id)) { used.add(pick.id); out.push(pick.id); }
    }
    return out;
  }

  function mazeBaseHeroes() {
    if (ctx.getCampGroups) {
      const hireLookup = uid => maze.hireHeroes.find(x => x.uid === +uid);
      const grp = ctx.getCampGroups(20, hireLookup)[0];
      const hs = (grp && grp.hero_list || []).map(l => ctx.heroOf(l.uid) || hireLookup(l.uid)).filter(Boolean);
      if (hs.length) return hs;
    }
    const ln = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
    if (ln.length) return ln;
    return (ctx.heroes ? ctx.heroes() : []).filter(h => h && ctx.heroOf(h.uid) && h.attr && h.attr.length).slice(0, 6);
  }

  function buildMazeNodeMonster(nodeId, chapterId, floorId, isBoss) {
    const ok = TB.okcards || [1010105];
    const count = isBoss ? 6 : Math.min(6, 3 + Math.floor(floorId / 3));
    const seed = nodeId * 31 + chapterId * 97;
    const lev = 60 + (chapterId - 1) * 45 + floorId * 8;
    const specs = [];
    for (let i = 0; i < count; i++) {
      const card_id = ok[(seed + i * 19) % ok.length];
      specs.push({ pos: i + 1, card_id, lev, boss: isBoss && i === 0 });
    }
    const baseHeroes = mazeBaseHeroes();
    const scaleFactor = clamp(0.32 + (chapterId - 1) * 0.14 + floorId * 0.03 + (isBoss ? 0.12 : 0), 0.3, 0.95);
    const units = DH.buildCustomFormation(specs, baseHeroes, { scaleFactor, lev });
    const monster_list = units.map(u => ({ card_id: u.card, lev: u.lev, power: u.power }));
    const mult = chapterId * (isBoss ? 3 : 1);
    const reward_list = [
      { id: 1, num: 25000 * mult + floorId * 3000 },
      { id: 27, num: 12000 * mult + floorId * 1500 },
      { id: 17, num: 300 * mult + floorId * 30 }, // Xu Mê Cung / Cửa hàng
    ];
    if (isBoss) reward_list.push({ id: 2, num: 200 * chapterId }, { id: 10006, num: chapterId });
    return { monster_list, reward_list };
  }

  function generateMazeChapter(chapterId) {
    const ch = clamp(+chapterId || 1, 1, 4);
    maze.chapterId = ch;
    maze.chapterStatus = 0;
    maze.chooseNodeId = 0;
    maze.pendingBuffs = [];
    maze.endTime = now() + 86400 * 2;
    const cfgNodes = getMazeChapterNodes(ch);
    const startNode = cfgNodes.find(n => (n.type_list || []).includes(3)) || cfgNodes[0];
    maze.finishNodes = startNode ? [startNode.id] : [];
    maze.nodes = [];
    let shopSeq = ch * 1000 + 1;
    for (const n of cfgNodes) {
      if (startNode && n.id === startNode.id) continue;
      const types = Array.isArray(n.type_list) && n.type_list.length ? n.type_list : [1];
      // Đúng mã node_type của client MazeNodeItem: 1=Quái, 2=Boss, 4=Thuê Pet, 5=Hồi máu, 6=Cửa hàng, 7=Hồi sinh
      const chosenType = types[(n.id + n.pos) % types.length];
      const node = { id: n.id, node_type: chosenType, monster: [], shop: [], hero: [] };
      if (chosenType === 1 || chosenType === 2) {
        node.monster = [buildMazeNodeMonster(n.id, ch, n.floor_id, chosenType === 2)];
      } else if (chosenType === 6) {
        for (let i = 0; i < 4; i++) {
          const tpl = MAZE_SHOP_POOL[(n.id + i * 3) % MAZE_SHOP_POOL.length];
          node.shop.push({
            shop_id: shopSeq++,
            item: { id: tpl.item[0], num: tpl.item[1] },
            price: { id: tpl.price[0], num: tpl.price[1] },
            discount: tpl.discount,
            status: 0,
          });
        }
      } else if (chosenType === 4) {
        const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
        const avgLev = baseHeroes.length ? Math.round(baseHeroes.reduce((s, h) => s + (h.lev || 100), 0) / baseHeroes.length) : 150;
        const avgPow = baseHeroes.length ? Math.round(baseHeroes.reduce((s, h) => s + ((h.attr.find(a => a.key === 34) || {}).value || 500000), 0) / baseHeroes.length) : 500000;
        for (let i = 0; i < 3; i++) {
          const cid = MAZE_HIRE_CARDS[(n.id + i * 5) % MAZE_HIRE_CARDS.length] || 1460315;
          node.hero.push({ card_id: cid, lev: avgLev, power: Math.round(avgPow * 1.1) });
        }
      }
      maze.nodes.push(node);
    }
  }

  function ensureMazeInit() {
    if (!maze.nodes.length) generateMazeChapter(maze.chapterId || 1);
  }

  function mazeInfoPayload() {
    ensureMazeInit();
    return {
      chapter_id: maze.chapterId,
      chapter_status: maze.chapterStatus,
      node_list: maze.nodes,
      finish_node_list: maze.finishNodes,
      choose_node_id: maze.chooseNodeId,
      buff_list: maze.buffs,
      end_time: again(maze, 2),
    };
  }

  function mazeMarkFinished(nodeId, send) {
    if (!maze.finishNodes.includes(nodeId)) maze.finishNodes.push(nodeId);
    maze.nodes = maze.nodes.filter(n => n.id !== nodeId);
    if (maze.chooseNodeId === nodeId) maze.chooseNodeId = 0;
    const cfgNode = (C.get('maze_node_json') || {})[nodeId];
    const cleared = !!(cfgNode && cfgNode.floor_id >= 11);
    if (cleared) maze.chapterStatus = 1; // 1 = đã hạ Boss, mở cổng qua tầng tiếp theo (10079)
    if (send) {
      send(10081, { id: nodeId });
      if (cleared) send(10070, mazeInfoPayload());
    }
  }

  function applyMazeRunesToTeam(team) {
    // Áp dụng buff thực từ số lượng phù văn đã thu thập trong Rừng Sương Mù (+6% công/máu mỗi phù văn)
    const bonus = 1 + Math.min(1.5, maze.buffs.length * 0.06);
    return team.map(u => {
      const at = Object.assign({}, u.attr);
      at[1] = Math.round((at[1] || 100000) * bonus);
      at[2] = Math.round((at[2] || 20000) * bonus);
      at[35] = Math.round((at[35] || 20000) * bonus);
      at[3] = Math.round((at[3] || 10000) * bonus);
      at[36] = Math.round((at[36] || 10000) * bonus);
      return Object.assign({}, u, { attr: at });
    });
  }

  function mazeUnitsForNode(node) {
    const baseHeroes = mazeBaseHeroes();
    const mInfo = (node && node.monster && node.monster[0]) || null;
    const specs = mInfo && mInfo.monster_list.length
      ? mInfo.monster_list.map((m, i) => ({ pos: i + 1, card_id: m.card_id, lev: m.lev, boss: node.node_type === 2 && i === 0 }))
      : [{ pos: 1, card_id: 1460315, lev: 100, boss: true }];
    const cfgNode = (C.get('maze_node_json') || {})[node ? node.id : 0];
    const fl = cfgNode ? cfgNode.floor_id : 2;
    const scaleFactor = clamp(0.32 + (maze.chapterId - 1) * 0.14 + fl * 0.03 + (node && node.node_type === 2 ? 0.12 : 0), 0.3, 0.95);
    return DH.buildCustomFormation(specs, baseHeroes, { scaleFactor });
  }

  // =========================================================================
  // 2. ĐỊA LAO / UNDERGROUND (10111–10121)
  // =========================================================================
  const ug = {
    nowId: 1901001,
    countPass: 0,
    maxId: 1901001,
    endTime: now() + 86400 * 3,
    speItems: { 1: 2, 2: 2, 3: 1, 4: 0, 5: 0, 6: 0 }, // cho sẵn vài bình máu/nộ/kết liễu để test ngay!
    drawList: [],
    shopFlag: 0,
    shopIndices: [],
    dropItemIndex: 0,
    heroUids: [],      // danh sách uid tướng đã chọn vào Địa Lao (tối đa 5 con)
    heroState: {},     // uid -> { hp, hpMax, anger }
    monsterNowHp: 0,
    monsterMaxHp: 0,
    monsterNowAnger: 0,
    monsterMaxAnger: 100,
    isLastReward: 1,
  };

  let UG_IDS_CACHE = null;
  function getUgSortedIds() {
    if (UG_IDS_CACHE) return UG_IDS_CACHE;
    const tbl = C.get('underground_basic_json') || {};
    UG_IDS_CACHE = Object.keys(tbl)
      .filter(k => Array.isArray(tbl[k]))
      .map(k => ({ id: +k, sort: tbl[k][0] || 0 }))
      .sort((a, b) => a.sort - b.sort)
      .map(x => x.id);
    if (!UG_IDS_CACHE.length) UG_IDS_CACHE = [1901001];
    return UG_IDS_CACHE;
  }

  function getUgFloorCfg(id) {
    const row = (C.get('underground_basic_json') || {})[id];
    if (!Array.isArray(row)) return { sort: 1, dun_lev: 20, monster_bag_id: 190100101, difficulty_name: 'Nhập môn', dun_name: '1', reward: 1900001, id };
    return { sort: row[0], dun_lev: row[1], monster_bag_id: row[2], difficulty_name: row[3], dun_name: row[4], reward: row[5], id: row[6] || id };
  }

  function ensureUgSquad() {
    if (!ug.heroUids.length) {
      ug.heroUids = ctx.lineup().slice(0, 5).map(l => l.uid).filter(u => ctx.heroOf(u));
    }
    for (const uid of ug.heroUids) {
      const h = ctx.heroOf(uid);
      if (!h) continue;
      if (!ug.heroState[uid]) {
        const maxHp = (h.attr.find(a => a.key === 1) || {}).value || 300000;
        ug.heroState[uid] = { hp: maxHp, hpMax: maxHp, anger: 50 };
      }
    }
    if (!ug.monsterMaxHp) resetUgMonster();
  }

  function buildUgMonsterUnits() {
    const cfg = getUgFloorCfg(ug.nowId);
    const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
    const scaleFactor = clamp(0.35 + (cfg.sort - 1) * 0.015, 0.35, 1.4);
    const units = DH.buildFormationFromBag(cfg.monster_bag_id, baseHeroes, { scaleFactor, lev: cfg.dun_lev });
    // Địa lao là đấu tay đôi hoặc nhóm nhỏ theo đúng bag
    return units.slice(0, 4);
  }

  function resetUgMonster() {
    const units = buildUgMonsterUnits();
    const totalHp = units.reduce((s, u) => s + (u.attr[1] || 100000), 0);
    ug.monsterMaxHp = Math.max(10000, totalHp);
    ug.monsterNowHp = ug.monsterMaxHp;
    ug.monsterNowAnger = 0;
    ug.monsterMaxAnger = 100;
  }

  function rollUgShop() {
    const all = Object.values(C.get('underground_shop_item_json') || {}).filter(x => x && x.index);
    const out = [];
    for (let i = 0; i < 6 && all.length; i++) {
      const pick = all[Math.floor(Math.random() * all.length)];
      if (!out.includes(pick.index)) out.push(pick.index);
    }
    ug.shopIndices = out.length ? out : [1, 2, 3, 4, 5, 6];
  }

  function ugHeroInfoList() {
    ensureUgSquad();
    return ug.heroUids.map(uid => {
      const h = ctx.heroOf(uid);
      if (!h) return null;
      const st = ug.heroState[uid] || { hp: 100000, hpMax: 100000, anger: 50 };
      const clone = Object.assign({}, h, {
        attr: (h.attr || []).filter(a => a.key !== 27 && a.key !== 26 && a.key !== 25).concat([
          { key: 27, value: Math.max(0, Math.round(st.hp)) },
          { key: 26, value: Math.max(0, Math.round(st.anger)) },
          { key: 25, value: 100 },
        ]),
      });
      return clone;
    }).filter(Boolean);
  }

  // hết đợt thì mở đợt mới, đồng hồ không chạy số âm
  const again = (o, days) => { const t = now(), d = days * 86400; if (!(o.endTime > t)) o.endTime = o.endTime > 0 ? o.endTime + Math.ceil((t - o.endTime + 1) / d) * d : t + d; return o.endTime; };
  function ugInfoPayload() {
    ensureUgSquad();
    return {
      result: 0,
      now_id: ug.nowId,
      count_pass: ug.countPass,
      end_time: again(ug, 3),
      spe_item_list: [1, 2, 3, 4, 5, 6].map(idx => ({ index: idx, value: ug.speItems[idx] || 0 })),
      draw_list: ug.drawList,
      shop_flag: ug.shopFlag,
      drop_item_index: ug.dropItemIndex,
      hero_list: ugHeroInfoList(),
      monster_now_hp: Math.max(0, Math.round(ug.monsterNowHp)),
      monster_now_anger: Math.max(0, Math.round(ug.monsterNowAnger)),
      monster_max_hp: Math.max(1, Math.round(ug.monsterMaxHp)),
      monster_max_anger: ug.monsterMaxAnger || 100,
      is_last_reward: ug.isLastReward,
    };
  }

  function ugAdvanceFloor() {
    const ids = getUgSortedIds();
    const idx = ids.indexOf(ug.nowId);
    ug.countPass++;
    if (idx >= 0 && idx + 1 < ids.length) ug.nowId = ids[idx + 1];
    ug.maxId = Math.max(ug.maxId, ug.nowId);
    resetUgMonster();
    const dropItems = [[1, 35000 + ug.countPass * 4000], [27, 15000 + ug.countPass * 1500], [20601, 50]];
    const dropSpe = [];
    let dropType = 1;
    let dropIdx = 0;
    const r = Math.random();
    if (r < 0.45) {
      const speIdx = 1 + Math.floor(Math.random() * 6);
      ug.speItems[speIdx] = (ug.speItems[speIdx] || 0) + 1;
      dropSpe.push({ index: speIdx, value: 1 });
      dropType = 2;
      dropIdx = speIdx;
    } else if (r < 0.75) {
      ug.shopFlag = 1;
      rollUgShop();
      dropType = 3;
    }
    ug.dropItemIndex = dropIdx;
    return { dropType, dropItems, dropSpe, dropIdx };
  }

  // =========================================================================
  // 3. HANG CUỐI / ULTRA WORMHOLE (10151–10160)
  // =========================================================================
  const UW_WIN_REWARDS = [
    { win_num: 1, items: [[21300, 80], [2, 100], [1, 80000]] },
    { win_num: 3, items: [[21300, 150], [21301, 5], [2, 200]] },
    { win_num: 5, items: [[21300, 250], [21301, 10], [10006, 2]] },
    { win_num: 8, items: [[21300, 400], [21301, 15], [10103, 10]] },
    { win_num: 10, items: [[21300, 600], [21301, 25], [2, 500]] },
  ];

  const uw = {
    status: 1,
    endTime: now() + 86400 * 7,
    nodes: [],
    curNodeId: 1,
    heroes: [],      // drafted hero_info list (uid 750001+)
    nextUid: 750001,
    winNum: 0,
    resetNum: 0,
    refreshNum: 0,
    score: 0,
    curScore: 0,
    speCoin: 12,
    drawnWins: [],
    hasEntered: 0,
  };

  function getUwBuyableCards() {
    const tbl = C.get('ultrawormhole_hero_json') || {};
    const list = Object.values(tbl).filter(h => h && h.buy_price > 0 && TB.cards[h.card_id]);
    return list.length ? list : [{ card_id: 1170105, hero_id: 117, lev: 240, buy_price: 1, sell_price: 1, star: 1, monster_attr: [[1, 80000], [2, 12000], [3, 6000], [35, 12000], [36, 6000], [24, 90]] }];
  }

  function makeUwBuyList(seed) {
    const pool = getUwBuyableCards();
    const out = [];
    for (let pos = 1; pos <= 4; pos++) {
      const pick = pool[(seed + pos * 13 + Math.floor(Math.random() * pool.length)) % pool.length];
      out.push({ pos, card_id: pick.card_id, is_buy: 0 });
    }
    return out;
  }

  function initUwRun() {
    const bags = Object.keys(C.get('ultrawormhole_monsterbag_json') || {}).map(Number).filter(n => n > 0).sort((a, b) => a - b);
    uw.nodes = [];
    for (let i = 1; i <= 10; i++) {
      const mon_bag_id = bags[(i - 1) % Math.max(1, bags.length)] || (300 + i);
      uw.nodes.push({
        node_id: i,
        node_status: i === 1 ? 1 : 0,
        mon_bag_id,
        buy_list: makeUwBuyList(i * 17),
      });
    }
    uw.curNodeId = 1;
    uw.heroes = [];
    uw.winNum = 0;
    uw.curScore = 0;
    uw.speCoin = 12;
    uw.refreshNum = 0;
    uw.endTime = now() + 86400 * 7;
  }

  function ensureUwInit() {
    if (!uw.nodes.length) initUwRun();
  }

  function uwHeroFromCfg(cfg, uid) {
    const at = {};
    (cfg.monster_attr || []).forEach(([k, v]) => { at[k] = v * 6; });
    if (!at[1]) at[1] = 350000;
    if (!at[2]) at[2] = 45000;
    if (!at[3]) at[3] = 20000;
    if (!at[35]) at[35] = 45000;
    if (!at[36]) at[36] = 20000;
    if (!at[24]) at[24] = 110;
    const power = Math.round(at[1] * 0.12 + (at[2] + at[35]) * 1.5);
    at[34] = power;
    return DH.unitToHeroInfo({ uid, hero_id: cfg.hero_id, card: cfg.card_id, lev: cfg.lev || 240, stoneStage: cfg.stone_stage || 0, power, attr: at });
  }

  function uwTryMerge() {
    // Cơ chế cờ nhân phẩm Hang Cuối: 3 con cùng card_id -> tự động ghép lên bậc sao kế tiếp!
    const tbl = C.get('ultrawormhole_hero_json') || {};
    let merged = true;
    while (merged) {
      merged = false;
      const byCard = {};
      uw.heroes.forEach(h => { (byCard[h.card_id] = byCard[h.card_id] || []).push(h); });
      for (const [cidStr, arr] of Object.entries(byCard)) {
        if (arr.length < 3) continue;
        const cur = tbl[cidStr];
        if (!cur) continue;
        const next = Object.values(tbl).find(x => x && x.hero_id === cur.hero_id && x.star === (cur.star || 1) + 1);
        if (!next) continue;
        const rem = arr.slice(0, 3).map(x => x.uid);
        uw.heroes = uw.heroes.filter(h => !rem.includes(h.uid));
        uw.heroes.push(uwHeroFromCfg(next, uw.nextUid++));
        merged = true;
        break;
      }
    }
  }

  function uwInfoPayload() {
    ensureUwInit();
    const resetCost = uw.resetNum >= 3 ? [{ id: 2, num: 50 }] : [];
    const win_reward_list = UW_WIN_REWARDS.map(r => ({
      win_num: r.win_num,
      status: uw.drawnWins.includes(r.win_num) ? 2 : (uw.winNum >= r.win_num ? 1 : 0),
      item: toItems(r.items),
    }));
    return {
      result: 0,
      status: uw.status,
      status_end_time: again(uw, 7),
      node_list: uw.nodes,
      cur_node_id: uw.curNodeId,
      hero_list: uw.heroes,
      win_num: uw.winNum,
      reset_num: uw.resetNum,
      next_reset_cost: resetCost,
      refresh_num: uw.refreshNum,
      next_refresh_cost: [{ id: 1, num: 0 }],
      score: uw.score,
      cur_score: uw.curScore,
      spe_coin: uw.speCoin,
      win_reward_list,
      has_entered: uw.hasEntered,
    };
  }

  function buildUwEnemyUnits(monBagId) {
    const bag = (C.get('ultrawormhole_monsterbag_json') || {})[monBagId];
    const heroTbl = C.get('ultrawormhole_hero_json') || {};
    const specs = [];
    if (bag) {
      const bossSet = new Set(Array.isArray(bag.is_boss) ? bag.is_boss : []);
      for (let pos = 1; pos <= 6; pos++) {
        const cid = bag['pos_' + pos];
        if (cid) specs.push({ pos, card_id: cid, lev: (heroTbl[cid] && heroTbl[cid].lev) || 240, boss: bossSet.has(pos) });
      }
    }
    if (!specs.length) specs.push({ pos: 1, card_id: 1200105, lev: 240, boss: true }, { pos: 4, card_id: 1340105, lev: 240, boss: false });
    const refHeroes = uw.heroes.length ? uw.heroes : ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
    const scaleFactor = clamp(0.45 + uw.winNum * 0.045, 0.45, 0.92);
    return DH.buildCustomFormation(specs, refHeroes, { scaleFactor, lev: 240 });
  }

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const H = {
    // ----- Rừng Sương Mù / Maze (10070–10085) -----
    10070: (r, send) => send(10070, mazeInfoPayload()),
    10071: (r, send) => {
      ensureMazeInit();
      const id = +r.id || 0;
      const node = maze.nodes.find(n => n.id === id);
      if (!node) return send(10071, { result: 1, id });
      maze.chooseNodeId = id;
      send(10071, { result: 0, id });
    },
    10072: (r, send) => {
      ensureMazeInit();
      const id = +r.id || 0, shopId = +r.shop_id || 0;
      const node = maze.nodes.find(n => n.id === id);
      const entry = node && (node.shop || []).find(s => s.shop_id === shopId);
      if (!entry || entry.status === 1) return send(10072, { result: 1, id, shop_id: shopId, item: [] });
      if (entry.price && entry.price.num > 0) {
        const pay = BAG.takeItems([[entry.price.id, entry.price.num]], send);
        if (!pay.ok) return send(10072, { result: 2, id, shop_id: shopId, item: [] });
      }
      entry.status = 1;
      BAG.giveItems([[entry.item.id, entry.item.num]], send);
      send(10072, { result: 0, id, shop_id: shopId, item: [entry.item] });
      if (node.shop.every(s => s.status === 1)) mazeMarkFinished(id, send);
    },
    10073: (r, send) => {
      ensureMazeInit();
      const id = +r.id || 0, cardId = +r.card_id || 1460315;
      const node = maze.nodes.find(n => n.id === id);
      const pick = (node && (node.hero || []).find(h => h.card_id === cardId)) || { card_id: cardId, lev: 180, power: 600000 };
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildCustomFormation([{ pos: 1, card_id: pick.card_id, lev: pick.lev, uid: maze.nextHireUid++ }], baseHeroes, { scaleFactor: 1.05 });
      const hired = DH.unitToHeroInfo(units[0]);
      maze.hireHeroes.push(hired);
      send(10073, { result: 0, id, card_id: pick.card_id });
      send(10076, { hero_list: maze.hireHeroes });
      mazeMarkFinished(id, send);
    },
    10074: (r, send) => {
      ensureMazeInit();
      const id = +r.id || 0;
      let revCard = 0;
      const deadUid = Object.keys(maze.hpPct).find(u => maze.hpPct[u] <= 0);
      if (deadUid) {
        maze.hpPct[deadUid] = 100;
        const h = ctx.heroOf(+deadUid);
        if (h) revCard = h.card_id;
      } else {
        Object.keys(maze.hpPct).forEach(u => { maze.hpPct[u] = 100; });
        const first = ctx.lineup()[0] && ctx.heroOf(ctx.lineup()[0].uid);
        if (first) revCard = first.card_id;
      }
      send(10074, { result: 0, id, card_id: revCard, recover_id: 1 });
      mazeMarkFinished(id, send);
    },
    10075: (r, send) => {
      ensureMazeInit();
      const id = +r.id || 0;
      Object.keys(maze.hpPct).forEach(u => { maze.hpPct[u] = Math.min(100, (maze.hpPct[u] || 50) + 50); });
      send(10075, { result: 0, id });
      mazeMarkFinished(id, send);
    },
    10076: (r, send) => send(10076, { hero_list: maze.hireHeroes }),
    10077: (r, send) => {
      ensureMazeInit();
      const id = +r.id || maze.chooseNodeId;
      const node = maze.nodes.find(n => n.id === id) || maze.nodes.find(n => n.node_type <= 2);
      if (!node) return send(10077, { result: 1, id, battle_result: {}, buff_list: [] });
      maze.chooseNodeId = node.id;
      const enemyUnits = mazeUnitsForNode(node);
      // Lấy đội hình riêng Rừng Sương Mù (lineup_type = 20, có hỗ trợ Pet thuê trong maze.hireHeroes)
      let baseUnits = null;
      if (ctx.getCampGroups && ctx.buildTeamFromHeroList) {
        const hireLookup = uid => maze.hireHeroes.find(x => x.uid === +uid);
        const groups = ctx.getCampGroups(20, hireLookup);
        const hl = (groups[0] && groups[0].hero_list) || [];
        const built = ctx.buildTeamFromHeroList(hl, hireLookup);
        if (built.length) baseUnits = built;
      }
      const myUnits = applyMazeRunesToTeam(baseUnits && baseUnits.length ? baseUnits : ctx.myTeam());
      const sim = B.simulate(myUnits, enemyUnits);
      const script = B.buildScript(sim, maze.chapterId === 4 ? 'bg_105' : 'bg_103', { report_type: 1, dun_type: 17 });
      const battleId = script.battle_result_1.battle_id;
      let buffChoices = [];
      const rew = (node.monster && node.monster[0] && node.monster[0].reward_list) || [{ id: 1, num: 40000 }, { id: 17, num: 400 }];
      if (sim.win) {
        BAG.giveItems(rew, send);
        const isBoss = node.node_type === 2;
        if (isBoss) {
          // Boss cuối tầng: không hiện bảng chọn bùa để client kết thúc ngay và mở cổng sang tầng kế (10079)
          maze.pendingBuffs = [];
          mazeMarkFinished(node.id, send);
        } else {
          buffChoices = pickMazeRunes(3, false);
          maze.pendingBuffs = buffChoices;
        }
      }
      // Đăng ký thưởng trận vào 15010 với dun_type=17 để MazePanel._onNotifyDunEndReward mở MazeRuneDrawPanel / hoàn tất ô!
      if (ctx.registerBattleReward) {
        ctx.registerBattleReward(battleId, {
          dun_type: 17,
          dun_id: node.id,
          items: sim.win ? rew : [],
          spe_list: [],
          win: sim.win,
          skipGive: true,
        });
      }
      send(10077, { result: 0, id: node.id, battle_result: script.battle_result_1, buff_list: buffChoices });
    },
    10078: (r, send) => {
      ensureMazeInit();
      const id = +r.id || maze.chooseNodeId, buffId = +r.buff_id || (maze.pendingBuffs[0] || 1);
      if (buffId && !maze.buffs.includes(buffId)) maze.buffs.push(buffId);
      maze.pendingBuffs = [];
      send(10078, { result: 0, id, buff_id: buffId });
      mazeMarkFinished(id, send);
    },
    10079: (r, send) => {
      ensureMazeInit();
      const ch = maze.chapterId;
      const chestRew = [[2, 300 * ch], [1, 150000 * ch], [17, 1500 * ch], [10006, ch + 1], [10056, 3000 * ch]];
      BAG.giveItems(chestRew, send);
      const nextCh = +r.next_floor > 0 ? clamp(+r.next_floor, 1, 4) : (ch < 4 ? ch + 1 : 1);
      generateMazeChapter(nextCh);
      send(10079, { result: 0, items: toItems(chestRew) });
      send(10070, mazeInfoPayload());
    },
    10080: (r, send) => send(10080, { hero_list: maze.hireHeroes }),
    10081: (r, send) => {
      const id = +r.id || 0;
      if (id) mazeMarkFinished(id, null);
      send(10081, { id });
    },
    10082: (r, send) => {
      ensureMazeInit();
      const node = maze.nodes.find(n => n.id === +r.id);
      const units = mazeUnitsForNode(node);
      send(10082, { result: 0, hero_list: units.map(u => DH.unitToHeroInfo(u)), camp_list: DH.unitsToCamp(units) });
    },
    10083: (r, send) => {
      ensureMazeInit();
      const node = maze.nodes.find(n => n.id === +r.id);
      const units = mazeUnitsForNode(node);
      const pick = units.find(u => u.card === +r.card_id) || units[0];
      send(10083, { result: 0, hero_info: DH.unitToHeroInfo(pick) });
    },
    10084: (r, send) => {
      const baseHeroes = ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean);
      const units = DH.buildCustomFormation([{ pos: 1, card_id: +r.card_id || 1460315, lev: 180 }], baseHeroes, { scaleFactor: 1.0 });
      send(10084, { result: 0, hero_info: DH.unitToHeroInfo(units[0]) });
    },
    10085: (r, send) => {
      Object.keys(maze.hpPct).forEach(u => { maze.hpPct[u] = 100; });
      send(10085, { result: 0 });
    },

    // ----- Địa Lao / Underground (10111–10121) -----
    10111: (r, send) => send(10111, ugInfoPayload()),
    10116: (r, send) => {
      const uids = (r.hero_uid_list || []).filter(u => ctx.heroOf(u)).slice(0, 5);
      if (!uids.length) return send(10116, { result: 1 });
      ug.heroUids = uids;
      ug.heroState = {};
      ensureUgSquad();
      send(10116, { result: 0 });
      send(10111, ugInfoPayload());
    },
    10112: (r, send) => {
      ensureUgSquad();
      const uid = +r.hero_uid || ug.heroUids[0];
      const h = ctx.heroOf(uid);
      if (!h) return send(10112, { result: 1, battle_result: { battle_id: 0, max_big_round_num: 15, battles: [], stat: [], result: 2, bg_map: 'bg_104', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 }, guide_group_list: [], show_flag: 0 }, drop_type: 0, drop_item_list: [], drop_spe_list: [], drop_item_index: 0 });
      const st = ug.heroState[uid] || { hp: (h.attr.find(a => a.key === 1) || {}).value || 300000, hpMax: (h.attr.find(a => a.key === 1) || {}).value || 300000, anger: 50 };
      const atkMul = 1 + (ug.speItems[5] || 0) * 0.04;
      const ultMul = (ug.speItems[4] || 0) * 400;
      const critMul = (ug.speItems[6] || 0) * 400;
      const myAttr = {};
      (h.attr || []).forEach(a => { myAttr[a.key] = a.value; });
      myAttr[1] = Math.max(1000, Math.round(st.hp > 0 ? st.hp : st.hpMax));
      myAttr[2] = Math.round((myAttr[2] || 30000) * atkMul);
      myAttr[35] = Math.round((myAttr[35] || 30000) * atkMul);
      if (ultMul) myAttr[33] = (myAttr[33] || 0) + ultMul;
      if (critMul) myAttr[6] = (myAttr[6] || 0) + critMul;

      const enemyUnits = buildUgMonsterUnits();
      const hpRatio = ug.monsterMaxHp > 0 ? clamp(ug.monsterNowHp / ug.monsterMaxHp, 0.05, 1) : 1;
      enemyUnits.forEach(u => { u.attr[1] = Math.max(1000, Math.round(u.attr[1] * hpRatio)); });

      const sim = B.simulate([{ card: h.card_id, pos: 4, attr: myAttr, e24: ctx.battleTag && ctx.battleTag(h) }], enemyUnits);
      const script = B.buildScript(sim, 'bg_104', { report_type: 1, dun_type: 19 });
      let drop = { dropType: 0, dropItems: [], dropSpe: [], dropIdx: 0 };
      const myU = (sim.units || []).find(u => u.camp === 1);
      if (myU) {
        st.hp = Math.max(0, Math.min(st.hpMax, myU.hp));
        st.anger = clamp(myU.anger || 0, 0, 100);
        ug.heroState[uid] = st;
      }
      if (sim.win) {
        drop = ugAdvanceFloor();
        BAG.giveItems(drop.dropItems, send);
      } else {
        const remEnemyHp = (sim.units || []).filter(u => u.camp === 2).reduce((s, u) => s + Math.max(0, u.hp), 0);
        ug.monsterNowHp = Math.max(1, remEnemyHp);
      }
      send(10112, {
        result: 0,
        battle_result: script.battle_result_1,
        drop_type: drop.dropType,
        drop_item_list: toItems(drop.dropItems),
        drop_spe_list: drop.dropSpe,
        drop_item_index: drop.dropIdx,
      });
      send(10111, ugInfoPayload());
    },
    10113: (r, send) => {
      const idx = +r.index || 1;
      const cfg = (C.get('underground_reward_json') || {})[idx];
      if (!cfg || ug.drawList.includes(idx) || ug.countPass < (cfg.num || 0)) {
        return send(10113, { result: 1, index: idx });
      }
      ug.drawList.push(idx);
      BAG.giveItems(cfg.award || [[1, 50000], [27, 20000]], send);
      send(10113, { result: 0, index: idx });
    },
    10114: (r, send) => {
      const idx = +r.index || 1;
      const cfg = (C.get('underground_shop_item_json') || {})[idx];
      if (!cfg) return send(10114, { result: 1, index: idx });
      const price = cfg.privilege_price || cfg.price || [];
      if (price.length) {
        const pay = BAG.takeItems(price, send);
        if (!pay.ok) return send(10114, { result: 2, index: idx });
      }
      BAG.giveItems(cfg.item || [], send);
      ug.shopIndices = ug.shopIndices.filter(x => x !== idx);
      if (!ug.shopIndices.length) ug.shopFlag = 0;
      send(10114, { result: 0, index: idx });
    },
    10115: (r, send) => {
      if (!ug.shopIndices.length) rollUgShop();
      send(10115, { index_list: ug.shopIndices });
    },
    10117: (r, send) => {
      ensureUgSquad();
      const idx = +r.index || 1, uid = +r.hero_uid || ug.heroUids[0];
      if ((ug.speItems[idx] || 0) <= 0) return send(10117, { result: 1, index: idx, hero: ugHeroInfoList()[0] || {} });
      ug.speItems[idx]--;
      const st = ug.heroState[uid];
      if (idx === 1 && st) st.hp = Math.min(st.hpMax, Math.round(st.hp + st.hpMax * 0.5));
      else if (idx === 2 && st) st.anger = 100;
      else if (idx === 3) {
        const drop = ugAdvanceFloor();
        BAG.giveItems(drop.dropItems, send);
        send(10120, { drop_type: drop.dropType, drop_item_list: toItems(drop.dropItems), drop_spe_list: drop.dropSpe, drop_item_index: drop.dropIdx });
      }
      const hero = ugHeroInfoList().find(x => x.uid === uid) || ugHeroInfoList()[0];
      send(10117, { result: 0, index: idx, hero });
      send(10111, ugInfoPayload());
    },
    10118: (r, send) => {
      ug.shopFlag = 0;
      ug.shopIndices = [];
      send(10118, { result: 0, now_id: ug.nowId });
    },
    10119: (r, send) => {
      const bots = ctx.PVP ? ctx.PVP.bots() : [];
      const mySimple = ctx.lineup().slice(0, 5).map(l => ctx.heroOf(l.uid)).filter(Boolean).map(h => ({ card_id: h.card_id, lev: h.lev }));
      const rows = bots.map((b, i) => ({
        rank: 0, role_id: b.role_id, role_lev: b.lev || 180, name: b.name,
        role_icon: { face_id: b.face_id || 1, frame_id: b.frame_id || 0 },
        power: ctx.PVP.botSimpleRole(b).power, guild_name: 'Hội Quán Kanto',
        max_id: 1901001 + (5 - i) * 8,
        simple_hero_list: (b.cards || []).slice(0, 5).map(c => ({ card_id: c, lev: b.lev || 180 })),
      }));
      rows.push({
        rank: 0, role_id: role.role_id || 1, role_lev: role.lev || 200, name: role.name || 'Binh',
        role_icon: role.role_icon || { face_id: 1, frame_id: 0 },
        power: ctx.PVP ? ctx.PVP.teamPower() : 9999999,
        guild_name: (ctx.getGuildName && ctx.getGuildName()) || 'Thần Thú Hội',
        max_id: ug.maxId, simple_hero_list: mySimple,
      });
      rows.sort((a, b) => b.max_id - a.max_id || b.power - a.power);
      rows.forEach((x, i) => { x.rank = i + 1; });
      const myR = rows.find(x => x.role_id === (role.role_id || 1));
      send(10119, { my_rank: myR ? myR.rank : 1, max_id: ug.maxId, rank_list: rows });
    },
    10121: (r, send) => {
      ug.isLastReward = 0;
      const rew = [[1, 150000], [27, 60000], [20601, 200], [2, 150]];
      BAG.giveItems(rew, send);
      send(10121, { result: 0, drop_item_list: toItems(rew), drop_spe_list: [{ index: 1, value: 1 }, { index: 2, value: 1 }] });
    },

    // ----- Hang Cuối / Ultra Wormhole (10151–10160) -----
    10151: (r, send) => send(10151, uwInfoPayload()),
    10152: (r, send) => {
      uw.hasEntered = 1;
      send(10152, { result: 0, has_entered: 1 });
    },
    10153: (r, send) => {
      ensureUwInit();
      const pos = +r.pos || 1;
      const node = uw.nodes.find(n => n.node_id === uw.curNodeId) || uw.nodes[0];
      const slot = node && (node.buy_list || []).find(b => b.pos === pos);
      if (!slot || slot.is_buy) return send(10153, { result: 1, card_id: 0, hero: uw.heroes[0] || DH.unitToHeroInfo({ uid: 750001, card: 1170105, lev: 240, attr: {} }), pos });
      const cfg = (C.get('ultrawormhole_hero_json') || {})[slot.card_id] || getUwBuyableCards()[0];
      const price = Math.max(1, cfg.buy_price || 1);
      if (uw.speCoin < price) return send(10153, { result: 2, card_id: 0, hero: uw.heroes[0] || DH.unitToHeroInfo({ uid: 750001, card: 1170105, lev: 240, attr: {} }), pos });
      uw.speCoin -= price;
      slot.is_buy = 1;
      const hero = uwHeroFromCfg(cfg, uw.nextUid++);
      uw.heroes.push(hero);
      uwTryMerge();
      send(10153, { result: 0, card_id: hero.card_id, hero, pos });
      send(10151, uwInfoPayload());
    },
    10154: (r, send) => {
      ensureUwInit();
      const id = +r.id || 0;
      const idx = uw.heroes.findIndex(h => h.uid === id);
      if (idx < 0) return send(10154, { result: 1, id });
      const removed = uw.heroes.splice(idx, 1)[0];
      const cfg = (C.get('ultrawormhole_hero_json') || {})[removed.card_id];
      uw.speCoin += Math.max(1, (cfg && cfg.sell_price) || 1);
      send(10154, { result: 0, id });
      send(10151, uwInfoPayload());
    },
    10155: (r, send) => {
      ensureUwInit();
      const node = uw.nodes.find(n => n.node_id === uw.curNodeId);
      if (node) node.node_status = 2;
      if (uw.curNodeId < uw.nodes.length) {
        uw.curNodeId++;
        const next = uw.nodes.find(n => n.node_id === uw.curNodeId);
        if (next) next.node_status = 1;
      }
      uw.speCoin += 4;
      send(10155, { result: 0, spe_coin: uw.speCoin });
      send(10151, uwInfoPayload());
    },
    10156: (r, send) => {
      const bots = ctx.PVP ? ctx.PVP.bots() : [];
      const rows = bots.map((b, i) => ({
        rank: 0, score: 1600 - i * 220,
        simple_role: ctx.PVP.botSimpleRole(b),
        hero_list: (b.cards || []).slice(0, 6),
      }));
      rows.push({
        rank: 0, score: uw.score,
        simple_role: ctx.PVP ? ctx.PVP.mySimpleRole() : { role_id: 1, name: role.name || 'Binh', role_icon: role.role_icon, lev: role.lev, power: role.power, vip_lev: role.vip_lev, srv_id: 1 },
        hero_list: (uw.heroes.length ? uw.heroes : ctx.lineup().map(l => ctx.heroOf(l.uid)).filter(Boolean)).slice(0, 6).map(h => h.card_id),
      });
      rows.sort((a, b) => b.score - a.score);
      rows.forEach((x, i) => { x.rank = i + 1; });
      const myR = rows.find(x => x.simple_role.role_id === (role.role_id || 1));
      send(10156, { result: 0, rank_list: rows, my_rank: myR ? myR.rank : 1, hero_list: myR ? myR.hero_list : [] });
    },
    10157: (r, send) => {
      const winTarget = +r.id || 1;
      const cfg = UW_WIN_REWARDS.find(x => x.win_num === winTarget);
      if (!cfg || uw.drawnWins.includes(winTarget) || uw.winNum < winTarget) {
        return send(10157, { result: 1, id: winTarget });
      }
      uw.drawnWins.push(winTarget);
      BAG.giveItems(cfg.items, send);
      send(10157, { result: 0, id: winTarget });
      send(10151, uwInfoPayload());
    },
    10158: (r, send) => {
      if (uw.resetNum >= 3) BAG.takeItems([[2, 50]], send);
      uw.resetNum++;
      initUwRun();
      send(10158, { result: 0 });
      send(10151, uwInfoPayload());
    },
    10159: (r, send) => {
      ensureUwInit();
      const cost = 2;
      if (uw.speCoin < cost) return send(10159, { result: 2 });
      uw.speCoin -= cost;
      uw.refreshNum++;
      const node = uw.nodes.find(n => n.node_id === uw.curNodeId);
      if (node) node.buy_list = makeUwBuyList(uw.curNodeId * 31 + uw.refreshNum * 7);
      send(10159, { result: 0 });
      send(10151, uwInfoPayload());
    },
    10160: (r, send) => {
      ensureUwInit();
      const node = uw.nodes.find(n => n.node_id === uw.curNodeId) || uw.nodes[0];
      const enemyUnits = buildUwEnemyUnits(node ? node.mon_bag_id : 301);
      const myUnits = uw.heroes.length
        ? uw.heroes.slice(0, 6).map((h, i) => {
            const at = {}; (h.attr || []).forEach(a => { at[a.key] = a.value; });
            return { card: h.card_id, pos: i + 1, lev: h.lev || 240, attr: at };
          })
        : ctx.myTeam();
      const sim = B.simulate(myUnits, enemyUnits);
      const script = B.buildScript(sim, 'bg_105', { report_type: 1, dun_type: 25 });
      if (sim.win) {
        uw.winNum++;
        uw.curScore += 150 + uw.winNum * 25;
        uw.score = Math.max(uw.score, uw.curScore);
        uw.speCoin += 6;
        if (node) node.node_status = 2;
        if (uw.curNodeId < uw.nodes.length) {
          uw.curNodeId++;
          const next = uw.nodes.find(n => n.node_id === uw.curNodeId);
          if (next) next.node_status = 1;
        }
        BAG.giveItems([[21300, 60 + uw.winNum * 10], [1, 60000]], send);
      }
      send(10160, { result: 0, battle_result: script.battle_result_1, spe_coin: uw.speCoin, node_id: uw.curNodeId });
      send(10151, uwInfoPayload());
    },
  };

  return {
    handlers: H,
    dump: () => ({ v: 1, maze, ug, uw }),
    load: d => {
      if (!d) return;
      if (d.maze) {
        Object.assign(maze, d.maze);
        // Di chuyển save Rừng Sương Mù cũ: sửa chapterStatus ngược (1->0 khi còn ô chưa đi) & node_type bị hoán đổi 4/6/7
        const hasBossLeft = (maze.nodes || []).some(n => n.node_type === 2);
        if (maze.chapterStatus === 1 && hasBossLeft) maze.chapterStatus = 0;
        const badNodes = (maze.nodes || []).some(n => (n.node_type === 4 && (!n.hero || !n.hero.length)) || (n.node_type === 6 && (!n.shop || !n.shop.length)));
        if (badNodes) generateMazeChapter(maze.chapterId || 1);
      }
      if (d.ug) Object.assign(ug, d.ug);
      if (d.uw) Object.assign(uw, d.uw);
    },
  };
}

module.exports = { make };
