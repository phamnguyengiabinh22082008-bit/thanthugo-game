// Thần Thú GO – Bộ đọc cấu hình phó bản & tạo đội hình quái chuẩn từ dun_basic_json / dun_monster_json.
// Dùng chung cho mọi loại phó bản (10002, 10990, Tháp, Phó bản ngày, Đạo quán, Tứ Thiên Vương, Quán Quân,
// Cột Trụ Trời, Con Đường Quán Quân, Rừng Sương Mù, Địa Lao, Hang Cuối, Thí Luyện Thần Thánh, Boss Thế Giới).
const C = require('./cfg');
const TB = require('./battle_tables.json');

// Bản đồ hero_id -> danh sách card_id hợp lệ (có hình) sắp xếp từ sao thấp -> cao
let HERO_CARDS = null;
function heroCardsMap() {
  if (HERO_CARDS) return HERO_CARDS;
  HERO_CARDS = {};
  const okSet = new Set(TB.okcards || []);
  for (const [cardStr, info] of Object.entries(TB.cards || {})) {
    const card = +cardStr;
    const hid = info[0];
    if (!hid) continue;
    (HERO_CARDS[hid] = HERO_CARDS[hid] || []).push({ card, ok: okSet.has(card) });
  }
  for (const hid of Object.keys(HERO_CARDS)) {
    const arr = HERO_CARDS[hid];
    const okOnly = arr.filter(x => x.ok);
    const list = (okOnly.length ? okOnly : arr).map(x => x.card).sort((a, b) => a - b);
    HERO_CARDS[hid] = list;
  }
  return HERO_CARDS;
}

// Chọn card_id phù hợp với hero_id & cấp độ/độ khó (dùng đúng loài Pokémon từ dun_monster_json)
function pickCardForHero(heroId, lev = 50, isBoss = false) {
  const map = heroCardsMap();
  const list = map[heroId];
  if (list && list.length) {
    if (isBoss) return list[list.length - 1];
    if (lev >= 160) return list[list.length - 1];
    if (lev >= 80) return list[Math.min(list.length - 1, Math.floor(list.length * 0.65))];
    if (lev >= 35) return list[Math.min(list.length - 1, Math.floor(list.length * 0.35))];
    return list[0];
  }
  // Fallback nếu hero_id không có trong bảng thẻ hợp lệ
  const ok = TB.okcards || [1010105];
  return ok[Math.abs(+heroId || 0) % ok.length];
}

// Đọc 1 dòng dun_basic_json dưới dạng object có tên trường chuẩn theo adapter_dun_basic_json
function getDunCfg(dunId) {
  const row = C.get('dun_basic_json')[dunId];
  if (!Array.isArray(row)) return null;
  return {
    dun_type: row[0] || 0,
    dun_id: row[1] || +dunId,
    scene: row[2] || 'bg_101',
    xy: row[3] || null,
    role_exp: row[4] || 0,
    battle_turn: row[5] || 15,
    first_reward: row[6] || null,
    dun_level: row[7] || 1,
    is_boss: row[8] || 0,
    pre_dun: row[9] || 0,
    field_skill: row[10] || null,
    win_type: row[11] || null,
    settlement_type: row[12] || 1,
    role_lev: row[13] || 1,
    Times: row[14] || 0,
    index_num: row[15] || 1,
    pre_dun_desc: row[16] || '',
    dun_name: row[17] || ('Ải ' + dunId),
    CD: row[18] || 0,
    first_display: Array.isArray(row[19]) ? row[19] : null,
    sub_type: row[20] || 0,
    icon: row[21] || 0,
    sweep_reward: Array.isArray(row[22]) ? row[22] : null,
    monster_bag_id: Array.isArray(row[23]) ? row[23] : [],
    chapter_id: row[24] || 0,
    base_display: Array.isArray(row[25]) ? row[25] : null,
  };
}

function getDunType(dunId) {
  const row = C.get('dun_basic_json')[dunId];
  return Array.isArray(row) ? (row[0] || 0) : 0;
}

