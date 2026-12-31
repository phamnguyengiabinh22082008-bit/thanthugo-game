// Thần Thú GO – Bộ Full Max Kit cho tài khoản Admin (admin_Binh22082008.):
// Tự động cung cấp FULL toàn bộ 96 loài Pokémon (gồm 13 Flash chuẩn màu + 6 Origin chuẩn bản gốc)
// với ĐẦY ĐỦ 3 HÌNH DẠNG TIẾN HÓA: 5 sao vàng (★5 Lv.100), 4 sao đỏ (9★ Lv.260), và E3 (15★ Lv.500 / max),
// đeo FULL 4 Trang Bị Thần Đỏ, Vũ Khí Riêng Lv.40, Ngọc Đỏ Lv.10, Trái Cây Bậc 4 Sao 5, 6 Hồn Tâm Đỏ 5★,
// 4 Thần Khí Cổ Lv.20, Đá Tiến Hóa Stage 18, Tiềm Lực MAX, Origin Lv.200/30 đủ 4 chiêu Lv.3, Vòng Tay/Thời Trang/Châu Báu Trainer MAX!
const fs = require('fs');
const path = require('path');
const C = require('./cfg');
const ST = require('./star_tables.json');

const ADMIN_KIT_VERSION = 7;

let _tplSave = null;
function loadTemplateSave() {
  if (_tplSave !== null) return _tplSave;
  try {
    const p = path.join(__dirname, 'save.json');
    _tplSave = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
  } catch { _tplSave = {}; }
  return _tplSave;
}

function clone(o) {
  return o ? JSON.parse(JSON.stringify(o)) : null;
}

const starOfCard = c => (ST.cards[c] && ST.cards[c][0]) || (c % 100);

