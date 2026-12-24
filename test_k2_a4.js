// Test A4 qua handlers thật: mặc ngọc tự động + mở tầng tiềm lực + mặc quả -> kho hiệu ứng trận của pet có đủ nguồn. node test_k2_a4.js
process.env.TTG_SAVE = require('os').tmpdir() + '/ttg_k2a4_' + process.pid + '.json';
const M = require('./handlers.js'), B = require('./battle'), A4 = require('./battle_data');
const out = [], send = (i, o) => out.push([i, o]); M[3004]({}, send, 'x');
let ok = true; const t = (n, c, e) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + n + (e !== undefined ? ' (' + e + ')' : '')); if (!c) ok = false; };
const heroes = out.find(x => x[0] === 5001)[1].hero_list.filter(h => h.attr.length), h0 = heroes[0];
const ln = out.filter(x => x[0] === 5015).pop()[1].camp_group_list[0].hero_list, pos = ln.find(l => l.uid === h0.uid).pos;
M[5133]({ hero_uid: h0.uid }, send); M[5136]({ hero_uid: h0.uid, orb_suit_choose: [] }, send);
const bag = (M[4021]({}, send), out.filter(x => x[0] === 4021).pop()[1].bag_list), berry = bag.find(x => (x.berry_info||[]).length && x.id === 70001);
M[5082]({ uid: berry.uid, hero_uid: h0.uid }, send);
for (const c of [1, 2, 3]) M[5191]({ hero_uid: h0.uid, class: c, index: 1 }, send);
{ const hh = out.flatMap(x => (x[1] && x[1].hero_list) || []).filter(h => h.uid === h0.uid).pop(); console.log('  ngoc dang mac:', ((hh && hh.hero_orb_list) || []).reduce((a, s2) => a + s2.uid_list.filter(Boolean).length, 0), '| bo ngoc:', ((hh && hh.hero_orb_suit_list) || []).length, '| tang tiem luc:', ((hh && hh.talent_list) || []).length); }
const names = A4.names(); t('A4 đã đăng ký đủ 3 nguồn: ' + names.join(','), ['berry', 'orb', 'potential'].every(n => names.includes(n)));
const fx = B.fxOf({ pos }, 1); const by = {}; fx.forEach(x => { by[x.src] = (by[x.src] || 0) + 1; });
console.log('  kho hiệu ứng pet đầu đội (pos ' + pos + '):', JSON.stringify(by), '| types:', [...new Set(fx.map(x => x.type))].join(','));
t('kho có hiệu ứng quả (stat +500 HP)', fx.some(x => x.src === 'berry' && x.type === 'stat' && x.stat === 1 && x.value === 500));
t('mọi mục có src/type/hero_uid', fx.every(x => x.src && x.type && x.hero_uid === h0.uid));
t('địch không nhận hiệu ứng của đội mình', B.fxOf({ pos }, 2).length === 0);
const d = A4.dump(ln, uid => { const l = out.flatMap(x => (x[1] && x[1].hero_list) || []).filter(h => h.uid === uid); return l[l.length - 1]; }); t('A4.dump(đội) liệt kê từng pet', d.length === ln.length);
const r = M[10002]({ dun_id: 100100, battle_type: 1 }, send); t('đánh ải thật qua handler sau khi gắn đủ nguồn', out.filter(x => x[0] === 10002).length === 1);
process.exit(ok ? 0 : 1);
