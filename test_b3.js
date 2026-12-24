// Test B3 (ngọc): node test_b3.js  (dùng save tạm, không đụng save.json thật)
const fs = require('fs'), os = require('os');
const SAVE = os.tmpdir() + '/ttg_b3_test_' + process.pid + '.json'; process.env.TTG_SAVE = SAVE;
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('LỖI:', m); } else console.log('ok  :', m); };
const G = require('./growth.js'), OBM = require('./orb'), T = OBM.T;
let M = require('./handlers.js');
const out = []; const send = (id, o) => out.push([id, o]);
const take = id => { const r = out.filter(x => x[0] === id).map(x => x[1]); return r; };
const at = (x, k) => (x.attr.find(a => a.key === k) || {}).value;
M[3004]({}, send, 'localhost:30001');
const heroes = take(5001)[0].hero_list, bag0 = take(4021)[0].bag_list.filter(x => x.orb_info && x.orb_info.length);
ok(bag0.length === 60 * OBM.CFG.startPerId, 'túi có ' + bag0.length + ' ngọc (60 loại × ' + OBM.CFG.startPerId + ')');
const h = heroes.find(x => x.attr.length && T.pos[x.hero_id]);
ok(h && h.hero_orb_list.length >= 1 && h.hero_god_item.length === 4, 'pet ' + h.hero_id + ' có ' + h.hero_orb_list.length + ' vị trí ngọc, 4 ô thần khí mở sẵn');
const slotT = e => { const t = T.pos[h.hero_id]['1'].t[e]; return t.length === 2 ? 3 : t[0]; };
const byGroup = (g, lev) => bag0.find(x => T.basic[x.id].group === g && x.orb_info[0].lev === (lev || 1) && !x.used && (x.used = 1));
// ô 1..4 loại: chọn viên đúng loại
const types = [1, 2, 3, 4].map(slotT); console.log('     loại ô pos1:', types.join(','));
const orbFor = (e, g) => { const st = slotT(e); const grp = g || (st === 2 ? 7 + e : 1 + e); return bag0.find(x => T.basic[x.id].group === grp && x.id % 10 === 5 && !x.used && (x.used = 1)); };
// 1. mặc 1 viên: lực chiến, chỉ số đổi
const p0 = at(h, 34), hp0 = at(h, 1), atk0 = at(h, 2);
const o1 = orbFor(1); out.length = 0; M[5131]({ hero_uid: h.uid, item_uid: o1.uid, pos: 1, eqm_pos: 1 }, send);
ok(out[0][0] === 4001 && out[1][0] === 5131 && out[1][1].result === 0, 'mặc ngọc: gửi 4001 trước, 5131 result=0');
ok(at(h, 34) > p0 && (at(h, 2) > atk0 || at(h, 35) > 0), 'lực chiến ' + p0 + ' -> ' + at(h, 34) + ', công ' + atk0 + ' -> ' + at(h, 2) + ', đặc công ' + at(h, 35));
const hs = take(4001)[0].hero_list[0]; ok(hs.hero_orb_list[0].uid_list[0] === o1.uid && at(hs, 34) === at(h, 34), '4001 mang đúng hero_orb_list + lực chiến');
const it = take(4001)[0].item_list.find(x => x.uid === o1.uid); ok(it.orb_info[0].hero_uid === h.uid, 'ngọc báo đã mặc cho pet');
// 2. ô sai loại bị từ chối
const wrong = bag0.find(x => T.basic[x.id].type !== (slotT(2) === 3 ? 0 : slotT(2)) && slotT(2) !== 3 && !x.used);
if (wrong) { out.length = 0; M[5131]({ hero_uid: h.uid, item_uid: wrong.uid, pos: 1, eqm_pos: 2 }, send); ok(take(5131)[0].result === 1, 'ngọc sai loại ô -> result=1'); }
// 3. mặc đủ 4 ô, thử bộ: dùng bộ ngọc 3 nhóm tương thích
const suitOf = sid => T.suit[sid];
let found = null; for (const sid of Object.keys(T.suit)) { const g = T.suit[sid].groups; if (g.length > 4) continue;
  const slots = [1, 2, 3, 4], used = []; const pick = g.map(gr => { const ty = gr <= 6 ? 1 : 2; const e = slots.find(s => !used.includes(s) && (slotT(s) === 3 || slotT(s) === ty)); if (!e) return null; used.push(e); return [gr, e]; });
  if (pick.every(Boolean)) { found = [sid, pick]; break; } }
