// Test B5 (đơn vị): chỉ số tiềm lực theo đội hình (cùng phe / cùng nghề), tối đa N lần, loại theo số bạn còn sống không cộng ngoài trận. node test_b5_unit.js
const PT = require('./potential_tables.json'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('LỖI:', m); } else console.log('ok  :', m); };
const PM = require('./potential'); const mk = (uid, hero_id) => ({ uid, hero_id, ref: { 1: 100000, 2: 10000, 35: 10000 }, talent_list: [], attr: [] });
const eli = Object.keys(PT.skill).filter(h => PT.hero[h].potential >= 15).map(Number), hid = eli[0], H0 = PT.hero[hid];
const same = Object.keys(PT.hero).filter(x => PT.hero[x].race === H0.race && +x !== hid).map(Number), other = Object.keys(PT.hero).filter(x => PT.hero[x].race !== H0.race).map(Number);
const all = [mk(1, hid), mk(2, same[0]), mk(3, same[1]), mk(4, same[2]), mk(5, other[0])]; let lineup = all.map((h, i) => ({ uid: h.uid, pos: i + 1 }));
const G = { setSrc: (h, n, m) => { h.src = h.src || {}; if (m) h.src[n] = m; else delete h.src[n]; }, recalc() {} };
const P = PM.make({ bag: {}, role: { attr_list: [] }, heroOf: u => all.find(h => h.uid === u), G, heroes: () => all, lineup: () => lineup, starOf: () => 15 });
const me = all[0];
// tìm dòng camp (HP%/ATK%) ở cấp 1 của pet
const find = cond => { for (const c of Object.keys(PT.skill[hid])) for (const i of Object.keys(PT.skill[hid][c])) { const sk = PT.skill[hid][c][i]['1'], fx = PT.fx[sk]; if (fx && fx.cond === cond) return { c: +c, i: +i, fx }; } };
const camp = find('camp'), car = find('career'), alive = find('alive_lt') || find('alive_ge'), always = find('always');
console.log('  pet', hid, 'race', H0.race, 'career', H0.career, '| camp', camp && JSON.stringify(camp.fx.st), 'max', camp && camp.fx.max);
me.talent_list = [{ class: camp.c, index: camp.i, lv: 1 }]; P.apply(me);
const v3 = JSON.stringify(P.stats(me)); const once = camp.fx.st[0][1];
ok(Object.keys(P.stats(me)).length > 0, 'cùng phe: có 3 đồng đội cùng phe -> có cộng ' + v3);
lineup = lineup.filter(l => l.uid !== 3 && l.uid !== 4); const v1 = P.stats(me);
lineup = all.map((h, i) => ({ uid: h.uid, pos: i + 1 })); const vAll = P.stats(me);
const k = Object.keys(v1)[0]; ok(v1[k] * camp.fx.max === vAll[k] || v1[k] * 2 >= vAll[k], 'cùng phe: tối đa ' + camp.fx.max + ' lần (1 bạn=' + v1[k] + ', 3 bạn=' + vAll[k] + ')');
lineup = []; ok(Object.keys(P.stats(me)).length === 0, 'pet không ở trong đội hình -> không cộng loại cần đội hình');
if (always) { me.talent_list = [{ class: always.c, index: always.i, lv: 1 }]; lineup = []; ok(Object.keys(P.stats(me)).length > 0, 'loại "trong trận" cộng thẳng dù ngoài đội hình: ' + JSON.stringify(P.stats(me))); }
if (alive) { me.talent_list = [{ class: alive.c, index: alive.i, lv: 1 }]; lineup = all.map((h, i) => ({ uid: h.uid, pos: i + 1 })); ok(Object.keys(P.stats(me)).length === 0 && P.battleData(me).length === 1, 'loại theo số bạn còn sống: không cộng sẵn, nằm trong battleData cho D2'); }
const dm = P.dump(); me.talent_list = []; P.load(dm); ok(me.talent_list.length === 1, 'dump/load giữ talent_list');
console.log(bad ? '\n' + bad + ' LỖI' : '\nĐƠN VỊ ĐẠT'); process.exit(bad ? 1 : 0);
