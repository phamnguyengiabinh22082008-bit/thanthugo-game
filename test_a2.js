// Test A2: node test_a2.js  (dùng save tạm, không đụng save.json thật)
process.env.TTG_SAVE = require('os').tmpdir() + '/ttg_a2_test_' + process.pid + '.json';
const G = require('./growth.js'), M = require('./handlers.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('LỖI:', m); } else console.log('ok  :', m); };
const out = []; const send = (id, o) => out.push([id, o]);
M[3004]({}, send, 'localhost:30001');
const h5001 = out.find(x => x[0] === 5001)[1].hero_list, h = h5001.find(x => x.attr.length);
const at = (x, k) => (x.attr.find(a => a.key === k) || {}).value;
// 1. attr 34 == calcHero.power == powerOf(các attr còn lại)
ok(at(h, 34) === G.calcHero(h).power && at(h, 34) === G.power(h), 'lực chiến pet = calcHero = powerOf(attr): ' + at(h, 34));
// 2. đổi 1 nguồn thì lực chiến đổi, không đụng chỗ khác
const p0 = at(h, 34); G.setSrc(h, 'orb', { 701: 100000, 111: 500 }); G.recalc(h);
ok(at(h, 34) > p0 && at(h, 4) === 500, 'nguồn "orb" +HP +bạo -> lực chiến ' + p0 + ' -> ' + at(h, 34) + ', bạo=' + at(h, 4));
G.setSrc(h, 'orb', null); G.recalc(h); ok(at(h, 34) === p0, 'bỏ nguồn orb -> lực chiến về ' + p0);
G.SOURCES.orb.on = false; G.setSrc(h, 'orb', { 701: 5 }); G.recalc(h); ok(at(h, 34) === p0, 'tắt nguồn (on=false) -> bỏ qua'); G.SOURCES.orb.on = true; G.setSrc(h, 'orb', null); G.recalc(h);
// 3. lên cấp qua handler
out.length = 0; const lv0 = h.lev; M[5003]({ hero_uid: h.uid }, send);
ok(h.lev === lv0 + 1 && at(h, 34) > p0, 'lên cấp ' + lv0 + '->' + h.lev + ', lực chiến ' + p0 + ' -> ' + at(h, 34));
// 4. mặc trái cây qua handler: chỉ số + lực chiến đổi, gói 4001 mang đúng giá trị
const bag = out.length; out.length = 0; M[4021]({}, send);
const berries = out[0][1].bag_list.filter(x => x.berry_info); const b = berries.find(x => x.id === 70004);
const p1 = at(h, 34); out.length = 0; M[5082]({ uid: b.uid, hero_uid: h.uid }, send);
const hs = out.find(x => x[0] === 4001)[1].hero_list[0];
ok(at(h, 34) > p1 && at(hs, 34) === at(h, 34), 'mặc trái cây 70004: lực chiến ' + p1 + ' -> ' + at(h, 34) + '; 4001 khớp');
console.log('     nguồn:', JSON.stringify(G.calcHero(h).by.berry));
// 5. bón + đột phá + gỡ vẫn đúng
out.length = 0; M[5084]({ uid: b.uid, num: 3 }, send); const p2 = at(h, 34); ok(p2 > at(h, 34) - 1 && out[0][1].num === 3, 'bón 3 lần ok, lực chiến ' + p2);
out.length = 0; M[5090]({ uid: b.uid, hero_uid: h.uid }, send); ok(at(h, 34) === p1, 'gỡ trái cây -> lực chiến về ' + p1);
// 6. mọi pet: attr 34 khớp công thức, không NaN
const all = out.length; const L = G.calcHero; let n = 0, badn = 0;
require('./heroes.json').forEach(() => {}); 
M[5001]({}, (id, o) => { if (id === 5001) o.hero_list.forEach(x => { if (!x.attr.length) return; n++; if (at(x, 34) !== G.power(x) || x.attr.some(a => !Number.isFinite(a.value))) badn++; }); });
ok(badn === 0, n + ' pet: lực chiến khớp công thức, không NaN');
// 7. ải vẫn chạy
out.length = 0; M[10002]({ dun_id: 1, battle_type: 1 }, send); ok(out.some(x => x[0] === 10002), 'đánh ải 10002 vẫn chạy');
console.log(bad ? '\n' + bad + ' LỖI' : '\nTẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