// Tạo dữ liệu save mẫu FULL MAX cho toàn bộ 96 loài (đủ 3 dạng: E3/Max + 4★ Đỏ + 5★ Vàng)
function buildAdminFullSave(heroes, G, roleName) {
  const tpl = loadTemplateSave();
  const baseN = heroes.length;
  const heroTuples = [];
  const extraIds = [];

  // 1. Base 96 (uid 1..96): dạng cao nhất (E3 15★ Lv.500 / Origin Lv.500 / bậc max của loài)
  heroes.forEach(h => {
    const ch = G.chainOf(h);
    const maxCard = ch.length ? ch[ch.length - 1] : h.card_id;
    const tmp = Object.assign({}, h, { card_id: maxCard });
    const cap = Math.max(100, G.capOf(tmp) || 500);
    heroTuples.push([cap, maxCard, 0]);
  });

  // 2. Extra forms cho toàn bộ 90 loài thường/Chí Tôn/Thần Thoại/Flash (101..190): thêm đủ bản 5★ Vàng & bản 4★ Đỏ (9★)!
  heroes.forEach(h => {
    if (h.hero_id >= 301 && h.hero_id <= 306) return; // 6 Origin chỉ có 1 hình dạng gốc
    const ch = G.chainOf(h);
    if (ch.length < 2) return;
    const maxCard = ch[ch.length - 1];
    const picked = new Set([maxCard]);

    // Bản 5 sao vàng (star === 5; nếu loài thấp không có 5★ thì lấy bậc đầu thấp nhất khác max)
    const c5 = ch.find(c => starOfCard(c) === 5) || ch[0];
    if (c5 && !picked.has(c5)) {
      picked.add(c5);
      const tmp5 = Object.assign({}, h, { card_id: c5 });
      const cap5 = Math.max(40, G.capOf(tmp5) || 100);
      extraIds.push(h.hero_id);
      heroTuples.push([cap5, c5, 0]);
    }

    // Bản 4 sao đỏ (star === 9)
    const c9 = ch.find(c => starOfCard(c) === 9);
    if (c9 && !picked.has(c9)) {
      picked.add(c9);
      const tmp9 = Object.assign({}, h, { card_id: c9 });
      const cap9 = Math.max(100, G.capOf(tmp9) || 260);
      extraIds.push(h.hero_id);
      heroTuples.push([cap9, c9, 0]);
    }
  });

  const totalN = heroTuples.length;

  // Đội hình mặc định Admin: cả 6 Origin chuẩn bản gốc (306 Calyrex, 305 Zacian, 302 Lugia hàng trước; 301 Rayquaza, 303 Dark Mewtwo, 304 Necrozma hàng sau)
  const originOrder = [301, 303, 304, 306, 305, 302];
  const lineup = [];
  originOrder.forEach((hid, idx) => {
    const h = heroes.find(x => x.hero_id === hid);
    if (h) lineup.push({ uid: h.uid, pos: idx + 1 });
  });

  const originUids = new Set(heroes.filter(h => h.hero_id >= 301 && h.hero_id <= 306).map(h => h.uid));

  // 1. Trang bị Thần Đỏ 5★ (4 ô) cho toàn bộ Pokémon thường Admin (Origin kế thừa tự động từ 3 Pet Cộng Hưởng)
  const godWorn = {};
  for (let u = 1; u <= totalN; u++) { if (!originUids.has(u)) godWorn[u] = [71161, 71162, 71163, 71164]; }
  const godEqm = { v: 1, gift: 1, worn: godWorn };

  // 2. Trang Bị Riêng / Vũ Khí Lv.40 MAX cho toàn bộ Pokémon thường Admin (Origin kế thừa trung bình từ 3 Pet Cộng Hưởng)
  const weapon = { v: 1, gift: 1, list: Array.from({ length: totalN }, (_, i) => [i + 1, 40]).filter(([u]) => !originUids.has(u)) };

  // 3. Ngọc Đỏ Lv.10 MAX (8 ô cho 9★+/E3/Origin, 4 ô cho 5★)
  const orbPage1 = [75015, 75025, 75075, 75035];
  const orbPage2 = [75045, 75085, 75055, 75105];
  const orbList = [];
  let orbUid = 2000001;
  for (let u = 1; u <= totalN; u++) {
    const st = starOfCard(heroTuples[u - 1][1]);
    orbPage1.forEach((id, idx) => {
      orbList.push({ uid: orbUid++, id, lev: 10, hero_uid: u, pos: 1, eqm: idx + 1, rnd: [[111, 300], [117, 300]] });
    });
    if (st >= 9 || u <= baseN) {
      orbPage2.forEach((id, idx) => {
        orbList.push({ uid: orbUid++, id, lev: 10, hero_uid: u, pos: 2, eqm: idx + 1, rnd: [[112, 300], [121, 300]] });
      });
    }
  }
  const orb = { list: orbList, next: orbUid, prefer: [], boxGift: 1 };

  // 4. Trái Cây Bậc 4 Sao 5 MAX cho TOÀN BỘ Pokémon Admin
  const berryIds = [70004, 70001, 70002, 70003, 70005, 70006];
  const berryList = [];
  let berryUid = 1000001;
  for (let u = 1; u <= totalN; u++) {
    berryList.push({
      uid: berryUid++, id: berryIds[(u - 1) % berryIds.length],
      stage: 4, star: 5, raise: 1, raiseN: 40, hero_uid: u,
      rows: [
        { pos: 1, el: 1, v: 585000 },
        { pos: 2, el: 2, v: 86666 },
        { pos: 3, el: 3, v: 86666 },
        { pos: 4, el: 4, v: 4000 },
        { pos: 5, el: 1, v: 4000 },
      ],
      spent: 0,
    });
  }
  const berry = { list: berryList, next: berryUid, gift: 1 };

  // 5. Hồn Tâm / Soul Heart Đỏ 5★ MAX (6 ô mỗi pet) cho TOÀN BỘ Pokémon Admin
  const soulIds = [96051, 96052, 96053, 96054, 96055, 96056];
  const soulList = [];
  let soulUid = 3000001;
  for (let u = 1; u <= totalN; u++) {
    soulIds.forEach(id => {
      soulList.push({ uid: soulUid++, id, star: 5, exp: 0, hero_uid: u });
    });
  }
  const soulHeart = { v: 1, next: soulUid, gift: 1, list: soulList };

  // 6. Thần Khí Cổ Lv.20 MAX (4 ô mỗi pet thường; Origin tự kế thừa đúng nghề nghiệp Lv.20 từ 3 Pet Cộng Hưởng)
  const advIds = [72211, 72221, 72231, 72241];
  const advList = [];
  let advUid = 4000001;
  for (let u = 1; u <= totalN; u++) {
    if (originUids.has(u)) continue;
    advIds.forEach(id => {
      advList.push({ uid: advUid++, id, lev: 20, exp: 0, hero_uid: u });
    });
  }
  const advGod = { v: 1, next: advUid, gift: 1, list: advList };

  // 7. Đá Tiến Hóa Stage 18 MAX cho toàn bộ Pokémon thường Admin (Origin kế thừa trung bình từ 3 Pet Cộng Hưởng)
  const stones = {};
  for (let u = 1; u <= totalN; u++) { if (!originUids.has(u)) stones[u] = { is_active: 1, stone_stage: 18 }; }
  const stone = { v: 1, stones };

  // 8. Tiềm Lực, Origin (đủ 4 chiêu type 1/2/3/7 Lv.3 + 3 Pet Thần Thoại E3 Lv.500 cộng hưởng mỗi con!), Vòng Tay, Thời Trang, Châu Báu Trainer MAX
  const potential = clone(tpl.potential) || { v: 1, gift: true, list: [] };
  let skillUpTbl = {}, heroBasicTbl = {};
  try { skillUpTbl = C.get('hero_origin_skill_up_json') || {}; heroBasicTbl = C.get('hero_basic_json') || {}; } catch {}
  const mythicPool = heroes.filter(h => !(h.hero_id >= 301 && h.hero_id <= 306) && (heroBasicTbl[h.hero_id] || {}).potential === 17).map(h => h.uid);
  const originMap = {};
  let mythicCursor = 0;
  heroes.forEach(h => {
    if (h.hero_id >= 301 && h.hero_id <= 306) {
      const up = skillUpTbl[h.hero_id] || {};
      const skill_list = [1, 2, 3, 7].map(type => {
        const lv3 = (up[type] && (up[type][3] || up[type][2] || up[type][1])) || null;
        return {
          type,
          skill_lev: lv3 ? lv3.skill_lev : 3,
          skill_id: (lv3 && Array.isArray(lv3.skill_id)) ? lv3.skill_id.slice() : [type * 100000 + 3000 + h.hero_id],
        };
      });
      const coop3 = mythicPool.slice(mythicCursor, mythicCursor + 3);
      mythicCursor += 3;
      originMap[h.uid] = {
        state: 1, dev_lev: 5, dev_chips: 999, strengthen_lev: 200, break_lev: 30, origin_lev: 5,
        skill_list,
        talent_list: [], origin_item_info: [], coop_herouid_list: coop3,
      };
    }
  });
  const origin = { v: 2, origin: originMap, shareSlots: {} };
  const bracelet = clone(tpl.bracelet) || { v: 1, lev: 200, cr: { 1: 40, 2: 40, 3: 40, 4: 40, 5: 40 }, gift: true };
  // Mở full 18 Bộ Thời Trang + trang bị bậc 5 cho Admin để chọn được cả 18 bộ trong Bày Trận!
  const fsSt = {
    1: { star: 0, exp: 0, use: 3, stages: {} },
    2: { star: 20, exp: 0, use: 2, stages: {} },
    3: { star: 20, exp: 0, use: 3, stages: {} },
    4: { star: 20, exp: 0, use: 5, stages: {} },
  };
  const fsSuits = {};
  try {
    const sTbl = C.get('fashion_suit_json') || {};
    Object.keys(sTbl).forEach(sid => {
      const grp = sTbl[sid] || {};
      const nums = Object.keys(grp).map(Number).filter(n => n > 0).sort((a, b) => a - b);
      fsSuits[sid] = nums;
      const first = grp[nums[0]];
      if (first && Array.isArray(first.suit_condition)) {
        first.suit_condition.forEach(([t, idx]) => {
          if (fsSt[t]) fsSt[t].stages[idx] = 5;
        });
      }
    });
  } catch {}
  const fashion = { v: 2, state: fsSt, activeSuits: fsSuits };
  const trainerTreasure = {
    v: 2, claw: 200,
    list: {
      1: { type: 1, lev: 200, qua: 5, refine_lev: 20, skill_lev: 5, debris: 4, race_list: [1] },
      2: { type: 2, lev: 200, qua: 5, refine_lev: 20, skill_lev: 5, debris: 4, race_list: [2] },
      3: { type: 3, lev: 200, qua: 5, refine_lev: 20, skill_lev: 5, debris: 4, race_list: [3] },
      4: { type: 4, lev: 200, qua: 5, refine_lev: 20, skill_lev: 5, debris: 4, race_list: [4] },
      5: { type: 5, lev: 200, qua: 5, refine_lev: 20, skill_lev: 5, debris: 4, race_list: [5] },
      6: { type: 6, lev: 200, qua: 5, refine_lev: 20, skill_lev: 5, debris: 4, race_list: [1] },
    },
  };

  // 9. Túi đồ Full Max mọi tài nguyên & nguyên liệu Trainer/Fashion/Châu Báu + 200 lần mở rộng túi Pet
  const trainerMats = {
    21102: 999999, 21103: 999999, 21104: 999999,
    21201: 9999999, 21202: 9999999,
    21300: 9999999, 21301: 99999, 21302: 99999, 21303: 99999, 21304: 99999,
    21501: 999, 21502: 999, 21503: 999, 21504: 999, 21505: 999, 21506: 999,
    23001: 999999,
  };
  for (let t = 1; t <= 6; t++) for (let p = 1; p <= 4; p++) trainerMats[21400 + t * 10 + p] = 999;
  for (let i = 1; i <= 18; i++) trainerMats[61000 + i] = 50;
  for (let i = 1; i <= 20; i++) trainerMats[62000 + i] = 50;
  for (let i = 1; i <= 22; i++) trainerMats[63000 + i] = 50;
  for (let i = 1; i <= 23; i++) trainerMats[64000 + i] = 50;

  const bag = Object.assign({}, clone(tpl.bag) || {}, trainerMats, {
    27: 999999999, 20601: 9999999, 29: 9999999, 16: 9999999, 19: 9999999, 43: 999999, 51: 9999999,
    90: 9999999, 92: 99999, 93: 999999, 94: 9999999,
    10006: 9999, 10007: 9999, 10012: 9999999, 10019: 9999, 10020: 9999, 10021: 9999, 10022: 9999,
    10055: 9999, 10056: 9999999, 10057: 9999, 10068: 9999, 10103: 999999,
    10143: 999999, 10144: 999999, 10145: 999999, 10146: 999999, 10147: 999999,
    10153: 9999, 13001: 9999, 13002: 9999,
    41001: 9999, 41002: 9999, 41003: 9999, 41004: 9999, 41005: 9999, 41006: 9999,
  });

  return {
    v: 1,
    adminKitV: ADMIN_KIT_VERSION,
    roleName: roleName || 'Admin Binh',
    role: [[1, 9999999999], [2, 9999999999], [4, 200], [5, 0], [6, 9999999]],
    heroes: heroTuples,
    extra: extraIds,
    del: [],
    lineup,
    bag,
    godEqm,
    weapon,
    orb,
    berry,
    soulHeart,
    advGod,
    potential,
    stone,
    origin,
    bracelet,
    fashion,
    trainerTreasure,
    socialUtil: { v: 1, st: { heroBagBuy: 200, guideStep: 9999, guideGroups: Array.from({ length: 22 }, (_, i) => i + 1) } },
  };
}

