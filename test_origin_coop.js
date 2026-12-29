// Test đầy đủ cơ chế Cộng Hưởng Pet Origin (5223) & Pha Lê Cộng Hưởng (5161/5162, Top 6 tự động) chuẩn bản gốc
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const H = require('./handlers');
const CP = require('./clientpatch');

let pass = 0, fail = 0;
function t(name, cond, detail = '') {
  if (cond) { console.log('  PASS:', name); pass++; }
  else { console.error('  FAIL:', name, detail); fail++; }
}

function callOp(sess, op, body = {}) {
  const out = [];
  sess[op](body, (code, data) => out.push({ op: code, data }));
  return out;
}

function makeMemSave() {
  let snap = null;
  const saveFn = s => { const v = typeof s === 'function' ? s() : s; if (v) snap = JSON.parse(JSON.stringify(v)); };
  return {
    lazy: true,
    read: () => (snap ? JSON.parse(JSON.stringify(snap)) : null),
    remember: saveFn,
    touch: saveFn,
    flush: saveFn,
    get: () => snap,
  };
}

console.log('=== TEST ORIGIN COOP & RESONANCE CRYSTAL (CHUẨN BẢN GỐC) ===');

// 0. Kiểm tra clientpatch.js tạo JS hợp lệ & khớp đúng rule _resOriginChooseCoop
const mainJs = fs.readFileSync('web/js/main.min_d0e2e22f.js', 'utf8');
const patched = CP(mainJs);
let syntaxOk = false;
try { new vm.Script(patched.d); syntaxOk = true; } catch (e) { console.error('CP syntax error:', e.message); }
t('0. clientpatch.js không lỗi cú pháp & khớp toàn bộ rule', syntaxOk && patched.n === patched.total, `n=${patched.n}/${patched.total}`);

// 1. Tài khoản thường mới: triệu hồi Origin 301 bắt đầu ở 5★ (3010105) & Lv theo Pha Lê Cộng Hưởng
const mem = makeMemSave();
let sess = H.createSession({ isMultiplayer: true, isAdmin: false, roleId: 77701, username: 'origin_tester', saveAdapter: mem });

// Cấp cho người chơi: mảnh triệu hồi Origin 301 (41001 x50), Origin 302 (41002 x50),
// 3 Pet Thần Thoại (140, 141, 148 -> potential 17), 1 Pet Chí Tôn (150 -> potential 16), 2 Pet thường (101, 102)
// và tài nguyên nâng cấp / tiến hóa / đá / vũ khí / trang bị
sess._api.giveItems([
  [1, 999999999], [2, 999999], [27, 999999999], [20601, 9999999],
  [23001, 99999], [41001, 50], [41002, 50],
  [71161, 6], [71162, 6], [71163, 6], [71164, 6],
  [72011, 200], [72012, 200], [10012, 9999],
]);

// Triệu hồi 6 Pet thường bằng gói mảnh (tạo đủ 6 pet để test Top 6 Pha Lê Cộng Hưởng)
const chips = [
  // 3 Thần Thoại (pot 17): 140 (chip 40040?), dùng trực tiếp star_tables để lấy chip chuẩn
];
const ST = require('./star_tables.json');
const chipOf = hid => +Object.keys(ST.chips).find(k => ST.chips[k] === hid);
const spawnViaChip = (hid, count = 1) => {
  const cid = chipOf(hid);
  const need = (ST.heroes[hid].need || 50) * count;
  sess._api.giveItems([[cid, need]]);
  const res = callOp(sess, 4028, { item_id: cid, target_num: count });
  const push = res.find(m => m.op === 4001 && m.data.hero_list);
  return push ? push.data.hero_list : [];
};

const [m1] = spawnViaChip(140); // Mythic pot 17
const [m2] = spawnViaChip(141); // Mythic pot 17
const [m3] = spawnViaChip(148); // Mythic pot 17
const [s1] = spawnViaChip(150); // Supreme pot 16
const [n1] = spawnViaChip(101); // Normal pot <16

