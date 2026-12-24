// Test B1: node test_b1.js  (dùng save tạm, không đụng save.json thật). Gọi handlers.js thật, không cần client.
const cp = require('child_process'), os = require('os'), fs = require('fs');
const P2 = process.argv[2] === 'phase2', SV = P2 ? process.env.TTG_SAVE : os.tmpdir() + '/ttg_b1_test_' + process.pid + '.json'; if (!P2) try { fs.unlinkSync(SV); } catch (e) {}
if (process.argv[2] === 'phase2') {   // nạp lại save
  process.env.TTG_SAVE = SV; process.env.TTG_DEMOTE = '3';
  const M = require('./handlers.js'), out = []; M[3004]({}, (i, o) => out.push([i, o]), 'x');
  const hl = out.find(x => x[0] === 5001)[1].hero_list, bag = out.filter(x => x[0] === 4021).pop()[1].bag_list;
  const st = JSON.parse(fs.readFileSync(SV, 'utf8'));
  const exp = JSON.parse(process.argv[3]);
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('LỖI:', m); } else console.log('ok  :', m); };
  ok(hl.length === exp.n, 'nạp lại: số pet ' + hl.length + ' = ' + exp.n);
  ok(hl.some(x => x.uid === exp.up && x.card_id === exp.card), 'nạp lại: pet ' + exp.up + ' còn thẻ ' + exp.card);
  ok(!hl.some(x => exp.gone.includes(x.uid)), 'nạp lại: pet nguyên liệu vẫn mất');
  ok((st.bag['40033'] || 0) === exp.chip, 'nạp lại: mảnh 40033 = ' + exp.chip);
  process.exit(bad ? 1 : 0);
}
process.env.TTG_SAVE = SV; process.env.TTG_DEMOTE = '3';
const S = require('./star.js'), G = require('./growth.js'), M = require('./handlers.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('LỖI:', m); } else console.log('ok  :', m); };
let out = []; const send = (i, o) => out.push([i, o]); const last = id => out.filter(x => x[0] === id).pop();
const at = (x, k) => (x.attr.find(a => a.key === k) || {}).value;
M[3004]({}, send, 'x');
const live = () => { out = []; M[5001]({}, send); return last(5001)[1].hero_list; };
let hl = live();
// 1. Nâng sao: tìm pet có thể thỏa nguyên liệu bằng các pet khác đang có
function plan(x, all) { const row = S.T.cards[x.card_id]; if (!row || !row[4]) return null; const used = [];
  for (const [hid, st, race, num] of row[5].slice().sort((a, b) => (a[0] === 0) - (b[0] === 0))) { let n = 0;
    for (const y of all) { if (n >= num) break; if (y.uid === x.uid || used.includes(y.uid) || y.lock) continue; const c = S.T.cards[y.card_id] || [0];
      if (hid && y.hero_id !== hid) continue; if (st && c[0] !== st) continue; if (!hid && race && (S.T.heroes[y.hero_id] || {}).race !== race) continue; used.push(y.uid); n++; }
    if (n < num) return null; } return used; }
// tạo thêm pet trùng bằng gacha miễn phí (hộp 1) cho đến khi có pet thỏa nguyên liệu
for (let i = 0; i < 60; i++) { out = []; M[4332]({ chest_type: 1, type: 1, num_type: 2 }, send); }
hl = live();
const lineupUids = new Set(); out = []; M[5015]({ lineup_type: 0 }, send); (last(5015)[1].camp_group_list[0].hero_list || []).forEach(l => lineupUids.add(l.uid));
const N0 = hl.length; const cand = hl.filter(x => x.attr.length && !lineupUids.has(x.uid)); let X = null, mats = null;
for (const x of cand) { const p = plan(x, cand); if (p && p.length) { X = x; mats = p; break; } }
ok(!!X, 'tìm được pet nâng sao thỏa nguyên liệu: ' + (X ? 'uid ' + X.uid + ' hero ' + X.hero_id + ' thẻ ' + X.card_id + ' (' + S.starOfCard(X.card_id) + ' sao) cần ' + mats.length + ' pet' : 'không'));
let upResult = null;
if (X) {
  const p0 = at(X, 34), c0 = X.card_id, row = S.T.cards[c0];
  out = []; M[5005]({ hero_uid: X.uid, cost_hero_uid: [] }, send); ok(last(5005)[1].result === 2, 'thiếu nguyên liệu -> result 2 (không nâng)');
  out = []; M[5005]({ hero_uid: X.uid, cost_hero_uid: [X.uid] }, send); ok(last(5005)[1].result === 2, 'dùng chính nó làm nguyên liệu -> result 2');
  const lockU = mats[0]; M[5007]({ hero_uid: lockU, lock: 1 }, send); out = []; M[5005]({ hero_uid: X.uid, cost_hero_uid: mats }, send); ok(last(5005)[1].result === 2, 'nguyên liệu bị khóa -> result 2'); M[5007]({ hero_uid: lockU, lock: 0 }, send);
  out = []; M[5005]({ hero_uid: X.uid, cost_hero_uid: mats }, send);
  ok(last(5005)[1].result === 0, 'nâng sao đúng nguyên liệu -> result 0');
  const push = last(4001)[1]; ok(push.hero_list[0].card_id === row[4] && S.starOfCard(row[4]) === S.starOfCard(c0) + 1, 'thẻ ' + c0 + ' -> ' + row[4] + ' (' + S.starOfCard(c0) + ' -> ' + S.starOfCard(row[4]) + ' sao)');
  ok(JSON.stringify(push.del_hero_list.slice().sort()) === JSON.stringify(mats.slice().sort()), 'pet nguyên liệu bị trừ: ' + mats.join(','));
  hl = live(); ok(!hl.some(y => mats.includes(y.uid)) && hl.length === N0 - mats.length, 'tải lại 5001: pet nguyên liệu mất thật, còn ' + hl.length);
  const X2 = hl.find(y => y.uid === X.uid); ok(at(X2, 34) !== p0, 'lực chiến đổi ' + p0 + ' -> ' + at(X2, 34) + ' và = calcHero: ' + (at(X2, 34) === G.calcHero(X2).power));
  upResult = { up: X.uid, card: X2.card_id, gone: mats, n: hl.length };
  // chuỗi 15 sao: nâng liên tục bằng 5006 với chế độ thử (strict=false) không cần — kiểm pet ở 15 sao không nâng được nữa
  const top = hl.find(y => S.starOfCard(y.card_id) === 15); if (top) { out = []; M[5005]({ hero_uid: top.uid, cost_hero_uid: [] }, send); ok(last(5005)[1].result === 1, 'pet 15 sao -> result 1 (hết nấc)'); }
}
// 2. 5006 hàng loạt (không đủ nguyên liệu -> result 2, không đụng pet)
{ const t = hl.find(y => S.T.cards[y.card_id] && S.T.cards[y.card_id][4]); out = []; M[5006]({ cost_list: [{ hero_uid: t.uid, cost_hero_uid: [] }] }, send); ok(last(5006)[1].result === 2 && live().length === upResult.n, '5006 thiếu nguyên liệu -> result 2, không mất pet'); }
// 3. Ghép mảnh riêng: hero 133 (mảnh 40033 ×100, cần 50)
{ out = []; M[4028]({ item_id: 40033, target_num: 1 }, send); const r = last(4028)[1];
  ok(r.result === 0 && r.item.length === 1 && r.item[0].type === 2, 'ghép mảnh 40033 -> 1 pet, thẻ ' + (r.item[0] || {}).id);
  const nb = last(4001)[1]; ok(nb.item_list[0].num === 50 && nb.hero_list[0].lev === 1, 'trừ 50 mảnh (còn ' + nb.item_list[0].num + '), pet mới Lv.1');
  out = []; M[4028]({ item_id: 40033, target_num: 1 }, send); ok(last(4028)[1].result === 0, 'ghép lần 2');
  out = []; M[4028]({ item_id: 40033, target_num: 1 }, send); ok(last(4028)[1].result === 1, 'hết mảnh -> result 1');
  out = []; M[4028]({ item_id: 99999, target_num: 1 }, send); ok(last(4028)[1].result === 2, 'item lạ -> result 2'); }
// 4. Mảnh 5 sao theo hệ: 10143 (hệ nước) ×100
{ out = []; M[4028]({ item_id: 10143, target_num: 1 }, send); const r = last(4028)[1]; const card = (r.item[0] || {}).id;
  ok(r.result === 0 && S.starOfCard(card) === 5 && (S.T.heroes[S.T.cards[card][3]] || {}).race === 1, 'mảnh 5 sao nước -> pet hệ nước ' + S.starOfCard(card) + ' sao (thẻ ' + card + ')'); }
// 5. Hộp pet: 10305 (5 cấp, chọn 1) và xem trước
{ out = []; M[4023]({ item_id: 10305 }, send); ok(last(4023)[1].item_list.length === 15, 'xem trước hộp 10305: ' + last(4023)[1].item_list.length + ' món');
  out = []; M[4025]({ item: { id: 10305, num: 1 }, choose_item_id: 40050, choose_item_num: 1 }, send); const r = last(4025)[1];
  ok(r.result === 0 && r.item[0].id === 40050 && r.item[0].num === 8, 'mở hộp chọn 40050 -> x8 mảnh');
  ok(out.some(x => x[0] === 4001 && (x[1].item_list || []).some(i => i.id === 10305 && i.num === 2)), 'trừ 1 hộp (còn 2)'); ok(out.some(x => x[0] === 4001 && (x[1].item_list || []).some(i => i.id === 40050 && i.num >= 8)), 'mảnh 40050 vào túi');
  out = []; M[4025]({ item: { id: 10305, num: 1 }, choose_item_id: 12345, choose_item_num: 1 }, send); ok(last(4025)[1].result === 2, 'chọn món ngoài hộp -> result 2');
  out = []; M[4025]({ item: { id: 10402, num: 9 }, choose_item_id: 40057, choose_item_num: 1 }, send); ok(last(4025)[1].result === 1, 'không đủ hộp -> result 1'); }
// 6. Đánh ải vẫn chạy
{ out = []; M[10002]({ dun_id: 0, battle_type: 1 }, send); ok(out.some(x => x[0] === 10002), 'ải 10002 vẫn chạy'); }
// 7. Lưu + nạp lại (tiến trình mới)
const nPets = live().length, nchip = JSON.parse(JSON.stringify(live())) && null;
setTimeout(() => { process.once('exit', () => {}); const st = require('./save.js'); }, 0);
process.on('exit', () => {
  if (bad) { console.log('\nKẾT QUẢ: CÓ', bad, 'LỖI'); return; }
  const exp = Object.assign({}, upResult, { n: nPets, chip: 0 });
  const bagv = JSON.parse(fs.readFileSync(SV, 'utf8')).bag; exp.chip = bagv['40033'] || 0;
  const r = cp.spawnSync(process.execPath, [__filename, 'phase2', JSON.stringify(exp)], { env: Object.assign({}, process.env, { TTG_SAVE: SV }), encoding: 'utf8' });
  console.log(r.stdout.split('\n').filter(l => /^(ok|LỖI)/.test(l)).join('\n')); if (r.status) console.log((r.stderr||'').slice(0,600)); console.log(r.status === 0 ? '\nKẾT QUẢ: TẤT CẢ ĐẠT' : '\nKẾT QUẢ: LỖI Ở PHA NẠP LẠI');
  try { fs.unlinkSync(SV); } catch (e) {}
});
setTimeout(() => process.exit(0), 900);
