// Test lưu/nạp ngọc: node test_b3_save.js  (chạy 2 tiến trình liên tiếp với save tạm)
const cp = require('child_process'), os = require('os'), fs = require('fs');
const SAVE = os.tmpdir() + '/ttg_b3s_' + process.pid + '.json';
if (process.argv[2] === 'A') {
  process.env.TTG_SAVE = process.env.TTG_SAVE || SAVE; const M = require('./handlers.js'), T = require('./orb').T; const out = []; const send = (i, o) => out.push([i, o]);
  M[3004]({}, send, 'x'); const hs = out.find(x => x[0] === 5001)[1].hero_list, h = hs.find(x => x.attr.length && T.pos[x.hero_id]);
  M[5133]({ hero_uid: h.uid }, send); const o = out.filter(x => x[0] === 4001).pop()[1];
  const orbId = h.hero_orb_list[0].uid_list[0]; const lv = out.find(x => x[0] === 4001); 
  console.log(JSON.stringify({ uid: h.uid, list: h.hero_orb_list, power: h.attr.find(a => a.key === 34).value, suits: h.hero_orb_suit_list }));
  setTimeout(() => process.exit(0), 700);
} else if (process.argv[2] === 'B') {
  process.env.TTG_SAVE = process.argv[3]; const M = require('./handlers.js'); const out = []; const send = (i, o) => out.push([i, o]);
  M[3004]({}, send, 'x'); const h = out.find(x => x[0] === 5001)[1].hero_list.find(x => x.uid === +process.argv[4]);
  const bag = out.find(x => x[0] === 4021)[1].bag_list.filter(x => x.orb_info && x.orb_info.length);
  console.log(JSON.stringify({ list: h.hero_orb_list, power: h.attr.find(a => a.key === 34).value, suits: h.hero_orb_suit_list, nOrb: bag.length, worn: bag.filter(x => x.orb_info[0].hero_uid).length }));
  process.exit(0);
} else {
  const f = os.tmpdir() + '/ttg_b3s_x_' + process.pid + '.json';
  const run = (a, extra) => cp.execFileSync('node', [__filename, a].concat(extra || []), { env: Object.assign({}, process.env, { TTG_SAVE: f }) }).toString().trim().split('\n').pop();
  // A dùng TTG_SAVE của chính nó; ép dùng chung file
  fs.writeFileSync(__dirname + '/.t', '');
  const a = cp.execFileSync('node', ['-e', `process.env.TTG_SAVE=${JSON.stringify(f)};process.argv[2]='A';require(${JSON.stringify(__filename)})`]).toString().trim().split('\n').pop();
  const A = JSON.parse(a); console.log('A:', a.slice(0, 160));
  const b = cp.execFileSync('node', [__filename, 'B', f, A.uid]).toString().trim().split('\n').pop(); const B = JSON.parse(b); console.log('B:', b.slice(0, 160));
  const same = JSON.stringify(A.list) === JSON.stringify(B.list) && A.power === B.power && JSON.stringify(A.suits) === JSON.stringify(B.suits);
  console.log(same ? 'ok  : tắt/mở server: ngọc đã mặc, bộ, lực chiến nạp lại đúng (' + B.nOrb + ' ngọc, ' + B.worn + ' đang mặc)' : 'LỖI: khác nhau'); fs.unlinkSync(__dirname + '/.t'); process.exit(same ? 0 : 1);
}