// Triệu hồi Origin Rayquaza (301) qua 5221
const act301 = callOp(sess, 5221, { hero_id: 301 });
const r5221 = act301.find(m => m.op === 5221)?.data;
const ray = act301.find(m => m.op === 4001 && m.data.hero_list)?.data?.hero_list?.find(h => h.hero_id === 301);
t('1. Mới triệu hồi Origin 301 bắt đầu ở 5★ (3010105) & Lv.1 (theo Pha Lê Cộng Hưởng)',
  r5221?.result === 0 && ray && ray.card_id === 3010105 && ray.lev === 1,
  `card=${ray?.card_id}, lev=${ray?.lev}`);
const rayPower5StarLv1 = (ray.attr.find(a => a.key === 34) || {}).value || 0;

// Không cho nâng cấp thường (5003), quickLevelUp, nâng sao thường (5005), hồi sinh (5071), hoặc sa thải (5072) lên Origin
const block5003 = callOp(sess, 5003, { hero_uid: ray.uid }).find(m => m.op === 5003)?.data;
const blockQL = sess._api.quickLevelUp(ray.uid);
const block5005 = callOp(sess, 5005, { hero_uid: ray.uid, cost_hero_uid: [] }).find(m => m.op === 5005)?.data;
const block5071 = callOp(sess, 5071, { hero_uid: ray.uid }).find(m => m.op === 5071)?.data;
const block5072 = callOp(sess, 5072, { hero_uid_list: [ray.uid] }).find(m => m.op === 5072)?.data;
t('2. Chặn nâng cấp/tiến hóa/hồi sinh/sa thải trực tiếp trên Pet Origin',
  block5003?.result === 1 && blockQL.ok === false && block5005?.result === 1 && block5071?.result !== 0 && (block5072?.hero_uid_list || []).length === 0,
  `5003=${block5003?.result}, ql=${blockQL.ok}, 5005=${block5005?.result}, 5071=${block5071?.result}, 5072=${JSON.stringify(block5072)}`);

// 3. Test Pha Lê Cộng Hưởng: nâng 6 Pet thường (Pichu + m1 + m2 + m3 + s1 + n1) lên các cấp khác nhau (min Top 6 = 40)
const list5001 = callOp(sess, 5001, {}).find(m => m.op === 5001).data.hero_list;
const pichu = list5001.find(h => h.hero_id === 123);
// Nâng pichu lên Lv.40, m1 Lv.80, m2 Lv.60, m3 Lv.60, s1 Lv.60, n1 Lv.40 -> Top 6 min = 40!
for (let i = 0; i < 3; i++) sess._api.quickLevelUp(pichu.uid); // 1 -> 20 -> 40 -> 60 (hoặc cap 5★)
const getHero = uid => callOp(sess, 5001, {}).find(m => m.op === 5001).data.hero_list.find(h => h.uid === uid);
// Nâng chính xác các pet đạt ít nhất Lv.40
for (const u of [pichu.uid, m1.uid, m2.uid, m3.uid, s1.uid, n1.uid]) {
  let guard = 0;
  while (getHero(u).lev < 40 && guard++ < 5) sess._api.quickLevelUp(u);
}
// Nâng thêm m1 lên Lv.80
let g2 = 0;
while (getHero(m1.uid).lev < 80 && g2++ < 5) sess._api.quickLevelUp(m1.uid);

const topCheck = callOp(sess, 5001, {}).find(m => m.op === 5001).data.hero_list;
const top6 = topCheck.filter(h => h.share_type === 1);
const crystalMin = Math.min(...top6.map(h => h.real_lev));
const rayAfterCrystal = topCheck.find(h => h.uid === ray.uid);
t('3. Top 6 tự động mang share_type=1 và Origin tự đồng bộ Lv theo Pha Lê Cộng Hưởng (min Top 6)',
  top6.length === 6 && crystalMin >= 40 && rayAfterCrystal.lev === crystalMin,
  `top6=${top6.length}, crystalMin=${crystalMin}, rayLev=${rayAfterCrystal.lev}`);

