// Thần Thú GO – Tạo phiên chơi độc lập cho từng tài khoản (createSession) + giữ nguyên phiên mặc định Offline/Test!
const now = () => Math.floor(Date.now() / 1000);
const HEROES_RAW = require('./heroes.json');
const UP24 = require('./up2024');
const E24M = require('./era24'), M24M = require('./misc24'), NP = require('./new_pets'), M25M = require('./modes24');
const SHOP = require('./shop_tables.json');
const B = require('./battle');
const GM = require('./growth');
const A4M = require('./battle_data');
const DH = require('./dun_helper');
const SAVE_DEF = require('./save');
const EVO = require('./evo');
const LV = require('./level');
const BRM = require('./berry');
const OBM = require('./orb');
const BAGM = require('./bag');
const BXM = require('./bag_ext');
const GCM = require('./gacha_ext');
const AFKM = require('./afk');
const TKM = require('./tasks');
const BRAM = require('./bracelet');
const POTM = require('./potential');
const SRM = require('./star');
const SHM = require('./soul_heart');
const WPM = require('./weapon');
const GEM = require('./god_eqm');
const AGM = require('./adv_god');
const ORM = require('./origin');
const FSM = require('./fashion');
const TTM = require('./trainer_treasure');
const PVEM = require('./pve');
const EVM = require('./events');
const ACTM = require('./activities');
const SHOPM = require('./shop_auction');
const STM = require('./stone');
const QKM = require('./quick_afk');
const PVPM = require('./pvp_bots');
const GLDM = require('./guild');
const SPM = require('./social_profile');
const RBM = require('./reborn_modes');
const SUM = require('./social_util');
const PMM = require('./park_meet');
const CIM = require('./cross_islands');
const CEM = require('./cross_endgame');
const STAR_TABLES = require('./star_tables.json');
const ADMIN_KIT = require('./admin_kit');

let GC = { chests: {}, scoreReward: [], vipGift: [] };
try { GC = require('./gacha.json'); } catch (e) { console.log('gacha.json lỗi, dùng mặc định:', e.message); }

const LIST = B.TB.list1;
const firstDun = LIST[0];
const nextOf = {};
LIST.forEach((d, i) => { nextOf[d] = LIST[i + 1] || null; });
const okHero = new Set(B.TB.okcards.map(c => B.TB.cards[c][0]));
const STARTER_IDS = [123]; // Tài khoản mới Lv.1 VIP 0 bắt đầu từ đầu như bản gốc với Pichu (123) Lv.1

