// Test K1 (B6a quả, B6b quả bị động + hộp phân bón, D1a trận): node test_k1.js
process.env.TTG_SAVE = require('os').tmpdir() + '/ttg_k1_' + process.pid + '.json';
const fs = require('fs');
const M = require('./handlers.js'), B = require('./battle'), BT = require('./berry_tables.json'), FX = require('./berry_fx');
const out = [], send = (i, o) => out.push([i, o]); M[3004]({}, send, 'x');
let ok = true; const t = (n, c) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + n); if (!c) ok = false; };
const last = op => out.filter(x => x[0] === op).pop()[1];
const bagList = () => { M[4021]({}, send); return last(4021).bag_list; };
const berries = () => bagList().filter(x => x.berry_info && x.berry_info.length);
const bagNum = id => (bagList().find(x => x.id === id && !(x.berry_info && x.berry_info.length)) || { num: 0 }).num;
const heroes = out.find(x => x[0] === 5001)[1].hero_list.filter(h => h.attr.length);
const cur = uid => { const hs = out.filter(x => x[0] === 4001).reverse().map(x => (x[1].hero_list || []).find(h => h.uid === uid)).find(Boolean); return hs || heroes.find(h => h.uid === uid); };
const pw = uid => cur(uid).attr.find(a => a.key === 34).value;

// ===== B6a =====
const raisable = berries().find(b => b.id === 70004), h0 = heroes[0];
t('có quả 70004 để thử', !!raisable);
M[5082]({ uid: raisable.uid, hero_uid: h0.uid }, send); t('5082 mặc quả: result 0', last(5082).result === 0);
const p0 = pw(h0.uid);
M[5084]({ uid: raisable.uid, num: 1 }, send);
let bi = () => berries().find(b => b.uid === raisable.uid).berry_info[0];
t('sau 1 lần bón: raise = 1 (client coi là đã bón)', bi().raise === 1);
M[5084]({ uid: raisable.uid, num: 3 }, send);
t('sau 4 lần bón: raise vẫn = 1 (lỗi cũ: tăng lên 4 làm client tưởng chưa bón)', bi().raise === 1);
t('lực chiến tăng sau bón', pw(h0.uid) > p0);
M[5084]({ uid: raisable.uid, num: 10 }, send);
const rows = bi().berry_attr_list, lim = BT.attr;
t('bón đến đầy: mọi dòng đạt giới hạn bậc 0', rows.every(r => r.attr_value === lim[r.element_id].limit[0]));
M[5084]({ uid: raisable.uid, num: 1 }, send); t('bón khi đầy: result 4', last(5084).result === 4);
const gv = bagNum(10013); M[5085]({ uid: raisable.uid }, send); t('5085 đột phá +1: result 0, thêm 1 dòng, tốn phân xanh', last(5085).result === 0 && bi().stage === 1 && bi().berry_attr_list.length === 2 && bagNum(10013) < gv);
const pr = bi().berry_attr_list.find(r => r.pos === 1);
M[5087]({ uid: raisable.uid, pos: 1 }, send); t('5087 tẩy luyện xem trước: result 0, có rf_attr', last(5087).result === 0 && last(5087).rf_attr.pos === 1);
M[5089]({ uid: raisable.uid, pos: 1 }, send); t('5089 thay: result 0', last(5089).result === 0);
const same = berries().filter(b => b.id === 70004 && b.uid !== raisable.uid && !b.berry_info[0].hero_uid);
M[5086]({ uid: raisable.uid, cost_uid_list_1: same.slice(0, 1).map(b => b.uid), cost_uid_list_2: same.slice(1, 4).map(b => b.uid) }, send); t('5086 lên sao 2: result 0', last(5086).result === 0 && bi().star === 2);
M[5088]({ uid: raisable.uid }, send); t('5088 xem trước tái sinh: có đồ hoàn', last(5088).result === 0 && last(5088).item_list.length > 0);
M[5083]({ uid: raisable.uid }, send); t('5083 tái sinh: về bậc 0, chưa bón (raise 0)', last(5083).result === 0 && bi().stage === 0 && bi().raise === 0);
M[5090]({ uid: raisable.uid, hero_uid: h0.uid }, send); t('5090 tháo: result 0, hero_uid=0', last(5090).result === 0 && bi().hero_uid === 0);
const e2 = berries().filter(b => b.id === 70001 && !b.berry_info[0].hero_uid).slice(0, 2);
M[5081]({ uid_list: e2.map(b => b.uid) }, send); t('5081 phân giải 2 quả thường: result 0', last(5081).result === 0);
// save cũ: raise là số lần bón -> load đổi thành cờ 0/1
{ const BRM = require('./berry'), bag = {}, role = { attr_list: [], lev: 100 }, G = require('./growth');
  const bm = BRM.make({ bag, role, heroOf: () => null, G });
  bm.load({ list: [{ uid: 1000005, id: 70004, stage: 0, star: 1, raise: 7, hero_uid: 0, rows: [{ pos: 1, el: 1, v: 5 }], spent: {} }], next: 1000006, gift: 1 });
  const b = bm.berries[1000005]; t('load save cũ raise=7 -> raise 1, raiseN 7', b.raise === 1 && b.raiseN === 7);
  const d = bm.dump(); t('dump giữ raiseN + gift', d.list[0].raiseN === 7 && d.gift === 1); }