// Test đặt thêm 1 pet 5★ Lv.1 (142 Zapdos, cap 100) vào Pha Lê Cộng Hưởng (5161) -> share_type=2 & nhận Lv = crystalMin; rút ra (5162) -> về Lv.1
const [extraLow] = spawnViaChip(142);
const rIn = callOp(sess, 5161, { uid: extraLow.uid, pos: 1 }).find(m => m.op === 5161)?.data;
const lowIn = Object.assign({}, getHero(extraLow.uid));
const blockSharedLv = callOp(sess, 5003, { hero_uid: extraLow.uid }).find(m => m.op === 5003)?.data;
const rOut = callOp(sess, 5162, { uid: extraLow.uid }).find(m => m.op === 5162)?.data;
const lowOut = Object.assign({}, getHero(extraLow.uid));
t('4. Pha Lê Cộng Hưởng 5161/5162: đặt vào nhận share_type=2 & Lv=crystalMin, bị chặn 5003, rút ra về real_lev=1',
  rIn?.result === 0 && lowIn.share_type === 2 && lowIn.lev === crystalMin && blockSharedLv?.result === 1 && rOut?.result === 0 && lowOut.share_type === 0 && lowOut.lev === 1,
  `in=${lowIn.share_type}:${lowIn.lev}, blk=${blockSharedLv?.result}, out=${lowOut.share_type}:${lowOut.lev}`);

// 5. Kiểm tra validate 5223: từ chối < 3 pet hoặc pet phẩm chất thấp (n1 pot < 16)
const badCount = callOp(sess, 5223, { hero_uid: ray.uid, coop_herouid_list: [m1.uid, m2.uid] }).find(m => m.op === 5223)?.data;
const badQua = callOp(sess, 5223, { hero_uid: ray.uid, coop_herouid_list: [m1.uid, m2.uid, n1.uid] }).find(m => m.op === 5223)?.data;
t('5. 5223 từ chối nếu chọn <3 pet hoặc chọn pet phẩm chất dưới Chí Tôn (potential < 16)',
  badCount?.result === 2 && badQua?.result === 2,
  `badCount=${badCount?.result}, badQua=${badQua?.result}`);

// 6. Nâng sao 3 Pet Thần Thoại khác nhau + nâng Phiến Đá + nâng Trang Sức + mặc Trang Bị rồi chọn Cộng Hưởng 5223!
// Cho phép star.js nâng sao tự do tạm cho m1->9★, m2->7★, m3->5★ => TB sao = floor((9+7+5)/3) = 7★ (3010207)!
const SRM = require('./star');
const prevStrict = SRM.CFG.strict;
SRM.CFG.strict = false;
// Nâng m1: 5->6->7->8->9 (4 lần), m2: 5->6->7 (2 lần), m3: giữ 5★
for (let i = 0; i < 4; i++) callOp(sess, 5005, { hero_uid: m1.uid, cost_hero_uid: [] });
for (let i = 0; i < 2; i++) callOp(sess, 5005, { hero_uid: m2.uid, cost_hero_uid: [] });
SRM.CFG.strict = prevStrict;

// Phiến Đá: m1 stage 6, m2 stage 3, m3 stage 0 => TB = floor((6+3+0)/3) = 3
callOp(sess, 5040, { hero_uid: m1.uid });
for (let i = 0; i < 5; i++) callOp(sess, 5041, { hero_uid: m1.uid });
callOp(sess, 5040, { hero_uid: m2.uid });
for (let i = 0; i < 2; i++) callOp(sess, 5041, { hero_uid: m2.uid });

// Trang Sức: m1 lv 9, m2 lv 6, m3 lv 0 => TB = floor((9+6+0)/3) = 5
for (let i = 0; i < 9; i++) callOp(sess, 5120, { uid: m1.uid });
for (let i = 0; i < 6; i++) callOp(sess, 5120, { uid: m2.uid });

// Trang Bị ô 1: cả 3 đều mặc 71161 (tier 16) => Origin nhận 71161 ở ô 1!
callOp(sess, 5101, { hero_uid: m1.uid, item_uid: 71161 });
callOp(sess, 5101, { hero_uid: m2.uid, item_uid: 71161 });
callOp(sess, 5101, { hero_uid: m3.uid, item_uid: 71161 });

// Chọn 2 Thần Thoại + 1 Chí Tôn (m1=9★, m2=7★, s1=5★) -> TB sao = 7★, KHÔNG có buff +8%
const coopMixed = callOp(sess, 5223, { hero_uid: ray.uid, coop_herouid_list: [m1.uid, m2.uid, s1.uid] });
const rayMixed = getHero(ray.uid);
const pwrMixed = (rayMixed.attr.find(a => a.key === 34) || {}).value || 0;