function getDunListByType(dunType) {
  const list = C.get('dun_type_dunid_json')[dunType];
  return Array.isArray(list) ? list : [];
}

// Đọc 1 gói quái từ dun_monster_json theo adapter_dun_monster_json
// [0] mproductid, [1] begin_anger, [2] pos_2, [3] pos_3, [4] pos_1, [5] pos_6, [6] pos_4, [7] pos_5, [8] is_boss, [9] scale, [10] total_power, [11] pos_extra
function getMonsterBag(mproductId) {
  const row = C.get('dun_monster_json')[mproductId];
  if (!Array.isArray(row)) return null;
  const posMap = { 1: row[4], 2: row[2], 3: row[3], 4: row[6], 5: row[7], 6: row[5] };
  const slots = [];
  for (let pos = 1; pos <= 6; pos++) {
    const entry = posMap[pos];
    if (Array.isArray(entry) && entry.length) {
      const first = entry[0];
      if (Array.isArray(first)) {
        slots.push({ pos, hero_id: +first[0] || 101, attr_id: +first[1] || 0, lev: Math.max(1, +first[2] || 10) });
      } else if (typeof first === 'number') {
        slots.push({ pos, hero_id: first >= 100 ? first : (100 + first), attr_id: 0, lev: 20 });
      }
    }
  }
  const bossSet = new Set(Array.isArray(row[8]) ? row[8] : []);
  const scaleMap = {};
  if (Array.isArray(row[9])) row[9].forEach(([p, sc]) => { scaleMap[p] = sc; });
  const angerMap = {};
  if (Array.isArray(row[1])) row[1].forEach(([p, ag]) => { angerMap[p] = ag; });
  return {
    mproductid: row[0] || +mproductId,
    slots,
    bossSet,
    scaleMap,
    angerMap,
    total_power: +row[10] || 0,
  };
}

const attrVal = (h, k) => {
  if (!h || !h.attr) return 0;
  if (Array.isArray(h.attr)) { const x = h.attr.find(a => a.key === k); return x ? x.value : 0; }
  return h.attr[k] || 0;
};
function avgAttr(heroes, k, fallback) {
  const vs = (heroes || []).map(h => attrVal(h, k)).filter(v => v > 0);
  return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : fallback;
}