// Tạo đội 6 bot ải mạnh ngang đội hình Admin (HP x2.6, Công/Thủ/Tốc/Chỉ số phụ ngang tầm) để test chiêu & Nộ nhiều hiệp
function buildAdminCampaignTeam(playerHeroes, stage, B) {
  const list = (playerHeroes || []).filter(h => h && h.attr && h.attr.length);
  const attrOf = (h, k) => (h.attr.find ? (h.attr.find(a => a.key === k) || {}).value : h.attr[k]) || 0;
  const avg = k => {
    const vals = list.map(h => attrOf(h, k)).filter(v => v > 0);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };
  const stageMul = 1 + Math.min(0.6, Math.max(0, (stage || 1) - 1) * 0.03);
  const hpBase = Math.max(500000, avg(1));
  const patkBase = Math.max(80000, avg(2));
  const pdefBase = Math.max(30000, avg(3));
  const satkBase = Math.max(80000, avg(35) || patkBase);
  const sdefBase = Math.max(30000, avg(36) || pdefBase);
  const spdBase = Math.max(120, avg(24));
  const secKeys = [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41];

  const pool = (B && B.TB && B.TB.okcards ? B.TB.okcards : [1240315, 1250315, 1260315, 1410315, 1480315, 1500315]).slice();
  const team = [];
  for (let pos = 1; pos <= 6; pos++) {
    const idx = Math.floor(Math.random() * pool.length);
    const card = +(pool.length ? pool.splice(idx, 1)[0] : 1240315);
    const jit = 0.94 + Math.random() * 0.12;
    const at = {
      1: Math.round(hpBase * 2.6 * stageMul * jit),
      2: Math.round(patkBase * 0.72 * stageMul * jit),
      3: Math.round(pdefBase * 1.0 * stageMul * jit),
      35: Math.round(satkBase * 0.72 * stageMul * jit),
      36: Math.round(sdefBase * 1.0 * stageMul * jit),
      24: Math.round(spdBase * 0.90 * jit),
    };
    secKeys.forEach(k => {
      const v = Math.round(avg(k) * 0.72);
      if (v > 0) at[k] = v;
    });
    const hid = (B && B.TB && B.TB.cards && B.TB.cards[card]) ? B.TB.cards[card][0] : Math.floor(card / 10000);
    const avgLev = playerHeroes && playerHeroes.length ? Math.round(playerHeroes.reduce((s, h) => s + (h.lev || 100), 0) / playerHeroes.length) : 300;
    const botLev = Math.min(500, Math.max(100, Math.round(avgLev * (0.92 + Math.min(stage || 1, 20) * 0.01))));
    team.push({ card, pos, hero_id: hid, lev: botLev, attr: at });
  }
  return team;
}

module.exports = { ADMIN_KIT_VERSION, buildAdminFullSave, buildAdminCampaignTeam };