console.log('     thử bộ', found && found[0], found && T.suit[found[0]].name, 'nhóm', found && JSON.stringify(found[1]));
out.length = 0; M[5134]({ hero_uid: h.uid }, send); ok(at(h, 34) === p0, 'gỡ hết (5134) -> lực chiến về ' + p0);
const choose = found[1].map(([gr, e]) => { const o = bag0.find(x => T.basic[x.id].group === gr && x.id % 10 === 5 && !x.used && (x.used = 1)); return { item_uid: o.uid, pos: 1, eqm_pos: e }; });
const pPlain = (() => { out.length = 0; choose.forEach(c => M[5131]({ hero_uid: h.uid, item_uid: c.item_uid, pos: c.pos, eqm_pos: c.eqm_pos }, send)); return at(h, 34); })();
const suitsNow = h.hero_orb_suit_list.map(s => s.suit_id); console.log('     bộ tự dò sau khi mặc:', suitsNow.join(',') || '-');
M[5134]({ hero_uid: h.uid }, send);
out.length = 0; M[5136]({ hero_uid: h.uid, orb_suit_choose: [{ suit_id: +found[0], choose_list: choose }] }, send);
ok(take(5136)[0].result === 0 && h.hero_orb_suit_list.some(s => s.suit_id === +found[0]), 'chọn bộ 5136: bộ ' + found[0] + ' có trong hero_orb_suit_list');
const pSuit = at(h, 34); ok(pSuit > p0, 'lực chiến có bộ: ' + pSuit);
const bd = require('./handlers.js'); // (không dùng)
// 4. nâng cấp: cần 3 viên cùng id cùng cấp, chưa mặc
const gid = bag0.find(x => x.id === 75015 && !x.used); const mats = bag0.filter(x => x.id === 75015 && !x.used).slice(0, 3);
out.length = 0; M[5135]({ item_uid: mats[0].uid, item_uid_list: [mats[1].uid, mats[2].uid] }, send);
const up = take(4001)[0], res = take(5135)[0].result;
ok(res === 0 && up.item_list.find(x => x.uid === mats[0].uid).orb_info[0].lev === 2 && up.del_item_list.length === 2, 'nâng cấp 3->1: Lv.2, xóa 2 viên nguyên liệu, result=0');
const lv2 = up.item_list.find(x => x.uid === mats[0].uid).orb_info[0], lv1 = mats[0].orb_info[0];
ok(lv2.power > lv1.power && lv2.orb_attr_list[0].value > lv1.orb_attr_list[0].value, 'chỉ số ngọc tăng theo cấp: ' + lv1.orb_attr_list[0].value + ' -> ' + lv2.orb_attr_list[0].value + ', power ' + lv1.power + ' -> ' + lv2.power);
out.length = 0; M[5135]({ item_uid: mats[0].uid, item_uid_list: [] }, send); ok(take(5135)[0].result === 1, 'thiếu nguyên liệu -> result=1');
// 5. nâng viên đang mặc: pet cập nhật
const worn1 = choose[0]; const w = bag0.find(x => x.uid === worn1.item_uid); const gone = new Set(mats.map(x => x.uid)); const m2 = bag0.filter(x => x.id === w.id && !x.used && x.uid !== w.uid && !gone.has(x.uid)).slice(0, 2);
const pw = at(h, 34); out.length = 0; M[5135]({ item_uid: w.uid, item_uid_list: m2.map(x => x.uid) }, send);
ok(take(5135)[0].result === 0 && at(h, 34) > pw && take(4001)[0].hero_list.length === 1, 'nâng viên đang mặc: lực chiến pet ' + pw + ' -> ' + at(h, 34));
// 6. phân giải
const xs = bag0.filter(x => x.id === 75011 && !x.used).slice(0, 3); const ess0 = 100000;
out.length = 0; M[5137]({ item_uid_list: xs.map(x => x.uid) }, send); const dz = take(4001)[0];
ok(take(5137)[0].result === 0 && dz.item_list.some(x => x.id === 51 && x.num > ess0) && dz.del_item_list.length === 3, 'phân giải 3 ngọc -> tinh hoa 51 = ' + (dz.item_list.find(x => x.id === 51) || {}).num);
out.length = 0; M[5137]({ item_uid_list: [w.uid] }, send); ok(take(5137)[0].result === 1, 'không phân giải ngọc đang mặc');
// 7. mặc tự động
const h2 = heroes.find(x => x.attr.length && T.pos[x.hero_id] && x.uid !== h.uid);
out.length = 0; M[5133]({ hero_uid: h2.uid }, send); ok(h2.hero_orb_list[0].uid_list.every(Boolean), 'mặc tự động: đủ 4 ô pet ' + h2.hero_id + ', lực chiến ' + at(h2, 34));
// 8. nguồn tổng
const by = G.calcHero(h).by.orb; ok(Object.keys(by).length > 0 && at(h, 34) === G.calcHero(h).power, 'calcHero(nguồn orb) = ' + JSON.stringify(by));
console.log('     battleData:', JSON.stringify(require('./orb').make ? '' : ''));
// 9. lưu + nạp lại
const hu = h.uid, wornBefore = JSON.stringify(h.hero_orb_list), pBefore = at(h, 34);
require('./save').flush(() => JSON.parse(JSON.stringify(Object.assign({}, { v: 1 }))));
fs.writeFileSync(SAVE + '.flag', '1');
console.log(bad ? '\n' + bad + ' LỖI' : '\nPHẦN 1 ĐẠT'); fs.writeFileSync(SAVE + '.info', JSON.stringify({ hu, wornBefore, pBefore, heroId: h.hero_id })); process.exit(bad ? 1 : 0);