// Tạo đội hình địch chuẩn config (dùng đúng Pokémon + vị trí + boss + scale từ dun_monster_json)
// scaleFactor: tỉ lệ sức mạnh so với đội hình người chơi (0.35 = dễ, 0.65 = vừa, 0.85 = thử thách, 1.0 = khó)
function buildFormationFromBag(mproductId, playerHeroes, opts = {}) {
  const bag = getMonsterBag(mproductId);
  const base = (playerHeroes && playerHeroes.length) ? playerHeroes : [{
    attr: [{ key: 1, value: 300000 }, { key: 2, value: 40000 }, { key: 3, value: 18000 }, { key: 35, value: 40000 }, { key: 36, value: 18000 }, { key: 24, value: 120 }],
  }];
  const f = Math.max(0.15, Math.min(2.5, opts.scaleFactor || 0.65));
  const hpMul = opts.hpMul || 1;
  const atkMul = opts.atkMul || 1;
  const defMul = opts.defMul || 1;
  const baseHp = avgAttr(base, 1, 300000);
  const baseAtk = avgAttr(base, 2, 40000);
  const baseDef = avgAttr(base, 3, 18000);
  const baseSAtk = avgAttr(base, 35, 40000);
  const baseSDef = avgAttr(base, 36, 18000);
  const baseSpd = avgAttr(base, 24, 120);
  const secKeys = [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41];

  const slots = (bag && bag.slots.length) ? bag.slots : [
    { pos: 1, hero_id: 101, lev: opts.lev || 60 },
    { pos: 2, hero_id: 102, lev: opts.lev || 60 },
    { pos: 3, hero_id: 103, lev: opts.lev || 60 },
    { pos: 4, hero_id: 104, lev: opts.lev || 60 },
    { pos: 5, hero_id: 105, lev: opts.lev || 60 },
    { pos: 6, hero_id: 106, lev: opts.lev || 60 },
  ];

  // Cân bằng số quái: nếu boss chỉ có 1-2 con thì tăng HP nhẹ để trận kịch tính hơn
  const countComp = slots.length <= 2 ? 1.55 : (slots.length <= 4 ? 1.2 : 1);

  return slots.map((s, idx) => {
    const isBoss = bag ? bag.bossSet.has(s.pos) : false;
    const bossMul = isBoss ? 1.25 : 1;
    const card = s.card_id || pickCardForHero(s.hero_id, s.lev, isBoss);
    const hid = TB.cards[card] ? TB.cards[card][0] : s.hero_id;
    const det = 0.94 + ((idx * 17 + s.pos * 13) % 13) * 0.01;
    const at = {
      1: Math.max(1000, Math.round(baseHp * f * hpMul * bossMul * countComp * det)),
      2: Math.max(100, Math.round(baseAtk * f * atkMul * bossMul * det)),
      3: Math.max(50, Math.round(baseDef * f * defMul * det)),
      35: Math.max(100, Math.round(baseSAtk * f * atkMul * bossMul * det)),
      36: Math.max(50, Math.round(baseSDef * f * defMul * det)),
      24: Math.max(40, Math.round(baseSpd * (0.88 + (idx % 5) * 0.04))),
    };
    secKeys.forEach(k => {
      const v = Math.round(avgAttr(base, k, 0) * Math.min(0.6, f * 0.55));
      if (v > 0) at[k] = v;
    });
    const power = Math.max(10000, Math.round(at[1] * 0.12 + (at[2] + at[35]) * 1.4 + (at[3] + at[36]) * 0.9));
    at[34] = power;
    return {
      uid: 800000 + s.pos,
      card,
      pos: s.pos,
      hero_id: hid,
      lev: Math.max(1, Math.min(500, s.lev || opts.lev || 100)),
      boss: isBoss,
      scale: (bag && bag.scaleMap[s.pos]) || (isBoss ? 130 : 100),
      power,
      attr: at,
    };
  });
}

// Xây đội hình quái từ dun_id (tra cứu dun_basic_json -> monster_bag_id[0])
function buildDunFormation(dunId, playerHeroes, opts = {}) {
  const cfg = getDunCfg(dunId);
  const bagId = cfg && cfg.monster_bag_id && cfg.monster_bag_id[0];
  return {
    cfg,
    units: buildFormationFromBag(bagId, playerHeroes, Object.assign({ lev: cfg ? cfg.dun_level : 80 }, opts)),
  };
}