// Đổi sang 3 Thần Thoại (m1=9★, m2=7★, m3=5★) -> TB sao = 7★ (3010207), CÓ buff +8%, Stone = 3, Weapon = 5, Gear slot 1 = 71161!
const coop3M = callOp(sess, 5223, { hero_uid: ray.uid, coop_herouid_list: [m1.uid, m2.uid, m3.uid] });
const r5223 = coop3M.find(m => m.op === 5223)?.data;
const raySynced = getHero(ray.uid);
const pwr3M = (raySynced.attr.find(a => a.key === 34) || {}).value || 0;

t('6. Chọn 3 Pet Thần Thoại (9★, 7★, 5★) -> Origin 301 tự nhảy đúng 7★ (3010207), Phiến Đá 3, Trang Sức 5, Trang Bị 71161 & lực chiến tăng mạnh (gồm +8%)',
  r5223?.result === 0 &&
  raySynced.card_id === 3010207 &&
  raySynced.stone?.is_active === 1 && raySynced.stone?.stone_stage === 3 &&
  raySynced.weapon_lev === 5 &&
  raySynced.hero_god_item?.[0] === 71161 &&
  pwr3M > pwrMixed && pwr3M > rayPower5StarLv1 * 3,
  `res=${r5223?.result}, card=${raySynced.card_id}, stone=${JSON.stringify(raySynced.stone)}, wpn=${raySynced.weapon_lev}, eqm0=${raySynced.hero_god_item?.[0]}, pwr=${rayPower5StarLv1}->${pwrMixed}->${pwr3M}`);

// 7. Auto-re-sync khi 1 trong 3 pet cộng hưởng tiến hóa sao / nâng Phiến Đá / nâng Trang Sức!
// Nâng m3 từ 5★ -> 8★ (3 lần): (9 + 7 + 8) / 3 = 8★ (3010208)!
SRM.CFG.strict = false;
for (let i = 0; i < 3; i++) callOp(sess, 5005, { hero_uid: m3.uid, cost_hero_uid: [] });
SRM.CFG.strict = prevStrict;
// Nâng thêm Trang Sức m3 lên 3 -> TB = floor((9+6+3)/3) = 6!
for (let i = 0; i < 3; i++) callOp(sess, 5120, { uid: m3.uid });
const rayAuto = getHero(ray.uid);
t('7. Auto-re-sync: nâng sao & trang sức Pet cộng hưởng -> Origin tự nhảy lên 8★ (3010208) & Trang Sức 6',
  rayAuto.card_id === 3010208 && rayAuto.weapon_lev === 6,
  `card=${rayAuto.card_id}, wpn=${rayAuto.weapon_lev}`);

// 8. Chặn Hồi sinh (5071) & chặn dùng trùng Pet cộng hưởng cho Origin khác (302)
const blkRebornCoop = callOp(sess, 5071, { hero_uid: m1.uid }).find(m => m.op === 5071)?.data;
const act302 = callOp(sess, 5221, { hero_id: 302 });
const lug = act302.find(m => m.op === 4001 && m.data.hero_list)?.data?.hero_list?.find(h => h.hero_id === 302);
const dupCoop = callOp(sess, 5223, { hero_uid: lug.uid, coop_herouid_list: [m1.uid, s1.uid, m2.uid] }).find(m => m.op === 5223)?.data;
t('8. Bảo vệ Pet đang cộng hưởng: chặn Hồi sinh (5071) & chặn chọn trùng sang Origin 302 (result=4)',
  blkRebornCoop?.result === 3 && dupCoop?.result === 4,
  `reborn=${blkRebornCoop?.result}, dupCoop=${dupCoop?.result}`);