function createSession(opts = {}) {
  const isMP = !!opts.isMultiplayer;
  const isAdmin = !!opts.isAdmin;
  const isFreshMP = isMP && !isAdmin; // Tài khoản người chơi thường: Lv.1, VIP 0, bắt đầu từ đầu như bản gốc với Pichu + hướng dẫn tân thủ; riêng Admin full max!
  const SAVE = opts.saveAdapter || SAVE_DEF;
  const hub = opts.hub || null;
  const G = isMP ? GM.createInstance() : GM;
  const A4 = isMP ? A4M.createInstance() : A4M;

  const info = { server_id: 1, server_name: isMP ? 'S1 Thần Thú Online' : 'Offline', name: isMP ? 'S1 Thần Thú Online' : 'Offline', status: 1 };
  const role = isFreshMP ? {
    role_id: opts.roleId || 10001,
    role_icon: { face_id: 1, frame_id: 0 },
    name: opts.username || ('HLV_' + (opts.roleId || 10001)),
    srv_id: 1,
    power: 0,
    vip_lev: 0,
    lev: 1,
    attr_list: [
      { key: 1, value: 20000 },   // Xu khởi đầu tân thủ
      { key: 2, value: 200 },     // Kim cương khởi đầu tân thủ
      { key: 4, value: 1 },       // Cấp Trainer Lv.1
      { key: 5, value: 0 },       // EXP Trainer
      { key: 6, value: 0 },       // Điểm VIP = 0 (VIP 0 chuẩn bản gốc!)
    ],
    token_list: [],
  } : {
    role_id: isAdmin ? (opts.roleId || 9999) : 1,
    role_icon: { face_id: 1, frame_id: 0 },
    name: isAdmin ? (opts.displayName || (opts.roleId === 9998 ? 'Admin Binh 2' : 'Admin Binh')) : 'Binh',
    srv_id: 1,
    power: 99999999,
    vip_lev: 20,
    lev: isAdmin ? 200 : 100,
    attr_list: [
      { key: 1, value: isAdmin ? 9999999999 : 999999999 },
      { key: 2, value: isAdmin ? 9999999999 : 999999999 },
      { key: 4, value: isAdmin ? 200 : 100 },
      { key: 5, value: 0 },
      { key: 6, value: isAdmin ? 9999999 : 202500 },
    ],
    token_list: [],
  };

  // Nạp toàn bộ 96 loài Pokémon (1 con mỗi loài). Tài khoản thường Online: Lv.1 + thẻ sao gốc thấp nhất; Admin: full như bản test!
  const heroes = HEROES_RAW.map(([id, card, attr], i) => ({
    uid: i + 1,
    hero_id: id,
    lev: isFreshMP ? 1 : (isAdmin ? 200 : 100),
    real_lev: isFreshMP ? 1 : (isAdmin ? 200 : 100),
    card_id: card,
    attr: attr.map(a => ({ key: a.key, value: a.value })),
  }));

  EVO.install(G, role, { keepRoleLev: isFreshMP });
  LV.install(G, EVO);

  let lastBattle = { id: 0, dun: 0, win: false };
  let curDun = firstDun;
  let stage = isMP ? 1 : (+process.env.TTG_STAGE || 1);
  let enemy = null;

  heroes.forEach(h => {
    G.init(h);
    if (isFreshMP) {
      // Hạ về thẻ thấp nhất trong chuỗi tiến hóa (5★ E1 / bậc gốc) + Lv.1 để người chơi tự cày & nâng sao/tiến hóa dần
      const ch = G.chainOf(h);
      if (ch.length) h.card_id = ch[0];
      h.lev = h.real_lev = 1;
      G.recalc(h);
    }
  });

  let lineup;
  if (isFreshMP) {
    // Khởi đầu trống để hướng dẫn tân thủ Group 2 hướng dẫn bấm Lên Trận Nhanh (Pichu 123); nếu bỏ qua hướng dẫn hoặc vào trận sẽ tự điền Pichu!
    lineup = [];
  } else {
    lineup = heroes.filter(h => h.attr.length).slice(0, 6).map((h, i) => ({ uid: h.uid, pos: i + 1 }));
  }

  let lineupsByType = {}; // lineup_type -> [{ group, hero_list: [{ uid, pos }] }]
  let campMeta = { treasureType: 1, suitId: 0, strategy: 1 }; // Bảo Vật Trainer & Bộ Thời Trang đang gắn trên đội hình chính
  const MULTI_LINEUP_SPEC = {
    13: [4, 4], 14: [4, 4], 15: [6, 6],
    1071: [6, 6, 6], 1072: [6, 6, 6], 1081: [6, 6, 6],
    1201: [4, 4], 1202: [5, 5], 1203: [6, 6],
    1204: [4, 4, 4], 1205: [5, 5, 5], 1206: [6, 6, 6],
  };
  function defaultCampExtras() {
    return {
      trainer_treasure: TT ? TT.getMsg(campMeta.treasureType || 1) : {},
      suit_camp: FS ? FS.suitCampMsg(campMeta.suitId || 0) : { suit_id: 0, skill_group_id: 0 },
    };
  }
  function cleanGroupList(groups, allowExtra) {
    return (groups || []).map((g, gi) => {
      const tType = (g.trainer_treasure && g.trainer_treasure.type) ? +g.trainer_treasure.type : (campMeta.treasureType || 1);
      const sId = (g.suit_camp && g.suit_camp.suit_id) ? +g.suit_camp.suit_id : (campMeta.suitId || 0);
      const sType = (g.strategy && +g.strategy.type) || campMeta.strategy || 1;
      return {
        group: +g.group || (gi + 1),
        hero_list: Object.assign((g.hero_list || []).filter(x => x && x.uid && (heroOf(x.uid) || (allowExtra && allowExtra(x.uid)))).map((x, idx) => ({ uid: +x.uid, pos: +x.pos || (idx + 1) })), { strat: sType }),   // strat: Chiến Thuật riêng của đội này, dùng khi vào trận
        trainer_treasure: TT ? TT.getMsg(tType) : (g.trainer_treasure || {}),
        suit_camp: FS ? FS.suitCampMsg(sId) : (g.suit_camp || { suit_id: 0, skill_group_id: 0 }),
        strategy: E24 ? E24.stratMsg(sType) : {},
      };
    });
  }
  function defaultMultiGroups(lt) {
    const spec = MULTI_LINEUP_SPEC[lt];
    if (!spec) return null;
    // Sắp xếp pet mạnh nhất trước để tự chia đủ các đội (VD Khu Indigo 1201: 2 đội 4v4)
    const owned = live().filter(h => h && h.attr && h.attr.length)
      .slice().sort((a, b) => ((b.attr.find(x => x.key === 34) || {}).value || 0) - ((a.attr.find(x => x.key === 34) || {}).value || 0));
    const groups = [];
    let cursor = 0;
    for (let gi = 0; gi < spec.length; gi++) {
      const cap = spec[gi];
      const remGroups = spec.length - gi;
      const remHeroes = Math.max(0, owned.length - cursor);
      const take = remHeroes >= cap * remGroups ? cap : Math.max(remHeroes > 0 ? 1 : 0, Math.min(cap, Math.ceil(remHeroes / remGroups)));
      const slice = owned.slice(cursor, cursor + take);
      cursor += slice.length;
      groups.push({
        group: gi + 1,
        hero_list: slice.map((h, i) => ({ uid: h.uid, pos: i + 1 })),
        trainer_treasure: TT ? TT.getMsg((gi % 6) + 1) : {},
        suit_camp: FS ? FS.suitCampMsg(0) : { suit_id: 0, skill_group_id: 0 },
      });
    }
    return groups;
  }
  function getCampGroups(lt, allowExtra) {
    lt = +lt || 0;
    const saved = lineupsByType[lt];
    if (Array.isArray(saved) && saved.length) {
      const cleaned = cleanGroupList(saved, allowExtra);
      if (cleaned.some(g => g.hero_list.length > 0)) return cleaned;
    }
    if (MULTI_LINEUP_SPEC[lt]) return defaultMultiGroups(lt);
    const ex = defaultCampExtras();
    return [{ group: 1, hero_list: lineup.filter(l => heroOf(l.uid)), trainer_treasure: ex.trainer_treasure, suit_camp: ex.suit_camp, strategy: E24 ? E24.stratMsg(campMeta.strategy || 1) : {} }];
  }
  const camp = (lt = 0) => ({ lineup_type: +lt || 0, camp_group_list: getCampGroups(lt) });
  function pruneDeletedFromLineups(uids) {
    const rm = new Set(uids || []);
    if (!rm.size) return;
    lineup = lineup.filter(l => !rm.has(l.uid));
    Object.keys(lineupsByType).forEach(k => {
      lineupsByType[k] = (lineupsByType[k] || []).map(g => Object.assign({}, g, {
        hero_list: (g.hero_list || []).filter(l => !rm.has(l.uid)),
      }));
    });
  }
  function buildTeamFromHeroList(heroList, extraHeroFn) {
    return (heroList || []).map((l, idx) => {
      const h = heroOf(l.uid) || (extraHeroFn && extraHeroFn(l.uid));
      if (!h) return null;
      const a = {};
      (h.attr || []).forEach(x => { a[x.key] = x.value; });
      if (!a[1]) { a[1] = 30000; a[2] = 4000; a[3] = 1500; a[35] = 4000; a[36] = 1500; }
      return { card: h.card_id, pos: l.pos || (idx + 1), lev: h.lev || 1, attr: a, ol: OR.skillLevels(h), e24: heroOf(l.uid) ? E24.battleTag(h, heroList.strat || campMeta.strategy) : undefined };
    }).filter(Boolean);
  }
  const BASE_N = heroes.length;
  const del = new Set();
  const bag = {};
  let BR, OB, BRA, POT, SH, AG, BX, OR, FS, TT, E24, M24, M25;
  const _delAdd = del.add.bind(del);
  del.add = u => { _delAdd(u); if (BR) BR.onHeroGone(u); if (OB) OB.onHeroGone(u); if (POT) POT.onHeroGone(u); if (SH) SH.onHeroGone(u); if (OR) OR.onHeroGone(u); if (E24) E24.onHeroGone(u); return del; };
  const live = () => heroes.filter(h => !del.has(h.uid));
  const heroOf = u => { const h = heroes[u - 1]; return h && !del.has(h.uid) ? h : null; };

  function ensureLineup() {
    if (lineup.length) return;
    const owned = live().filter(h => h.attr && h.attr.length);
    if (owned.length) lineup = owned.slice(0, 6).map((h, i) => ({ uid: h.uid, pos: i + 1 }));
  }

  function myTeam() {
    ensureLineup();
    return lineup.map(l => {
      const h = heroOf(l.uid);
      if (!h) return null;
      const a = {};
      h.attr.forEach(x => { a[x.key] = x.value; });
      if (!a[1]) { a[1] = 30000; a[2] = 4000; a[3] = 1500; a[35] = 4000; a[36] = 1500; }
      return { card: h.card_id, pos: l.pos, lev: h.lev || 1, attr: a, ol: OR.skillLevels(h), e24: E24.battleTag(h, campMeta.strategy) };   // ol: cấp chiêu Origin & lev thật của pet!
    }).filter(Boolean);
  }
  const afkInfo = () => ({ g_dun_id: curDun, afk_type_list: [1, 2, 3].map(t => ({ dun_type: t, remain_sweep_num: 0, cur_dun_id: t === 1 ? curDun : B.TB.first[t], can_draw_dun_chest_list: [], next_chest_dun_id: 0 })) });

  // Tự động lên cấp Trainer theo EXP nhận được (attr 5 -> attr 4 / role.lev)
  function applyTrainerLevelUp() {
    const aExp = role.attr_list.find(a => a.key === 5);
    const aLev = role.attr_list.find(a => a.key === 4);
    if (!aExp || !aLev) return;
    while (role.lev < 200) {
      const need = Math.max(200, role.lev * 250);
      if (aExp.value < need) break;
      aExp.value -= need;
      role.lev++;
      aLev.value = role.lev;
    }
  }

  const CHESTS = [1, 2, 5], chestScore = {}, chestReward = {}, chestWish = {};
  const ODDS = new Proxy({}, { get: (_, t) => (GC.chests[t] || GC.chests[1] || {}).odds || [70, 25, 5] });
  const cfgOf = t => GC.chests[t] || GC.chests[1] || {};
  const BAG = BAGM.make({
    bag, role,
    getBR: () => BR, getOB: () => OB, getSH: () => SH, getAG: () => AG,
    isBerry: BRM.isBerry, isOrb: OBM.isOrb,
    isSoul: id => !!(SH && SH.isSoul(id)),
    isAdv: id => !!(AG && AG.isAdv(id)),
  });
  const _origGiveItems = BAG.giveItems;
  BAG.giveItems = (list, send) => {
    const res = _origGiveItems(list, send);
    const hasExp = (list || []).some(x => (Array.isArray(x) ? +x[0] : +x.id) === 5);
    const hasVip = (list || []).some(x => (Array.isArray(x) ? +x[0] : +x.id) === 6);
    if (hasExp) {
      const oldLev = role.lev;
      applyTrainerLevelUp();
      if (role.lev !== oldLev && send) send(4001, { attr_list: role.attr_list.map(a => ({ key: a.key, value: a.value })) });
    }
    if (hasVip && BX) {
      const nv = BX.vipLevNow();
      if (nv > (role.vip_lev || 0)) role.vip_lev = nv;
    }
    return res;
  };
  function giveItems(list, send) { return BAG.giveItems(list, send); }

  const POOL = heroes.slice(0, BASE_N).filter(h => h.ref && G.chainOf(h).length > 1 && okHero.has(h.hero_id));
  function drawPet(type) {
    const odds = ODDS[type] || ODDS[1];
    let r = Math.random() * 100, pos = 0;
    for (let i = 0; i < odds.length; i++) { pos = i; if ((r -= odds[i]) < 0) break; }
    const tpl = POOL[Math.floor(Math.random() * POOL.length)], ch = G.chainOf(tpl);
    const h = G.spawn(tpl, heroes.length + 1, 1, ch[Math.min(pos, ch.length - 1)]);
    heroes.push(h);
    return h;
  }
  const chestList = () => ({ chest_type_list: CHESTS.map(t => ({ chest_type: t, next_free_time: -1, free_remain_num: 0, remain_num: 0, score: chestScore[t] || 0, reward_score: chestReward[t] || 0, start_time: 0, end_time: 0, career: 0 })), wish_list: CHESTS.map(t => ({ chest_type: t, need_num: 0, cur_num: 0, race: chestWish[t] || 0 })), score_new: 0, score_box: { cost_score: 0, item_id: 0, desc: '' } });
  const coinPush = () => ({ attr_list: role.attr_list.map(a => ({ key: a.key, value: a.value })) });

  BR = BRM.make({ bag, role, heroOf, G });
  OB = OBM.make({ bag, role, heroOf, G, heroes: () => heroes });
  heroes.forEach(OB.ready);
  { const _hp = heroes.push.bind(heroes); heroes.push = (...a) => { a.forEach(OB.ready); return _hp(...a); }; }

  // ===== Nạp tiến trình đã lưu =====
  let sv = SAVE.read();
  let adminKitV = (sv && sv.adminKitV) || 0;
  let adminKitUpgraded = false;
  if (isAdmin && adminKitV < ADMIN_KIT.ADMIN_KIT_VERSION) {
    // Nâng cấp acc Admin lên FULL MAX KIT (96 pet Lv.500/Max + full trang bị/ngọc/quả/hồn tâm/thần khí/origin/tiềm lực/tài nguyên)
    const kit = ADMIN_KIT.buildAdminFullSave(heroes, G, role.name);
    sv = Object.assign({}, sv || {}, kit);
    adminKitV = ADMIN_KIT.ADMIN_KIT_VERSION;
    adminKitUpgraded = true;
  }
  if (sv && sv.v === 1) {
    const tplOf = id => heroes.slice(0, BASE_N).find(h => h.hero_id === id && h.ref) || NP.tpl(heroes, G, id);
    if (!isMP && (sv.demote || 0) !== G.DEMOTE) {
      console.log('TTG_DEMOTE khác lần trước -> bỏ qua dữ liệu pet đã lưu');
    } else {
      (sv.extra || []).forEach(id => {
        const t = tplOf(id);
        if (t) heroes.push(G.spawn(t, heroes.length + 1, 1, t.card_id));
        else heroes.push({ uid: heroes.length + 1, hero_id: id, lev: 1, real_lev: 1, card_id: 0, attr: [] });
      });
      (sv.heroes || []).forEach(([lev, card, lock], i) => {
        const h = heroes[i]; if (!h || !h.ref) return;
        h.lev = h.real_lev = lev; h.card_id = card; if (lock) h.lock = lock; G.recalc(h);
      });
      (sv.del || []).forEach(u => del.add(u));
      Object.assign(chestScore, sv.chest || {});
      Object.assign(chestReward, sv.chestReward || {});
      Object.assign(chestWish, sv.chestWish || {});
    }
    (sv.role || []).forEach(([k, v]) => { const a = BAG.ensureAttr(k); if (a) a.value = v; if (k === 4) role.lev = v; });
    if (sv.roleName) role.name = sv.roleName;
    if ((isMP || !process.env.TTG_STAGE) && sv.stage > 0) stage = sv.stage;
    if (LIST.includes(sv.curDun)) curDun = sv.curDun;
    const ln = (sv.lineup || []).filter(l => heroOf(l.uid));
    if (ln.length) lineup = ln;
    if (sv.campMeta && typeof sv.campMeta === 'object') Object.assign(campMeta, sv.campMeta);
    if (sv.lineupsByType && typeof sv.lineupsByType === 'object') {
      Object.keys(sv.lineupsByType).forEach(k => {
        const cleaned = cleanGroupList(sv.lineupsByType[k]);
        if (cleaned.some(g => g.hero_list.length > 0)) lineupsByType[+k] = cleaned;
      });
    }
    Object.assign(bag, sv.bag || {});
    if (sv.berry) BR.load(sv.berry);
    if (sv.orb) OB.load(sv.orb);
    if (!isMP) console.log('Đã nạp save.json: ải', stage, '| xu', role.attr_list[0].value, '| pet đã mất', del.size);
  } else if (isAdmin) {
    // Tài khoản Admin full tài nguyên như bản test (tất cả tiền tệ, đá đột phá, vé gacha, nguyên liệu nâng sao/ngọc/quả/thần khí/cửa hàng)
    Object.assign(bag, {
      27: 999999999, 20601: 9999999, 29: 9999999, 16: 999999, 19: 999999, 43: 99999, 51: 999999,
      90: 999999, 92: 9999, 93: 99999, 94: 999999,
      10006: 9999, 10007: 9999, 10012: 999999, 10019: 9999, 10020: 9999, 10021: 9999, 10022: 9999,
      10055: 9999, 10056: 999999, 10057: 999, 10068: 999, 10103: 99999,
      10143: 99999, 10144: 99999, 10145: 99999, 10146: 99999, 10147: 99999,
      10153: 999, 13001: 999, 13002: 999,
    });
  } else if (isFreshMP) {
    // Tài khoản mới Lv.1 VIP 0 bắt đầu từ đầu như bản gốc: chỉ sở hữu 1 Pichu (123, 4★ Lv.1); 95 loài còn lại cất trong del làm khuôn Gacha/Mảnh
    const starterPichu = heroes.find(h => h.hero_id === 123);
    if (starterPichu) {
      starterPichu.card_id = 1230104;
      starterPichu.lev = starterPichu.real_lev = 1;
      G.recalc(starterPichu);
      heroes.forEach(h => { if (h.uid !== starterPichu.uid) del.add(h.uid); });
    }
    // Tài nguyên tân thủ vừa đủ theo đúng tiến trình hướng dẫn (nâng cấp Pichu, mặc trang bị trắng 1★, thử Gacha)
    bag[27] = 5000;      // Kẹo EXP Pet
    bag[20601] = 100;    // Đá Đột Phá
    bag[10007] = 5;      // Vé Gacha Thường
    bag[10006] = 2;      // Vé Gacha Cao Cấp
    bag[71011] = 1;      // 1 Trang bị khởi đầu 1★ để hoàn thành bước Mặc nhanh trang bị
  }

  if (!(sv && sv.v === 1 && sv.orb)) { if (!isFreshMP) OB.start(); }
  if (!(sv && sv.v === 1 && sv.berry)) { if (!isFreshMP) BR.start(); }
  const SR = SRM.make({
    bag, role, heroOf, del, heroes, BASE_N, POOL, G, giveItems,
    lineup: () => lineup, setLineup: l => { lineup = l; }, camp,
    onOriginSpawn: h => OR && OR.activateOrigin(h),
    isCoopBound: u => OR && OR.isCoopBound(u),
    onHeroMutated: send => { if (OR) OR.syncAll(send); if (SP) SP.recalcAll(send); },
  });
  if (sv && sv.star) SR.load(sv.star); else if (!isFreshMP) SR.start();
  SR.applyAll();
  POT = POTM.make({ bag, role, heroOf, G, heroes: () => heroes, lineup: () => lineup, starOf: h => SR.starOf(h) });
  heroes.forEach(POT.ready);
  { const _hp2 = heroes.push.bind(heroes); heroes.push = (...a) => { a.forEach(POT.ready); return _hp2(...a); }; }
  if (sv && sv.potential) POT.load(sv.potential); else if (!isFreshMP) POT.start();

  A4.add('berry', h => BR.battleData(h));
  A4.add('orb', h => OB.battleData(h));
  A4.add('potential', h => POT.battleData(h));
  A4.install(B, { lineup: () => lineup, heroOf });

  SH = SHM.make({ bag, BAG, heroOf, G, heroes: () => heroes });
  heroes.forEach(SH.ready);
  { const _hp3 = heroes.push.bind(heroes); heroes.push = (...a) => { a.forEach(SH.ready); return _hp3(...a); }; }
  if (sv && sv.soulHeart) SH.load(sv.soulHeart); else if (!isFreshMP) SH.start();
  A4.add('soul_heart', h => SH.battleData(h));

  let STN = null;
  const onHeroMutated = send => { if (OR) OR.syncAll(send); if (SP) SP.recalcAll(send); };
  const WP = WPM.make({ BAG, heroOf, G, heroes: () => heroes, onHeroMutated });
  if (sv && sv.weapon) WP.load(sv.weapon); else if (!isFreshMP) WP.start();
  A4.add('weapon', h => WP.battleData(h));

  const GE = GEM.make({ BAG, bag, heroOf, G, heroes: () => heroes, onHeroMutated });
  if (sv && sv.godEqm) GE.load(sv.godEqm); else if (!isFreshMP) GE.start();
  A4.add('god_eqm', h => GE.battleData(h));

  AG = AGM.make({ BAG, heroOf, G, heroes: () => heroes, clearGodEqmSlot: (uid, pos) => GE.clearSlot(uid, pos), onHeroMutated });
  heroes.forEach(AG.ready);
  { const _hp4 = heroes.push.bind(heroes); heroes.push = (...a) => { a.forEach(AG.ready); return _hp4(...a); }; }
  if (sv && sv.advGod) AG.load(sv.advGod); else if (!isFreshMP) AG.start();
  A4.add('adv_god', h => AG.battleData(h));

  OR = ORM.make({
    heroOf, G, heroes: () => heroes, BAG,
    spawnOrigin: hid => SR.spawnPet(hid),
    getAdvItems: () => AG && AG.items,
    setStone: (uid, act, stg) => STN && STN.setSynced(uid, act, stg),
    crystalFloor: () => (E24 ? E24.crystalFloor() : 0),
  });
  heroes.forEach(OR.ready);
  { const _hp5 = heroes.push.bind(heroes); heroes.push = (...a) => { a.forEach(OR.ready); return _hp5(...a); }; }
  OR.load(sv && sv.origin);
  A4.add('origin', h => OR.battleData(h));

  let SP = null;
  FS = FSM.make({ G, heroes: () => heroes, BAG, role, unlockTitle: (tid, send) => SP && SP.unlockTitle(tid, send) });
  if (sv && sv.fashion) FS.load(sv.fashion);
  A4.add('fashion_suit', () => {
    if (!campMeta.suitId) return [];
    const sc = FS.suitCampMsg(campMeta.suitId);
    return sc && sc.skill_group_id ? [{ type: 'fashion_suit_buff', suit_id: sc.suit_id, skill_group_id: sc.skill_group_id }] : [];
  });

  TT = TTM.make({ G, heroes: () => heroes, role, BAG });
  if (sv && sv.trainerTreasure) TT.load(sv.trainerTreasure);
  A4.add('trainer_treasure', () => {
    const tm = TT.getMsg(campMeta.treasureType || 1);
    return tm && tm.skill_lev > 0 ? [{ type: 'trainer_treasure_skill', tt_type: tm.type, skill_lev: tm.skill_lev, qua: tm.qua || 0 }] : [];
  });

  let PVE = null;
  const SHPA = SHOPM.make({ role, BAG, OB, OBM, bag });
  if (sv && sv.shopAuction) SHPA.load(sv.shopAuction);
  const EV = EVM.make({ BAG, role });
  if (sv && sv.events) EV.load(sv.events);
  STN = STM.make({ heroOf, G, heroes: () => heroes, onHeroMutated });
  heroes.forEach(STN.ready);
  if (sv && sv.stone) STN.load(sv.stone);
  OR.syncAll();
  BRA = BRAM.make({ bag, role, heroOf, G, heroes: () => heroes });
  if (sv && sv.bracelet) BRA.load(sv.bracelet); else if (!isFreshMP) BRA.start();
  if (sv && sv.bagMeta) BAG.load(sv.bagMeta); else if (!isFreshMP) BAG.start();
  E24 = E24M.make({
    G, BAG, role, heroes: () => heroes, live, heroOf, isFreshMP,
    lineupUids: () => lineup.map(l => l.uid), starOf: SR.starOf, stoneOf: h => (h.stone && h.stone.stone_stage) || 0,
    removeHeroes: (uids, send) => { uids.forEach(u => del.add(u)); send(4001, { del_hero_list: uids }); },
    syncCrystal: send => OR.syncAll(send), crystalLev: () => OR.crystalLev(), usedSlots: () => OR.usedSlots(), stage: () => LIST.indexOf(curDun), spawnPet: id => SR.spawnPet(id),
  });
  if (sv && sv.era24) E24.load(sv.era24);
  E24.gift();
  A4.add('era24', h => E24.battleData(h));
  OR.syncAll(); heroes.forEach(h => { if (h.ref) G.recalc(h); });
  BX = BXM.make({ BAG, role });
  if (sv && sv.vip) BX.load(sv.vip); else if (!isFreshMP) BX.start();
  const GCX = GCM.make({ BAG, role, heroes, POOL, okHero, G, chestScore, chestReward, chestWish, CHESTS, gc: GC });
  const AFK = AFKM.make({ BAG, B, isFreshMP, getStage: () => stage, getCurDun: () => curDun, setCurDun: d => { curDun = d; }, getLastBattle: () => lastBattle, getVipLev: () => BX.vipLevNow() });
  if (sv && sv.afk) AFK.load(sv.afk);
  const TK = TKM.make({ BAG });
  if (sv && sv.tasks) TK.load(sv.tasks);

  let GLD = null;
  const PVP = PVPM.make({ role, heroes, live, lineup: () => lineup, heroOf, myTeam, B, BAG, G, isAdmin, getCurDun: () => curDun, getGuildName: () => GLD ? GLD.myGuildName() : '', hub });
  if (sv && sv.pvp) PVP.load(sv.pvp);
  GLD = GLDM.make({ role, B, BAG, myTeam, PVP, hub });
  if (sv && sv.guild) GLD.load(sv.guild);
  const QK = QKM.make({ role, BAG, AFK, PVP, getCurDun: () => curDun });
  if (sv && sv.quick) QK.load(sv.quick);
  PVE = PVEM.make({ battleTag: h => E24.battleTag(h, campMeta.strategy), onTower: () => E24.bump('tower_num'), role, BAG, B, myTeam, lineup: () => lineup, getCampGroups, buildTeamFromHeroList, heroOf, heroes: () => heroes, PVP, getStage: () => stage, getCurDun: () => curDun, getGuildName: () => GLD ? GLD.myGuildName() : '' });
  if (sv && sv.pve) PVE.load(sv.pve);
  SP = SPM.make({ role, heroes, live, heroOf, lineup: () => lineup, BAG, G, B, PVP, PVE, TK, isFreshMP, isAdmin, getCurDun: () => curDun, getStage: () => stage, getChestScore: t => chestScore[t] || 0, hub });
  if (sv && sv.social) SP.load(sv.social);
  const ACT = ACTM.make({ role, BAG, B, PVP, BX, getStage: () => stage, getCurDun: () => curDun, live, myTeam });
  if (sv && sv.activities) ACT.load(sv.activities);
  const RB = RBM.make({ role, heroOf, lineup: () => lineup, myTeam, heroes, BASE_N, POOL, BAG, G, LV, B, PVP, getGuildName: () => GLD ? GLD.myGuildName() : '', hub, isCoopBound: u => OR && OR.isCoopBound(u), onHeroMutated });
  if (sv && sv.rebornModes) RB.load(sv.rebornModes);
  const SU = SUM.make({ chatHook: (c, m, s) => M25 && M25.chat(c, m, s), chatLog: c => (M25 ? M25.chatLog(c) : null), role, BAG, B, G, heroes, BASE_N, POOL, heroOf, PVP, isFreshNewbie: isFreshMP && !sv, getCurDun: () => curDun, myTeam, lineup: () => lineup, hub, getGuildId: () => GLD ? GLD.myGuildId() : 0 });
  if (sv && sv.socialUtil) SU.load(sv.socialUtil);
  const PM = PMM.make({ role, BAG, B, myTeam, lineup: () => lineup, heroOf, PVP });
  if (sv && sv.parkMeet) PM.load(sv.parkMeet);
  const CI = CIM.make({ role, BAG, B, myTeam, lineup: () => lineup, heroOf, PVP, getGuildName: () => GLD ? GLD.myGuildName() : '' });
  if (sv && sv.crossIslands) CI.load(sv.crossIslands);
  const CE = CEM.make({ role, BAG, B, G, heroes, BASE_N, POOL, myTeam, lineup: () => lineup, getCampGroups, buildTeamFromHeroList, registerBattleReward: (id, rec) => PVE && PVE.registerBattleReward && PVE.registerBattleReward(id, rec), heroOf, PVP, getGuildName: () => GLD ? GLD.myGuildName() : '' });
  if (sv && sv.crossEndgame) CE.load(sv.crossEndgame);
  SP.recalcAll();

  // Thông tin món đồ đang trang bị theo uid, up2024.js cần khi gửi pet cho client đời 2024
  const itemByUid = (kind, uid) => {
    const [m, list] = { berry: [BR, BR && BR.berries], orb: [OB, OB && OB.orbs], soul: [SH, SH && SH.souls], adv: [AG, AG && AG.items] }[kind] || [];
    return list && list[uid] ? m.info(list[uid]) : null;
  };
  // Đồng bộ hồ sơ & đội hình thực tế lên WorldHub (BXH, Đấu Trường, Xem Đội Hình, Bang Hội)
  // Thông tin đầy đủ của 1 pet để người chơi khác xem được (đã tra sẵn ngọc, trang bị theo uid của mình)
  const heroFull = h => UP24.hero({ ...E24.heroExtra(h),
      uid: h.uid, hero_id: h.hero_id, lev: h.lev, card_id: h.card_id, exp: 0,
      stone: h.stone || { stage: 0 }, attr: h.attr || [], berry_eqm: h.berry_eqm || 0,
      hero_god_item: h.hero_god_item || [], weapon_lev: h.weapon_lev || 0, lock: h.lock || 0,
      hero_orb_list: h.hero_orb_list || [], hero_orb_suit_list: h.hero_orb_suit_list || [],
      hero_adv_god_list: h.hero_adv_god_list || [], share_type: h.share_type || 0, real_lev: h.real_lev || h.lev, share_pos: h.share_pos || 0,
      heart_soul_list: h.heart_soul_list || [], talent_list: h.talent_list || [],
      origin_info: h.origin_info || { hero_uid: h.uid, level: 0, strengthen_lev: 0, break_lev: 0, skill_list: [], talent_list: [] },
    }, itemByUid);
  function publishProfile() {
    if (!hub) return;
    const teamH = lineup.map(l => {
      const h = heroOf(l.uid);
      return h ? { h, pos: l.pos } : null;
    }).filter(Boolean);
    const battleUnits = teamH.map(({ h, pos }) => {
      const a = {};
      (h.attr || []).forEach(x => { a[x.key] = x.value; });
      if (!a[1]) { a[1] = 30000; a[2] = 4000; a[3] = 1500; a[35] = 4000; a[36] = 1500; }
      return { card: h.card_id, pos, hero_id: h.hero_id, lev: h.lev || 1, attr: a, ol: OR.skillLevels(h), e24: E24.battleTag(h, campMeta.strategy), pvp: 1 };
    });
    const heroInfos = teamH.map(({ h }) => UP24.hero({ ...E24.heroExtra(h),
      uid: h.uid, hero_id: h.hero_id, lev: h.lev, card_id: h.card_id, exp: 0,
      stone: h.stone || { stage: 0 }, attr: h.attr || [], berry_eqm: h.berry_eqm || 0,
      hero_god_item: h.hero_god_item || [], weapon_lev: h.weapon_lev || 0, lock: h.lock || 0,
      hero_orb_list: h.hero_orb_list || [], hero_orb_suit_list: h.hero_orb_suit_list || [],
      hero_adv_god_list: h.hero_adv_god_list || [], share_type: h.share_type || 0, real_lev: h.real_lev || h.lev, share_pos: h.share_pos || 0,
      heart_soul_list: h.heart_soul_list || [], talent_list: h.talent_list || [],
      origin_info: h.origin_info || { hero_uid: h.uid, level: 0, strengthen_lev: 0, break_lev: 0, skill_list: [], talent_list: [] },
    }, itemByUid));
    const campGroup = [{ group: 1, hero_list: teamH.map(({ h, pos }) => ({ uid: h.uid, pos })), trainer_treasure: {}, suit_camp: {} }];
    const topH = live().slice().sort((a, b) => ((b.attr.find(x => x.key === 34) || {}).value || 0) - ((a.attr.find(x => x.key === 34) || {}).value || 0))[0];
    role.power = PVP.teamPower();
    hub.updateProfile({
      role_id: role.role_id,
      name: role.name,
      lev: role.lev,
      vip_lev: role.vip_lev,
      power: role.power,
      stage,
      curDun,
      guild_id: GLD ? GLD.myGuildId() : 0,
      guild_name: GLD ? GLD.myGuildName() : '',
      face_id: (role.role_icon && role.role_icon.face_id) || 1,
      frame_id: (role.role_icon && role.role_icon.frame_id) || 0,
      topPetName: topH ? ('Pet #' + topH.hero_id) : 'Pokémon',
      topPetPower: topH ? ((topH.attr.find(x => x.key === 34) || {}).value || 0) : 0,
      topPetLev: topH ? topH.lev : 1,
      teamSnapshot: { battleUnits, heroInfos, campGroup },
    });
  }
  publishProfile();

  const M = {
    5003: (r, send) => {
      const x = heroOf(r.hero_uid); if (!x) return send(5003, { result: 3, hero_uid: r.hero_uid });
      if ((x.hero_id >= 301 && x.hero_id <= 306) || x.share_type === 2) return send(5003, { result: 1, hero_uid: r.hero_uid });
      const g = LV.levelUpOne(x, BAG, G);
      send(5003, { result: g.code, hero_uid: r.hero_uid });
      if (g.ok) {
        const p = { hero_list: [x], attr_list: g.attrs && g.attrs.length ? g.attrs : coinPush().attr_list };
        if (g.items && g.items.length) p.item_list = g.items;
        if (g.dels && g.dels.length) p.del_item_list = g.dels;
        send(4001, p);
        OR.syncAll(send);
      }
    },
    5005: (r, send) => {
      const x = heroOf(r.hero_uid); if (!x) return send(5005, { result: 3, hero_uid: r.hero_uid });
      const g = G.evolve(x);
      if (!g.ok) return send(5005, { result: g.code, hero_uid: r.hero_uid });
      const mats = [...new Set(r.cost_hero_uid || [])].filter(u => u !== x.uid && heroOf(u) && !heroOf(u).lock);
      mats.forEach(u => del.add(u));
      send(5005, { result: 0, hero_uid: r.hero_uid });
      send(4001, { hero_list: [x], del_hero_list: mats });
      if (lineup.some(l => mats.includes(l.uid)) || Object.keys(lineupsByType).length) {
        pruneDeletedFromLineups(mats);
        for (let t = 1; t <= 12; t++) send(5015, camp(t));
        [20, 1201, 1202, 1203, 1204, 1205, 1206].forEach(t => send(5015, camp(t)));
      }
    },
    5007: (r, send) => { const x = heroes[r.hero_uid - 1]; if (x) x.lock = r.lock; send(5007, { result: 0, hero_uid: r.hero_uid, lock: r.lock }); },
    5072: (r, send) => {
      const ul = (r.hero_uid_list || []).filter(u => {
        const h = heroOf(u);
        return h && !(h.hero_id >= 301 && h.hero_id <= 306) && !OR.isCoopBound(u);
      });
      ul.forEach(u => del.add(u));
      pruneDeletedFromLineups(ul);
      send(5072, { result: 0, hero_uid_list: ul });
      if (ul.length) { send(4001, { del_hero_list: ul }); OR.syncAll(send); }
    },
    5074: (r, send) => send(5074, { result: 0, hero_uid_list: r.hero_uid_list || [], item_list: [] }),
    4330: (r, send) => { const it = (GC.vipGift || []).map(x => ({ id: x.id, num: x.num })); send(4330, { result: 0, score_new: 0, item_list: it }); giveItems(it, send); },
    4331: (r, send) => send(4331, chestList()),
    4332: (r, send) => {
      const n = r.num_type === 1 ? 1 : 10, c = cfgOf(r.chest_type), cost = (n === 1 ? c.single : c.ten) || 0;
      if (cost && role.attr_list[1].value < cost) return send(4332, { result: 1, chest_type: r.chest_type, num_type: r.num_type, item_list: [] });
      const got = []; for (let i = 0; i < n; i++) got.push(drawPet(r.chest_type));
      role.attr_list[1].value -= cost; chestScore[r.chest_type] = (chestScore[r.chest_type] || 0) + n * (c.score || 1);
      send(4332, { result: 0, chest_type: r.chest_type, num_type: r.num_type, item_list: got.map(h => ({ type: 2, id: h.card_id, num: 1 })) });
      send(4001, Object.assign({ hero_list: got }, coinPush())); send(4331, chestList());
    },
    4333: (r, send) => {
      if ((chestScore[r.chest_type] || 0) < r.reward_score || (chestReward[r.chest_type] || 0) >= r.reward_score) return send(4333, { result: 1, chest_type: r.chest_type, reward_score: r.reward_score, item_list: [], score_new_reward: 0 });
      chestReward[r.chest_type] = r.reward_score; const it = (GC.scoreReward || []).map(x => ({ id: x.id, num: x.num }));
      send(4333, { result: 0, chest_type: r.chest_type, reward_score: r.reward_score, item_list: it, score_new_reward: 0 }); giveItems(it, send);
    },
    4334: (r, send) => { chestWish[r.chest_type] = r.race; send(4334, { result: 0, chest_type: r.chest_type, race: r.race }); },
    4251: (r, send) => {
      const sh = SHOP[r.shop_type] || {};
      send(4251, { shop_info: { shop_type: r.shop_type, next_rf_time: now() + 3600, expire_time: 0, has_rf_times: 0, item_list: Object.keys(sh).map(i => ({ index: +i, rest_times: 99, max_times: 99 })), rf_tag_list: [] } });
    },
    4252: (r, send) => {
      const row = (SHOP[r.shop_type] || {})[r.index] || []; const n = Math.max(1, r.num || 1);
      const items = []; row.forEach(([id, c]) => { if (OBM.isOrb(id)) { for (let i = 0; i < c * n; i++) items.push(OB.info(OB.add(id))); } else { bag[id] = (bag[id] || 0) + c * n; items.push({ uid: id, id, num: bag[id] }); } });
      send(4252, { result: 0, shop_type: r.shop_type, shop_item: { index: r.index, rest_times: 99, max_times: 99 } });
      if (items.length) send(4001, { item_list: items });
    },
    4024: (r, send) => send(4024, { result: 0, item: [] }),
    4027: (r, send) => send(4027, { result: 0 }),
    15006: (r, send) => send(15006, { result: 0, report_type: r.report_type || 0, battle_id: r.battle_id, stat: B.getStat(r.battle_id) }),
    15010: (r, send) => {
      const w = lastBattle.win; const coin = w ? 1350 : 0, exp = w ? 450 : 0;
      send(15010, { result: 0, battle_id: r.battle_id, dun_type: 1, dun_id: lastBattle.dun, item_list: w ? [{ uid: 0, id: 1, num: coin }, { uid: 0, id: 5, num: exp }] : [], spe_list: [] });
      if (w) { role.attr_list[0].value += coin; role.attr_list[3].value += exp; applyTrainerLevelUp(); send(4001, { attr_list: role.attr_list.map(a => ({ key: a.key, value: a.value })) }); }
    },
    15011: (r, send) => send(15011, { result: 0, battle_id: r.battle_id, dun_type: 1 }),
    5017: (r, send) => send(5017, { lineup_type: r.lineup_type, hero_inherit: [] }),
    5011: (r, send) => {
      const lt = +r.lineup_type || 0;
      if (lt && lineupsByType[lt]) {
        lineupsByType[lt] = lineupsByType[lt].map(g => Object.assign({}, g, { hero_list: (g.hero_list || []).filter(l => l.uid !== r.hero_uid) }));
      } else {
        lineup = lineup.filter(l => l.uid !== r.hero_uid);
      }
      send(5011, { result: 0, hero_uid: r.hero_uid, lineup_type: lt });
      send(5015, camp(lt));
    },
    5015: (r, send) => send(5015, camp(+r.lineup_type || 0)),
    5016: (r, send) => {
      const lt = +r.lineup_type || 0;
      const rawGroups = Array.isArray(r.camp_group_list) ? r.camp_group_list : [];
      const cleaned = rawGroups.map((g, gi) => ({
        group: +g.group || (gi + 1),
        hero_list: (g.hero_list || []).filter(x => x && x.uid).map((x, idx) => ({ uid: +x.uid, pos: +x.pos || (idx + 1) })),
        trainer_treasure: g.trainer_treasure || {},
        suit_camp: g.suit_camp || {},
        strategy: g.strategy || {},   // thiếu dòng này thì Chiến Thuật người chơi chọn không được lưu
      }));
      if (MULTI_LINEUP_SPEC[lt] || lt === 20 || lt >= 100) {
        // Lưu đội hình riêng cho từng loại phó bản / đa đội (Khu Indigo 1201..1206, Rừng Sương Mù 20, v.v.)
        if (cleaned.some(g => g.hero_list.length > 0)) lineupsByType[lt] = cleaned;
        send(5016, { result: 0 });
        send(5015, camp(lt));
      } else {
        const g0 = cleaned[0] || {};
        const l = g0.hero_list || [];
        if (l.length) lineup = l.filter(x => heroOf(x.uid));
        if (g0.trainer_treasure && g0.trainer_treasure.type) campMeta.treasureType = +g0.trainer_treasure.type;
        if (g0.suit_camp && g0.suit_camp.suit_id !== undefined) campMeta.suitId = +g0.suit_camp.suit_id;
        if (g0.strategy && g0.strategy.type) campMeta.strategy = +g0.strategy.type;
        send(5016, { result: 0 });
        for (let t = 1; t <= 12; t++) send(5015, camp(t));
        if (lt > 12) send(5015, camp(lt));
      }
    },
    10003: (r, send) => send(10003, afkInfo()),
    10004: (r, send) => send(10004, { result: 0, dun_id: r.dun_id }),
    10002: (r, send) => {
      if (PVE && PVE.handleDunBattle(r.dun_id, r.battle_type, send)) return;
      let campEnemy, scene = 'bg_101';
      if (isMP && !isAdmin) {
        // Ải chính chuẩn bản gốc (dun_basic_json + dun_monster_json): không auto-scale theo lực chiến người chơi!
        const built = DH.buildOriginalCampaignFormation(r.dun_id || curDun, stage);
        campEnemy = built.units;
        scene = (built.cfg && built.cfg.scene) || 'bg_103';
      } else if (isAdmin) {
        // Acc Admin: đội 6 bot ải mạnh ngang toàn bộ Pokémon của Admin (HP x2.8, công/thủ/tốc ngang tầm) để test chiêu & Nộ dài hơi!
        const myLive = lineup.map(l => heroOf(l.uid)).filter(h => h && h.attr.length);
        campEnemy = ADMIN_KIT.buildAdminCampaignTeam(myLive.length ? myLive : live(), stage, B);
        scene = 'bg_103';
      } else {
        if (!enemy) enemy = B.makeEnemyTeam(lineup.map(l => heroOf(l.uid)).filter(h => h && h.attr.length), stage);
        campEnemy = enemy;
      }
      const sim = B.simulate(myTeam(), campEnemy);
      console.log('  [' + role.name + '] trận ải', stage, 'dun', r.dun_id, sim.win ? 'THẮNG' : 'THUA', 'sau', sim.rounds, 'lượt');
      const o = B.buildScript(sim, scene);
      lastBattle = { id: o.battle_result_1.battle_id, dun: r.dun_id, win: sim.win };
      o.dun_id = r.dun_id; o.battle_type = r.battle_type;
      send(10002, o);
      if (sim.win) {
        stage++;
        enemy = null;
        const wonIdx = LIST.indexOf(+r.dun_id);
        const curIdx = LIST.indexOf(+curDun);
        if (wonIdx >= 0 && wonIdx >= curIdx) curDun = +r.dun_id;
        // Đẩy ngay 10003 để client cập nhật ải cao nhất đã vượt -> bấm Tiếp tục sẽ sang ải kế tiếp (không lặp lại ải cũ!)
        send(10003, AFK ? AFK.afkInfo() : afkInfo());
      }
    },
    2001: (r, send) => send(2001, { result: 0, new_server: [info], login_history: [], server_size: 1, game_channel_id: r.game_channel_id }),
    2002: (r, send) => send(2002, { server_list: [info] }),
    2004: (r, send, host, isHttps) => {
      const p = String(host || 'localhost:30001').split(':');
      const ip = p[0], port = p[1] ? +p[1] : (isHttps ? 443 : 80);
      send(2004, { result: 0, acc_id: isMP ? role.name : 'offline', md5: 'x', ip, port, plat_id: 306, server_id: 1 });
    },
    3001: (r, send) => { send(3001, { result: 0 }); send(3003); },
    3004: (r, send) => {
      send(3004, { role });
      send(5001, { hero_list: live() });
      for (let t = 1; t <= 12; t++) send(5015, camp(t));
      [20, 1201, 1202, 1203, 1204, 1205, 1206].forEach(t => send(5015, camp(t)));
      send(10003, afkInfo());
      send(4331, chestList());
      send(4021, bagAll());
      SU.handlers[4051]({}, send);
      ACT.pushInit(send);
      FS.pushInit(send);
      TT.pushInit(send);
      send(4691, BRA.info());
      SP.pushBlessInit(send);
      send(3011);
    },
    5001: (r, send) => send(5001, { hero_list: live() }),
    3005: (r, send) => send(3005, { open_server_day: 30, now_time: now(), max_lev: 200 }),
    3999: (r, send) => send(3999, { unix_time: now() }),
    3017: (r, send) => send(3017, { result: 0, lang: r.lang || 'vi' }),
  };

  const bagAll = () => { const b = BR.bagList(); b.bag_list = b.bag_list.concat(OB.bagItems(), SH.bagItems(), AG.bagItems()); return b; };
  Object.assign(M, BR.handlers, OB.handlers, { 4021: (r, send) => send(4021, bagAll()) });
  Object.assign(M, SR.handlers, POT.handlers, BRA.handlers, SH.handlers, WP.handlers, GE.handlers, AG.handlers, OR.handlers, FS.handlers, TT.handlers, PVE.handlers, SHPA.handlers, ACT.handlers, EV.handlers, STN.handlers);
  Object.assign(M, E24.handlers);
  M24 = M24M.make({ M, BAG, live, heroOf, OB, SH, E24, PVE });
  if (sv && sv.misc24) M24.load(sv.misc24);
  Object.assign(M, M24.handlers);
  Object.assign(M, GCX.handlers, AFK.handlers, QK.handlers, TK.handlers, PVP.handlers, GLD.handlers, SP.handlers, RB.handlers, SU.handlers, PM.handlers, CI.handlers, CE.handlers, { 4341: BX.handlers[4341], 4342: BX.handlers[4342], 4027: BX.handlers[4027] });
  // Các chế độ đời 2024 (Thách Đấu Quán Quân, Bắt Pet, Thần Thú Bang...)
  M25 = M25M.make({ role, B, BAG, G, M, hub, live, heroOf, myTeam, lineup: () => lineup, getCampGroups, buildTeamFromHeroList, PVP, PVE, GLD, SP, AFK, E24, isFreshMP, heroFull,
    starOf: c => SR.starOf({ card_id: c }), battleTag: h => E24.battleTag(h, campMeta.strategy), crystalLev: () => OR.crystalLev(), fusionCount: () => Object.keys((E24.state || {}).fusion || {}).length, fashionCount: () => (FS.count ? FS.count() : 0),
    setCard: (h, card, send) => { h.card_id = card; G.recalc(h); if (h.ref) POT.applyAll(); send(4001, { hero_list: [h] }); },
    tokenLev: id => PVE.celestica.tokenLev(id), tokenUp: id => PVE.celestica.tokenUp(id),
    givePet: (card, send) => { const hid = Math.floor(card / 10000), tpl = heroes.slice(0, BASE_N).find(h => h.hero_id === hid && h.ref) || NP.tpl(heroes, G, hid); if (!tpl) return null; const h = G.spawn(tpl, heroes.length + 1, 1, B.TB.cards[card] ? card : tpl.card_id); heroes.push(h); if (send) send(4001, { hero_list: [h] }); return h; } });
  if (sv && sv.modes24) M25.load(sv.modes24);
  Object.assign(M, M25.handlers);
  const _3999 = M[3999];
  M[3999] = (r, send, host) => { _3999(r, send, host); M25.beat(send); TK.flushDay(send); }; // theo nhịp tim của client để báo khi một chế độ sang giai đoạn mới
  ACT.link(M25.acts);
  GLD.link({ fundOf: M25.on.misc.fundOf, fundAdd: M25.on.misc.fundAdd });

  const _15010 = M[15010];
  M[15010] = (r, send, host) => { if (PVP && PVP.handleSparReward && PVP.handleSparReward(r.battle_id, send)) return; if (PVE && PVE.handleBattleReward(r.battle_id, send)) return; return _15010(r, send, host); };
  Object.assign(M, EVO.make({ heroOf, G }).handlers);
  ['5016', '5011'].forEach(k => {
    const f = M[k]; if (!f) return;
    M[k] = (r, send, host) => { f(r, send, host); POT.applyAll(); const hs = heroes.filter(h => h.talent_list && h.talent_list.length); if (hs.length) send(4001, { hero_list: hs }); };
  });
  const _4024 = M[4024];
  // Vé treo máy (54: cả vàng lẫn kẹo; 11000–11006: X giờ vàng hoặc kẹo kinh nghiệm)
  function useMinutes(id, num, send) {
    const row = (require('./cfg').get('item_use_json') || {})[id], n = Math.max(1, +num || 1); if (!row || !row.minute) return false;
    if (!BAG.takeItems([[+id, n]], send).ok) { send(4024, { result: 1, item: [] }); return true; }
    const m = String(row.minute).match(/\d+/g).map(Number), per = AFK.afkPerMin(curDun), one = k => (per.find(x => x.id === k) || { num: 0 }).num;
    const got = (m.length > 1 ? [{ id: 1, num: one(1) * m[0] * n }, { id: 27, num: one(27) * m[1] * n }] : per.map(x => ({ id: x.id, num: x.num * m[0] * n }))).filter(x => x.num > 0);
    BAG.giveItems(got, send); send(4024, { result: 0, item: got.map(x => ({ type: 1, id: x.id, num: x.num })) }); return true;
  }
  M[4024] = (r, send, host) => { const id = (r.item || {}).id; if (useMinutes(id, (r.item || {}).num, send)) return; return OB.isBox(id) ? OB.handlers[4024](r, send) : (SR.handlers && SRM.boxOf(id)) ? _4024(r, send, host) : BX.canUse(id) ? BX.handlers[4024](r, send) : _4024(r, send, host); };
  const _3004 = M[3004];
  M[3004] = (r, send, host) => {
    _3004(r, send, host);
    send(4021, bagAll()); BX.handlers[4341]({}, send); send(10003, AFK.afkInfo());
    GLD.pushGuildId(send); PVP.pushArenaBase(send); SP.pushInit(send); RB.pushInit(send);
    const queue = [() => { E24.pushInit(send); M24.pushInit(send); }, () => M25.pushInit(send), () => SHPA.pushInit(send), () => PVE.pushInit(send), () => SU.pushInit(send), () => PM.pushInit(send), () => CI.pushInit(send), () => CE.pushInit(send),
      // client chỉ chờ nhận các gói này chứ không xin: nhiệm vụ ngày, quà Đấu Trường đã nhận, khung ảnh, ô túi pet, lối vào các giải, thí luyện Bang
      () => [4361, 4005, 4032, 12010, 12012, 14050, 14101, 14061, 4210, 8051, 8052].forEach(op => { if (M[op]) try { M[op]({}, send); } catch (e) { console.log('gửi lúc vào', op, 'lỗi:', e.message); } })];
    let qi = 0;
    const step = () => { if (qi < queue.length) { try { queue[qi++](); } catch (e) { console.log('pushInit lỗi:', e.message); } if (qi < queue.length) setTimeout(step, 35); } };
    setTimeout(step, 60);
  };
  const _10002 = M[10002];
  M[10002] = (r, send, host) => { if (!M25.battle(r.dun_id, r.battle_type, send)) _10002(r, send, host); };

  const state = () => ({
    v: 1, adminKitV: isAdmin ? adminKitV : undefined, roleName: role.name, demote: G.DEMOTE,
    heroes: heroes.map(h => [h.lev, h.card_id, h.lock || 0]),
    extra: heroes.slice(BASE_N).map(h => h.hero_id),
    chest: chestScore, chestReward, chestWish, del: [...del],
    role: role.attr_list.map(a => [a.key, a.value]),
    stage, curDun, lineup, lineupsByType, campMeta, bag, bagMeta: BAG.dump(), vip: BX.dump(),
    afk: AFK.dump(), quick: QK.dump(), tasks: TK.dump(), pvp: PVP.dump(),
    guild: GLD.dump(), social: SP.dump(), rebornModes: RB.dump(),
    socialUtil: SU.dump(), parkMeet: PM.dump(), crossIslands: CI.dump(),
    crossEndgame: CE.dump(), soulHeart: SH.dump(), weapon: WP.dump(),
    godEqm: GE.dump(), advGod: AG.dump(), origin: OR.dump(), fashion: FS.dump(),
    trainerTreasure: TT.dump(), pve: PVE.dump(), shopAuction: SHPA.dump(),
    events: EV.dump(), activities: ACT.dump(), stone: STN.dump(), berry: BR.dump(), orb: OB.dump(),
    star: SR.dump(), potential: POT.dump(), bracelet: BRA.dump(), era24: E24.dump(), misc24: M24.dump(), modes24: M25.dump(),
  });

  // Bọc mọi handler: kích hoạt đúng A4 session (tránh trộn hiệu ứng trận giữa 2 người chơi), lưu save & cập nhật WorldHub!
  const PROFILE_OPS = new Set(['3004', '4002', '4003', '4004', '4028', '4382', '4383', '4385', '4553', '4554', '4555', '4572', '4573', '4671', '4673', '4674', '4676', '4677', '4678', '4679', '4692', '4693', '4694', '5003', '5005', '5006', '5011', '5016', '5071', '5151', '5152', '5161', '5162', '5221', '5223', '8003', '8004', '8014', '8020', '9310', '10002', '12020']);
  const FLUSH_OPS = new Set([
    '4028', '4252', '4330', '4332', '4333', '4335', '4342', '4346', '4352', '4354',
    '4382', '4383', '4385', '4553', '4554', '4555', '4572', '4573',
    '4671', '4673', '4674', '4675', '4676', '4677', '4678', '4679',
    '4692', '4693', '4694', '4742',
    '5005', '5006', '5016', '5082', '5085', '5086',
    '5131', '5132', '5133', '5134', '5135', '5136', '5137',
    '5151', '5152', '5161', '5162', '5172', '5179', '4712', '4713', '4742', '4752', '4753', '4754', '4755', '4756', '4757', '4767', '4768', '4769', '4837', '4838', '4839', '4840', '5163', '5164', '5165', '5241', '5242', '5271', '5272',
    '5221', '5222', '5223', '5225', '5226', '5227', '5228', '5229',
    '9102', '9112', '9113', '9114', '9122', '9142', '9152', '9161', '9162', '9171', '9181', '9184', '9191', '9192',
    '9242', '9243', '9246', '9251', '9261', '9271', '9272', '9281', '9310', '9341', '9352', '9392', '9393', '9394', '9395', '9396',
    '9412', '9422', '9432', '9472', '9502', '9532', '9593', '9595', '9612', '9653', '9654', '9657', '9662', '9742', '9745', '9752', '9757', '9763', '9764',
    '9837', '9838', '9839', '9842', '9848', '9851', '9856', '9867', '9884', '9885', '9892', '9893', '9902', '9903', '9907',
    '10002', '10077', '10078', '10079', '14287',
  ]);
  const EV24 = { 11001: 'world_boss', 12003: 'arena', 14287: 'cross_level_ladder_battle', 10071: 'maze_join', 10175: 'sky_pillar_total_star' };
  Object.keys(M).forEach(k => {
    const f = M[k];
    M[k] = function () {
      A4M.setActive(A4);
      if (EV24[k] && E24) E24.bump(EV24[k]); // đếm cho thuộc tính bị động của Đồng Hành
      if (TK.spyOps[k]) arguments[1] = TK.spy(k, arguments[0], arguments[1]);
      if (M25M.WATCH[k]) arguments[1] = M25.spy(k, arguments[0], arguments[1]);
      const x = f.apply(this, arguments);
      if (FLUSH_OPS.has(k) && !SAVE.lazy) SAVE.flush(state);
      else SAVE.touch(state);
      if (hub && PROFILE_OPS.has(k)) publishProfile();
      return x;
    };
  });
  SAVE.remember(state());
  if (adminKitUpgraded) SAVE.touch(state);

  M._flush = () => { SAVE.flush(state); if (hub) publishProfile(); };
  M._role = role;
  M._api = {
    itemByUid, heroExtra: h => E24.heroExtra(h),
    summary: () => ({ roleId: role.role_id, name: role.name, lev: role.lev, power: PVP.teamPower(), stage, curDun, vipLev: BX.vipLevNow(), heroCount: live().length, gold: BAG.count(1), diamond: BAG.count(2), exp: BAG.count(27), breakStone: BAG.count(20601), guild: GLD.myGuildName() || '(Chưa vào)' }),
    giveItems: (l, push) => { const res = BAG.giveItems(l, push); SAVE.touch(state); return res; },
    redeemGiftcode: c => TK.redeemGiftcode(c),
    skipGuide: push => {
      SU.skipGuide(push);
      if (!lineup.length) {
        ensureLineup();
        if (push && lineup.length) {
          for (let t = 1; t <= 12; t++) push(5015, Object.assign(camp(), { lineup_type: t }));
        }
      }
      SAVE.touch(state);
      if (hub) publishProfile();
      return { ok: true };
    },
    quickLevelUp: (uid, push) => {
      const x = heroOf(+uid); if (!x) return { ok: false, code: 3, msg: 'Không tìm thấy pet' };
      if ((x.hero_id >= 301 && x.hero_id <= 306) || x.share_type === 2) return { ok: false, code: 1, msg: 'Pet Cộng Hưởng / Origin không tăng cấp trực tiếp' };
      const g = LV.quickLevelUp(x, BAG, G);
      if (g.ok) {
        SAVE.touch(state);
        if (push) {
          const p = { hero_list: [x] };
          if (g.attrs && g.attrs.length) p.attr_list = g.attrs;
          if (g.items && g.items.length) p.item_list = g.items;
          if (g.dels && g.dels.length) p.del_item_list = g.dels;
          push(4001, p);
          push(5003, { result: 0, hero_uid: x.uid });
        }
        OR.syncAll(push);
        if (hub) publishProfile();
      }
      return Object.assign(g, { hero_uid: x.uid, power: (x.attr.find(a => a.key === 34) || {}).value || 0 });
    },
    giveStarPack: push => {
      const tplOf = hid => heroes.slice(0, BASE_N).find(h => h.hero_id === hid && h.ref) || NP.tpl(heroes, G, hid);
      const added = [];
      const spec = [[120, 1200105, 5], [119, 1190105, 5], [117, 1170105, 5], [120, 1200206, 5], [119, 1190206, 5], [117, 1170206, 5], [120, 1200209, 3]];
      spec.forEach(([hid, card, n]) => { const t = tplOf(hid); if (!t) return; for (let i = 0; i < n; i++) { const h = G.spawn(t, heroes.length + 1, 1, card); heroes.push(h); added.push(h); } });
      const items = [[20601, 500000], [27, 50000000], [10143, 5000], [10144, 5000], [10145, 5000], [10146, 5000], [10147, 5000]];
      const gi = BAG.giveItems(items);
      if (push) push(4001, { hero_list: added, attr_list: gi.attrs, item_list: gi.items });
      SAVE.touch(state);
      return { ok: true, addedPets: added.length, items: items.length };
    },
  };
  return M;
}

// Phiên mặc định Offline/Test (giữ 100% tương thích ngược với toàn bộ 31 bộ test_*.js!)
const DEFAULT_M = createSession({ isMultiplayer: false });
['SIGINT', 'SIGTERM'].forEach(sg => process.on(sg, () => {
  DEFAULT_M._flush();
  if (SAVE_DEF.isCloudEnabled()) {
    // Lưu xong dữ liệu người chơi (sessions.js vừa gom ngay sau đây) rồi mới tới save.json và tắt. Render cho tối đa 30 giây
    const sent = Promise.resolve().then(() => require('./world_store').finish()).then(() => SAVE_DEF.flushCloud());
    Promise.race([sent, new Promise(r => setTimeout(r, 25000))]).finally(() => process.exit(0));
  } else process.exit(0);
}));
process.on('exit', () => DEFAULT_M._flush());

DEFAULT_M.createSession = createSession;
module.exports = DEFAULT_M;