// Xây đội hình từ danh sách card_id cụ thể (dùng cho Tháp Hệ, Rừng Sương Mù, Hang Cuối...)
function buildCustomFormation(cardSpecs, playerHeroes, opts = {}) {
  const base = (playerHeroes && playerHeroes.length) ? playerHeroes : [{
    attr: [{ key: 1, value: 300000 }, { key: 2, value: 40000 }, { key: 3, value: 18000 }, { key: 35, value: 40000 }, { key: 36, value: 18000 }, { key: 24, value: 120 }],
  }];
  const f = Math.max(0.15, Math.min(2.5, opts.scaleFactor || 0.6));
  const hpMul = opts.hpMul || 1, atkMul = opts.atkMul || 1;
  const baseHp = avgAttr(base, 1, 300000);
  const baseAtk = avgAttr(base, 2, 40000);
  const baseDef = avgAttr(base, 3, 18000);
  const baseSAtk = avgAttr(base, 35, 40000);
  const baseSDef = avgAttr(base, 36, 18000);
  const baseSpd = avgAttr(base, 24, 120);
  const secKeys = [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41];

  return (cardSpecs || []).map((sp, idx) => {
    const pos = sp.pos || (idx + 1);
    const card = TB.cards[sp.card_id] ? sp.card_id : pickCardForHero(sp.hero_id || Math.floor((sp.card_id || 1010105) / 10000), sp.lev || 100, !!sp.boss);
    const hid = TB.cards[card] ? TB.cards[card][0] : 101;
    const bossMul = sp.boss ? 1.25 : 1;
    const at = {
      1: Math.max(1000, Math.round(baseHp * f * hpMul * bossMul)),
      2: Math.max(100, Math.round(baseAtk * f * atkMul * bossMul)),
      3: Math.max(50, Math.round(baseDef * f)),
      35: Math.max(100, Math.round(baseSAtk * f * atkMul * bossMul)),
      36: Math.max(50, Math.round(baseSDef * f)),
      24: Math.max(40, Math.round(baseSpd * (0.88 + (idx % 5) * 0.04))),
    };
    secKeys.forEach(k => {
      const v = Math.round(avgAttr(base, k, 0) * Math.min(0.55, f * 0.5));
      if (v > 0) at[k] = v;
    });
    const power = Math.max(10000, Math.round(at[1] * 0.12 + (at[2] + at[35]) * 1.4 + (at[3] + at[36]) * 0.9));
    at[34] = power;
    return {
      uid: sp.uid || (810000 + pos),
      card,
      pos,
      hero_id: hid,
      lev: Math.max(1, Math.min(500, sp.lev || opts.lev || 100)),
      boss: !!sp.boss,
      power,
      attr: at,
    };
  });
}

// Chuyển đổi unit sang struct hero_info chuẩn packets.json (cho 10990, 10082, 10236, 10111, 10151...)
function unitToHeroInfo(u, extraAttr = {}) {
  const attrs = [];
  const merged = Object.assign({}, u.attr || {}, extraAttr || {});
  for (const [k, v] of Object.entries(merged)) {
    attrs.push({ key: +k, value: Math.round(+v || 0) });
  }
  const hasPower = attrs.some(a => a.key === 34);
  if (!hasPower) attrs.push({ key: 34, value: u.power || 50000 });
  return {
    uid: u.uid || (800000 + (u.pos || 1)),
    hero_id: u.hero_id || Math.floor((u.card || 1010105) / 10000),
    lev: u.lev || 100,
    card_id: u.card || 1010105,
    exp: 0,
    stone: { stage: u.stoneStage || 0 },
    attr: attrs,
    berry_eqm: 0,
    hero_god_item: [],
    weapon_lev: 1,
    lock: 0,
    hero_orb_list: [],
    hero_orb_suit_list: [],
    hero_adv_god_list: [],
    share_type: 0,
    real_lev: u.lev || 100,
    share_pos: 0,
    heart_soul_list: [],
    talent_list: [],
    origin_info: { hero_uid: u.uid || 800001, level: 0, strengthen_lev: 0, break_lev: 0, skill_list: [], talent_list: [] },
  };
}

function unitsToCamp(units) {
  return [{
    group: 1,
    hero_list: (units || []).map(u => ({ uid: u.uid || (800000 + u.pos), pos: u.pos || 1 })),
    trainer_treasure: {},
    suit_camp: {},
  }];
}

// Đánh giá 3 sao cho Cột Trụ Trời từ kết quả mô phỏng trận (1=Thắng, 2=Chết<=N, 3=HP còn>=N%, 4=Hiệp<=N)
function evalSkyPillarStars(sim, starConds) {
  if (!sim || !sim.win) return { star: 0, star_list: [], bitmask: 0 };
  const myUnits = (sim.units || []).filter(u => u.camp === 1);
  const deadCount = myUnits.filter(u => u.hp <= 0).length;
  const minHpPct = myUnits.length
    ? Math.min(...myUnits.map(u => Math.floor((Math.max(0, u.hp) / Math.max(1, u.hpMax)) * 100)))
    : 100;
  const rounds = sim.rounds || 1;
  const conds = Array.isArray(starConds) ? starConds : [[1, 0], [2, 2], [4, 10]];
  const star_list = [];
  let bitmask = 0;
  conds.forEach((c, idx) => {
    const type = c[0], val = c[1] || 0;
    let pass = false;
    if (type === 1) pass = !!sim.win;
    else if (type === 2) pass = deadCount <= val;
    else if (type === 3) pass = deadCount === 0 && minHpPct >= val;
    else if (type === 4) pass = rounds <= val;
    else pass = !!sim.win;
    if (pass) {
      star_list.push(idx + 1);
      bitmask |= (1 << idx);
    }
  });
  return { star: star_list.length, star_list, bitmask };
}

