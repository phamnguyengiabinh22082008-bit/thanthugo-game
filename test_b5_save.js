// Test lưu/nạp tiềm lực: node test_b5_save.js (2 tiến trình liên tiếp với save tạm)
const cp = require('child_process'), os = require('os');
const SAVE = os.tmpdir() + '/ttg_b5s_' + process.pid + '.json', PT = require('./potential_tables.json');
const run = (mode, extra) => cp.execFileSync('node', [__filename, mode].concat(extra || []), { env: Object.assign({}, process.env, { TTG_SAVE: SAVE }) }).toString().trim().split('\n').pop();
if (process.argv[2] === 'A') {
  const M = require('./handlers.js'), out = [], send = (i, o) => out.push([i, o]); M[3004]({}, send, 'x');
  const h = out.find(x => x[0] === 5001)[1].hero_list.find(x => x.attr.length && PT.skill[x.hero_id] && PT.hero[x.hero_id].potential >= 15);
  [1, 2, 3].forEach(c => M[5191]({ hero_uid: h.uid, class: c, index: 2 }, send)); M[5193]({ hero_uid: h.uid, class: 2 }, send);
  const hh = out.filter(x => x[0] === 4001).pop()[1].hero_list.find(x => x.uid === h.uid);
  console.log(JSON.stringify({ uid: h.uid, tl: hh.talent_list, power: hh.attr.find(a => a.key === 34).value })); setTimeout(() => process.exit(0), 800);
} else if (process.argv[2] === 'B') {
  const M = require('./handlers.js'), out = [], send = (i, o) => out.push([i, o]); M[3004]({}, send, 'x');
  const h = out.find(x => x[0] === 5001)[1].hero_list.find(x => x.uid === +process.argv[3]), bag = out.find(x => x[0] === 4021)[1].bag_list;
  console.log(JSON.stringify({ tl: h.talent_list, power: h.attr.find(a => a.key === 34).value, money: (bag.find(x => x.id === 10056) || {}).num })); process.exit(0);
} else {
  const a = JSON.parse(run('A')), b = JSON.parse(run('B', [a.uid])); console.log('A:', JSON.stringify(a)); console.log('B:', JSON.stringify(b));
  const same = JSON.stringify(a.tl) === JSON.stringify(b.tl) && a.power === b.power && a.tl.length === 3 && a.tl.find(t => t.class === 2).lv === 2;
  console.log(same ? 'ok  : tắt/mở server: 3 tầng, tầng 2 Lv.2, lực chiến ' + b.power + ' nạp lại đúng, 10056 còn ' + b.money : 'LỖI: không khớp'); process.exit(same ? 0 : 1);
}
