// Thần Thú GO – Bộ Full Max Kit cho tài khoản Admin (admin_Binh22082008.):
// Tự động nâng FULL 96 Pokémon lên cấp tối đa (Lv.500 cho 15★ / trần cao nhất của từng thẻ), thẻ tiến hóa max,
// đeo FULL 4 Trang Bị Thần Đỏ, Vũ Khí Riêng Lv.40, 4 Ngọc Đỏ Lv.10, Trái Cây Bậc 4 Sao 5, 6 Hồn Tâm Đỏ 5★,
// 4 Thần Khí Cổ Lv.20, Đá Tiến Hóa Stage 18, Tiềm Lực Lv.6, Origin Lv.200/30, Vòng Tay/Thời Trang/Châu Báu Trainer MAX!
const fs = require('fs');
const path = require('path');

const ADMIN_KIT_VERSION = 3;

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

// Tạo dữ liệu save mẫu FULL MAX cho toàn bộ 96 pet (uid 1..baseN)
function buildAdminFullSave(heroes, G) {
  const tpl = loadTemplateSave();
  const baseN = heroes.length;
  const maxHeroes = heroes.map(h => {
    const ch = G.chainOf(h);
    const maxCard = ch.length ? ch[ch.length - 1] : h.card_id;
    const tmp = Object.assign({}, h, { card_id: maxCard });
    const cap = Math.max(100, G.capOf(tmp) || 500);
    return [cap, maxCard, 0];
  });

  // 1. Trang bị Thần Đỏ 5★ (4 ô) cho toàn bộ 96 pet
  const godWorn = {};
  for (let u = 1; u <= baseN; u++) godWorn[u] = [71161, 71162, 71163, 71164];
  const godEqm = { v: 1, gift: 1, worn: godWorn };

  // 2. Trang Bị Riêng / Vũ Khí Lv.40 MAX cho toàn bộ 96 pet
  const weapon = { v: 1, gift: 1, list: Array.from({ length: baseN }, (_, i) => [i + 1, 40]) };

  // 3. Ngọc Đỏ Lv.10 MAX (FULL 8 ô: Trang 1 + Trang 2 khớp 100% loại ô của orb_tables.json) cho toàn bộ 96 pet
  const orbPage1 = [75015, 75025, 75075, 75035]; // type: [1, 1, 2, 1] -> khớp pos 1 {[1,2],[1],[2],[1,2]}
  const orbPage2 = [75045, 75085, 75055, 75105]; // type: [1, 2, 1, 2] -> khớp pos 2 {[1],[2],[1],[2]}
  const orbList = [];
  let orbUid = 2000001;
  for (let u = 1; u <= baseN; u++) {
    orbPage1.forEach((id, idx) => {
      orbList.push({ uid: orbUid++, id, lev: 10, hero_uid: u, pos: 1, eqm: idx + 1, rnd: [[111, 300], [117, 300]] });
    });
    orbPage2.forEach((id, idx) => {
      orbList.push({ uid: orbUid++, id, lev: 10, hero_uid: u, pos: 2, eqm: idx + 1, rnd: [[112, 300], [121, 300]] });
    });
  }
  const orb = { list: orbList, next: orbUid, prefer: [], boxGift: 1 };

  // 4. Trái Cây Bậc 4 Sao 5 MAX cho toàn bộ 96 pet
  const berryIds = [70004, 70001, 70002, 70003, 70005, 70006];
  const berryList = [];
  let berryUid = 1000001;
  for (let u = 1; u <= baseN; u++) {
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

  // 5. Hồn Tâm / Soul Heart Đỏ 5★ MAX (6 ô mỗi pet) cho toàn bộ 96 pet
  const soulIds = [96051, 96052, 96053, 96054, 96055, 96056];
  const soulList = [];
  let soulUid = 3000001;
  for (let u = 1; u <= baseN; u++) {
    soulIds.forEach(id => {
      soulList.push({ uid: soulUid++, id, star: 5, exp: 0, hero_uid: u });
    });
  }
  const soulHeart = { v: 1, next: soulUid, gift: 1, list: soulList };

  // 6. Thần Khí Cổ Lv.20 MAX (4 ô mỗi pet) cho toàn bộ 96 pet
  const advIds = [72211, 72221, 72231, 72241];
  const advList = [];
  let advUid = 4000001;
  for (let u = 1; u <= baseN; u++) {
    advIds.forEach(id => {
      advList.push({ uid: advUid++, id, lev: 20, exp: 0, hero_uid: u });
    });
  }
  const advGod = { v: 1, next: advUid, gift: 1, list: advList };

  // 7. Đá Tiến Hóa Stage 18 MAX cho toàn bộ 96 pet
  const stones = {};
  for (let u = 1; u <= baseN; u++) stones[u] = { is_active: 1, stone_stage: 18 };
  const stone = { v: 1, stones };

  // 8. Tiềm Lực, Origin, Vòng Tay, Thời Trang, Châu Báu Trainer lấy từ mẫu MAX đã kiểm chứng trong save.json
  const potential = clone(tpl.potential) || { v: 1, gift: true, list: [] };
  const originMap = {};
  heroes.forEach(h => {
    if (h.hero_id >= 301 && h.hero_id <= 306) {
      originMap[h.uid] = {
        state: 1, dev_lev: 5, dev_chips: 999, strengthen_lev: 200, break_lev: 30, origin_lev: 5,
        skill_list: [
          { type: 1, skill_lev: 3, skill_id: [203000 + h.hero_id] },
          { type: 2, skill_lev: 3, skill_id: [303000 + h.hero_id] },
          { type: 3, skill_lev: 3, skill_id: [403000 + h.hero_id] },
        ],
      };
    }
  });
  const origin = { v: 1, origin: Object.assign({}, (tpl.origin && tpl.origin.origin) || {}, originMap), share: [] };
  const bracelet = clone(tpl.bracelet) || { v: 1, lev: 200, cr: { 1: 40, 2: 40, 3: 40, 4: 40, 5: 40 }, gift: true };
  const fashion = clone(tpl.fashion) || { v: 1, state: {} };
  const trainerTreasure = clone(tpl.trainerTreasure) || {
    v: 1, claw: 200,
    list: {
      1: { type: 1, lev: 200, qua: 5, refine_lev: 30, skill_lev: 5, debris_lev: 4, race: 1 },
      2: { type: 2, lev: 200, qua: 5, refine_lev: 30, skill_lev: 5, debris_lev: 4, race: 2 },
      3: { type: 3, lev: 200, qua: 5, refine_lev: 30, skill_lev: 5, debris_lev: 4, race: 3 },
    },
  };

  // 9. Túi đồ Full Max mọi tài nguyên & nguyên liệu
  const bag = Object.assign({}, clone(tpl.bag) || {}, {
    27: 999999999, 20601: 9999999, 29: 9999999, 16: 9999999, 19: 9999999, 43: 999999, 51: 9999999,
    90: 9999999, 92: 99999, 93: 999999, 94: 9999999,
    10006: 9999, 10007: 9999, 10012: 9999999, 10019: 9999, 10020: 9999, 10021: 9999, 10022: 9999,
    10055: 9999, 10056: 9999999, 10057: 9999, 10068: 9999, 10103: 999999,
    10143: 999999, 10144: 999999, 10145: 999999, 10146: 999999, 10147: 999999,
    10153: 9999, 13001: 9999, 13002: 9999,
  });

  return {
    v: 1,
    adminKitV: ADMIN_KIT_VERSION,
    roleName: 'Admin Binh',
    role: [[1, 9999999999], [2, 9999999999], [4, 200], [5, 0], [6, 9999999]],
    heroes: maxHeroes,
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
  };
}

// Tạo đội 6 bot ải mạnh ngang đội hình Admin (HP x2.8, Công/Thủ/Tốc/Chỉ số phụ ngang tầm) để test chiêu & Nộ nhiều hiệp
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
    team.push({ card, pos, hero_id: hid, attr: at });
  }
  return team;
}

module.exports = { ADMIN_KIT_VERSION, buildAdminFullSave, buildAdminCampaignTeam };