// ===== B6b =====
t('Hộp Phân Bón 10153 trong túi (quà bổ sung giftItems)', bagNum(10153) >= 20);
M[4023]({ item_id: 10153 }, send); t('4023 xem trước hộp: 4 loại phân bón', last(4023).item_list.length === 4);
const f0 = bagNum(10015), b0 = bagNum(10153); M[4025]({ item: { id: 10153, num: 2 }, choose_item_id: 10015, choose_item_num: 1 }, send);
t('4025 chọn phân cam x2 hộp: +8 (4 mỗi hộp), trừ 2 hộp', last(4025).result === 0 && bagNum(10015) === f0 + 8 && bagNum(10153) === b0 - 2);
const ids = Object.keys(FX.PD); t('15 quả có dữ liệu bị động', ids.length === 15);
let miss = 0, n = 0; ids.forEach(id => { for (let s = Math.max(1, FX.PD[id].init_star); s <= 5; s++) { n++; const f = FX.fxOfBerry(+id, s, 1); if (!f.length || (!f[0].trigger && f[0].type !== 'stat')) miss++; } });
t('mọi quả x mọi sao (' + n + ') có hiệu ứng có cấu trúc', miss === 0);
const pear = FX.fxOfBerry(70012, 5, 1)[0]; t('Pear sao 5: HP<20%, xóa+miễn debuff, giảm 35% sát thương 3 hiệp', pear.trigger.type === 'hp_below' && pear.trigger.pct === 20 && pear.effect.dmgReduce === 35 && pear.effect.rounds === 3);
const cheri = FX.fxOfBerry(70013, 4, 1)[0]; t('Cheri sao 4: tử vong, xóa debuff 2 đồng đội ATK cao nhất, +30% ATK', cheri.trigger.type === 'on_death' && cheri.effect.targets === 2 && cheri.effect.atkPct === 30);
const spel = FX.fxOfBerry(70014, 3, 1)[0]; t('Spelon sao 3: HP<12%, +70% bạo, +20% bạo cường', spel.trigger.pct === 12 && spel.effect.crit === 70 && spel.effect.critInt === 20);
t('quả 70001 = +500 HP cố định (stat)', FX.fxOfBerry(70001, 0, 1)[0].stat === 1 && FX.fxOfBerry(70001, 0, 1)[0].value === 500);
const hb = cur(h0.uid); M[5082]({ uid: berries().find(b => b.id === 70013 && !b.berry_info[0].hero_uid).uid, hero_uid: h0.uid }, send);
// battleData qua module (đọc trực tiếp từ handlers: BR gắn trong handlers, kiểm qua đội hình trận)
const fxMine = B.fxOf({ pos: 1 }, 1), fxEnemy = B.fxOf({ pos: 1 }, 2);
t('đội mình: pet vị trí 1 mang quả Cheri -> fx berry_passive on_death trong kho hiệu ứng của trận', fxMine.some(x => x.type === 'berry_passive' && x.berryId === 70013 && x.trigger.type === 'on_death' && x.src === 'berry'));
t('địch không nhận hiệu ứng quả của mình', fxEnemy.length === 0);