// Gộp danh sách phần thưởng [[id, num], ...] loại bỏ trùng & giá trị <= 0
function normalizeRewards(list) {
  const m = {};
  (list || []).forEach(x => {
    if (!x) return;
    const id = Array.isArray(x) ? +x[0] : +x.id;
    const num = Array.isArray(x) ? +x[1] : +x.num;
    if (id > 0 && num > 0) m[id] = (m[id] || 0) + Math.round(num);
  });
  return Object.keys(m).map(k => ({ id: +k, num: m[k] }));
}

// Tạo đội hình địch cho Ải chính (dun_type=1) theo đúng lực chiến & cấp độ gốc trong dun_monster_json
// Không tự scale theo lực chiến người chơi -> trải nghiệm vượt ải chuẩn như bản gốc!
function buildOriginalCampaignFormation(dunId, stageFallback = 1) {
  const cfg = getDunCfg(dunId);
  const bagId = cfg && cfg.monster_bag_id && cfg.monster_bag_id[0];
  const bag = bagId ? getMonsterBag(bagId) : null;
  const slots = (bag && bag.slots.length) ? bag.slots : [
    { pos: 1, hero_id: 101, lev: Math.max(1, stageFallback) },
    { pos: 4, hero_id: 104, lev: Math.max(1, stageFallback) },
  ];
  const totalPw = (bag && bag.total_power > 0) ? bag.total_power : Math.round(5000 * Math.pow(1.16, Math.max(0, stageFallback - 1)));
  const count = slots.length;
  const perSlotPw = Math.max(1500, totalPw / count);

  return {
    cfg,
    units: slots.map((s, idx) => {
      const isBoss = bag ? bag.bossSet.has(s.pos) : false;
      const bossMul = isBoss ? 1.25 : 1.0;
      const lev = Math.max(1, Math.min(500, s.lev || (cfg && cfg.dun_level) || stageFallback));
      const card = s.card_id || pickCardForHero(s.hero_id, lev, isBoss);
      const hid = TB.cards[card] ? TB.cards[card][0] : s.hero_id;
      const det = 0.94 + ((idx * 17 + s.pos * 13) % 11) * 0.01;
      const pw = Math.round(perSlotPw * bossMul * det);
      const at = {
        1: Math.max(1200, Math.round(pw * 0.56)),
        2: Math.max(180, Math.round(pw * 0.105)),
        3: Math.max(80, Math.round(pw * 0.036)),
        35: Math.max(180, Math.round(pw * 0.105)),
        36: Math.max(80, Math.round(pw * 0.036)),
        24: Math.max(75, Math.min(180, Math.round(82 + lev * 0.45 + idx * 2))),
        34: pw,
      };
      return {
        uid: 800000 + s.pos,
        card,
        pos: s.pos,
        hero_id: hid,
        lev,
        boss: isBoss,
        scale: (bag && bag.scaleMap[s.pos]) || (isBoss ? 125 : 100),
        power: pw,
        attr: at,
      };
    }),
  };
}

module.exports = {
  pickCardForHero,
  getDunCfg,
  getDunType,
  getDunListByType,
  getMonsterBag,
  buildFormationFromBag,
  buildDunFormation,
  buildOriginalCampaignFormation,
  buildCustomFormation,
  unitToHeroInfo,
  unitsToCamp,
  evalSkyPillarStars,
  normalizeRewards,
  heroCardsMap,
};