// 9. Thần Khí Cổ: khi cả 3 pet cộng hưởng đeo Thần Khí Cổ ở ô 1 -> Origin 301 (career=3 Kỹ) tự nhận 72311 với god_lev trung bình!
const C = require('./cfg');
const adv1 = Object.values(C.get('god_adv_json')).find(r => r.pos === 1 && r.career === 1);
const cCost = (adv1.cost || []).map(([id, n]) => [id, n * 3]);
sess._api.giveItems(cCost);
callOp(sess, 5151, { adv_god_item_id: 72111, hero_uid: m1.uid });
callOp(sess, 5151, { adv_god_item_id: 72111, hero_uid: m2.uid });
callOp(sess, 5151, { adv_god_item_id: 72111, hero_uid: m3.uid });
const rayAdv = getHero(ray.uid);
const advSlot1 = (rayAdv.hero_adv_god_list || []).find(x => x.item_id === 72311);
const originInfoAdv = rayAdv.origin_info?.origin_item_info?.[0]?.origin_adv_god?.find(x => x.id === 72311);
t('9. Cả 3 Pet cộng hưởng đeo Thần Khí Cổ ô 1 -> Origin 301 (hệ Kỹ career=3) tự nhận đúng 72311 & origin_item_info',
  !!advSlot1 && !!originInfoAdv && originInfoAdv.adv_god_info.god_lev === 1,
  `advList=${JSON.stringify(rayAdv.hero_adv_god_list)}, originItem=${JSON.stringify(rayAdv.origin_info?.origin_item_info)}`);

// 10. Reload save: toàn bộ trạng thái Cộng Hưởng Origin & Pha Lê Cộng Hưởng được lưu và khôi phục chuẩn 100%
sess._flush();
const sess2 = H.createSession({ isMultiplayer: true, isAdmin: false, roleId: 77701, username: 'origin_tester', saveAdapter: mem });
const hs2 = callOp(sess2, 5001, {}).find(m => m.op === 5001).data.hero_list;
const ray2 = hs2.find(h => h.uid === ray.uid);
t('10. Lưu & tải lại phiên: Origin 301 giữ nguyên 8★ (3010208), Lv theo Pha Lê, 3 Pet cộng hưởng, Phiến Đá 3, Trang Sức 6 & Thần Khí Cổ 72311',
  ray2 && ray2.card_id === 3010208 && ray2.lev === rayAuto.lev &&
  (ray2.origin_info?.coop_herouid_list || []).length === 3 &&
  ray2.stone?.stone_stage === 3 && ray2.weapon_lev === 6 &&
  (ray2.hero_adv_god_list || []).some(x => x.item_id === 72311),
  `ray2=${JSON.stringify({ card: ray2?.card_id, lev: ray2?.lev, coop: ray2?.origin_info?.coop_herouid_list, stone: ray2?.stone, wpn: ray2?.weapon_lev, adv: ray2?.hero_adv_god_list })}`);

// 11. Tài khoản Admin: cả 6 Origin tự có sẵn 3 Pet Thần Thoại E3 Lv.500 khác nhau -> 15★ E3, Lv.340, Stone 18, Weapon 40, 4 Thần Khí Cổ đúng nghề nghiệp Lv.20!
const admMem = makeMemSave();
const admSess = H.createSession({ isMultiplayer: true, isAdmin: true, roleId: 9999, username: 'admin_Binh22082008.', saveAdapter: admMem });
const admHs = callOp(admSess, 5001, {}).find(m => m.op === 5001).data.hero_list;
const admOrigins = admHs.filter(h => h.hero_id >= 301 && h.hero_id <= 306);
const coopUidSet = new Set();
admOrigins.forEach(o => (o.origin_info?.coop_herouid_list || []).forEach(u => coopUidSet.add(u)));
t('11. Admin: 6 Origin đều có 3 Pet Thần Thoại cộng hưởng không trùng (18 con), đạt 15★ E3, Lv.340, Stone 18, Weapon 40, 4 Thần Khí Cổ đúng nghề Lv.20',
  admOrigins.length === 6 && coopUidSet.size === 18 &&
  admOrigins.every(o =>
    (o.card_id % 100) === 15 && o.lev === 340 &&
    o.stone?.stone_stage === 18 && o.weapon_lev === 40 &&
    (o.hero_adv_god_list || []).length === 4 &&
    (o.origin_info?.origin_item_info?.[0]?.origin_adv_god || []).every(x => x.adv_god_info?.god_lev === 20)
  ),
  JSON.stringify(admOrigins.map(o => ({ id: o.hero_id, card: o.card_id, lev: o.lev, coop: o.origin_info?.coop_herouid_list?.length, st: o.stone?.stone_stage, wp: o.weapon_lev, adv: o.hero_adv_god_list?.length }))));

console.log(`\nKẾT QUẢ TEST ORIGIN COOP: ${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