// ===== D1a =====
let seed = 12345; const rng = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; B.setRng(rng);
const mk = (o, pos, card) => ({ card: card || 1330315, pos: pos || 1, attr: Object.assign({ 1: 1e9, 2: 1000, 3: 1000, 35: 1000, 36: 1000, 24: 100 }, o) });
// tốc độ thật
{ const mine = [mk({ 24: 90 }, 1), mk({ 24: 150 }, 2), mk({ 24: 120 }, 3)], en = [mk({ 24: 200 }, 1), mk({ 24: 60 }, 2)];
  const s = B.simulate(mine, en); const sp = [90, 150, 120, 200, 60], ord = s.stats.order.map(i => sp[i - 1]);
  t('lượt đi theo tốc độ giảm dần: ' + ord.join(','), ord.every((v, i) => !i || ord[i - 1] >= v)); }
// P vs S: đòn vật lý chịu P.DEF, đặc biệt chịu S.DEF
const PH = { id: 1, mult: 1, spec: false }, SP = { id: 2, mult: 1, spec: true };
const avgDmg = (u, tg, s) => { let sum = 0; for (let i = 0; i < 400; i++) sum += B.strike(B.mkUnit(u, 1, 1), B.mkUnit(tg, 2, 2), s, false).dmg; return sum / 400; };
{ const A = mk({ 2: 5000, 35: 5000 }), T1 = mk({ 3: 100000, 36: 1000 }), T2 = mk({ 3: 1000, 36: 100000 });
  const pT1 = avgDmg(A, T1, PH), sT1 = avgDmg(A, T1, SP), pT2 = avgDmg(A, T2, PH), sT2 = avgDmg(A, T2, SP);
  t('vật lý bị P.DEF chặn, đặc biệt bị S.DEF chặn (' + [pT1, sT1, pT2, sT2].map(Math.round).join('/') + ')', pT1 < sT1 / 3 && sT2 < pT2 / 3); }
// bạo / kháng bạo / Crit INT (tắt baseCrit để đo gọn)
const hit = (u, tg, s, n) => { let c = 0, b = 0, d = 0; for (let i = 0; i < n; i++) { const r = B.strike(B.mkUnit(u, 1, 1), B.mkUnit(tg, 2, 2), s, false); if (r.crit) c++; if (r.block) b++; d += r.dmg; } return { crit: c / n, block: b / n, dmg: d / n }; };
B.CFG.baseCrit = 0;
{ const r0 = hit(mk({}), mk({}), PH, 4000), r1 = hit(mk({ 4: 5000 }), mk({}), PH, 4000), r2 = hit(mk({ 4: 5000 }), mk({ 5: 5000 }), PH, 4000), r3 = hit(mk({ 4: 10000, 6: 5000 }), mk({}), PH, 2000), r4 = hit(mk({ 4: 10000 }), mk({}), PH, 2000);
  t('tỉ lệ bạo 0 / 50% / 50% vs kháng 50% (' + [r0.crit, r1.crit, r2.crit].map(x => x.toFixed(2)).join('/') + ')', r0.crit === 0 && Math.abs(r1.crit - 0.5) < 0.05 && r2.crit === 0);
  t('Crit INT +50% làm đòn bạo mạnh hơn ~' + (r3.dmg / r4.dmg).toFixed(2) + 'x (kỳ vọng 2.0/1.5 = 1.33)', Math.abs(r3.dmg / r4.dmg - 2 / 1.5) < 0.1); }
// đỡ + Block INT + phá giáp
{ const r0 = hit(mk({}), mk({ 7: 5000 }), PH, 4000), r1 = hit(mk({ 9: 3000 }), mk({ 7: 5000 }), PH, 4000), r2 = hit(mk({}), mk({ 7: 10000, 8: 2000 }), PH, 3000), base = hit(mk({}), mk({}), PH, 3000);
  t('đỡ 50% (' + r0.block.toFixed(2) + '), phá giáp 30% -> còn 20% (' + r1.block.toFixed(2) + ')', Math.abs(r0.block - 0.5) < 0.05 && Math.abs(r1.block - 0.2) < 0.04);
  t('đỡ (chặn tối đa 75%) giảm ' + (1 - r2.dmg / base.dmg).toFixed(2) + ' sát thương so với không đỡ', r2.dmg < base.dmg * 0.85); }
// tăng/giảm sát thương
{ const base = hit(mk({}), mk({}), PH, 3000), up = hit(mk({ 10: 5000 }), mk({}), PH, 3000), dn = hit(mk({}), mk({ 14: 5000 }), PH, 3000), pb = hit(mk({ 38: 5000 }), mk({}), SP, 3000), pb2 = hit(mk({ 38: 5000 }), mk({}), PH, 3000);
  t('DMG Boost +50% ≈ x1.5 (' + (up.dmg / base.dmg).toFixed(2) + '), DMG RDCT 50% ≈ x0.5 (' + (dn.dmg / base.dmg).toFixed(2) + ')', Math.abs(up.dmg / base.dmg - 1.5) < 0.1 && Math.abs(dn.dmg / base.dmg - 0.5) < 0.08);
  t('tăng sát thương VẬT LÝ chỉ có tác dụng với đòn vật lý', pb2.dmg > base.dmg * 1.35 && Math.abs(pb.dmg / base.dmg - 1) < 0.1); }
// hút máu
{ B.CFG.baseCrit = 1000; seed = 777; const A = mk({ 1: 1e6, 2: 2000, 29: 2000 }, 1), E = mk({ 1: 1e9, 3: 100 }, 1);
  const s = B.simulate([A], [E]); t('hút máu 20% có hồi máu (hồi ' + s.stats.lifesteal + ')', s.stats.lifesteal > 0 || s.units[0].hp === s.units[0].hpMax); }
// trần 15 hiệp
{ const s = B.simulate([mk({ 1: 1e12, 2: 1, 35: 1 })], [mk({ 1: 1e12, 2: 1, 35: 1 })]); t('trận không phân thắng bại dừng đúng 15 hiệp (được ' + s.rounds + '), thua (hết hiệp bot còn)', s.rounds === 15 && s.win === false); }
// quả thường +500 HP / +100 ATK vào trận qua registerFx
{ B.registerFx('thu', (m, camp) => camp === 1 ? [{ type: 'stat', stat: 1, value: 500 }, { type: 'stat', stat: 2, value: 100 }, { type: 'berry_passive', trigger: { type: 'on_death' }, effect: {} }] : []);
  const s = B.simulate([mk({ 1: 1000, 2: 50 })], [mk({ 1: 1000 })]); const u = s.units[0], e = s.units[1];
  t('fx stat cộng HP +500 / ATK +100 cho đội mình (' + u.hpMax + '/' + u.atk + '), địch không', u.hpMax === 1500 && u.atk === 150 && e.hpMax === 1000 && u.fx.filter(x => x.src === 'thu').length === 3);
  B.registerFx('thu', () => []); }
// 10 trận liền qua handler thật: 10002 -> script mã hóa được
B.setRng(null); {
  let bad = 0; const maxR = [];
  for (let i = 0; i < 10; i++) { out.length = 0; M[10002]({ dun_id: 100100, battle_type: 1 }, send); const o = out.find(x => x[0] === 10002)[1], bt = o.battle_result_1.battles[0];
    maxR.push(bt.big_rounds.length); if (!(bt.big_rounds.length <= 15 && bt.actors.length === 12 && [1, 2].includes(o.battle_result_1.result))) bad++;
    JSON.stringify(o); M[15010]({ battle_id: o.battle_result_1.battle_id }, send); }
  t('10 trận liên tiếp qua handler 10002: không lỗi, hiệp ≤ 15 (' + maxR.join(',') + ')', bad === 0); }

try { fs.unlinkSync(process.env.TTG_SAVE); } catch (e) { }
console.log(ok ? 'KẾT QUẢ: TẤT CẢ ĐẠT' : 'CÓ LỖI'); setTimeout(() => process.exit(ok ? 0 : 1), 700);
