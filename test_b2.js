// Test B2 (tiến hóa E1→E3): node test_b2.js  (save tạm, không đụng save.json thật)
const cp = require('child_process'), os = require('os'), fs = require('fs');
const mode = process.argv[2], SV = process.env.TTG_SAVE || (os.tmpdir() + '/ttg_b2_' + process.pid + '.json');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('LỖI:', m); } else console.log('ok  :', m); };
const sh = (cmd, env) => cp.execFileSync('node', [__filename].concat(cmd), { env: Object.assign({}, process.env, { TTG_SAVE: SV, TTG_EVO_FREE: '1' }, env) }).toString().trim().split('\n');
if (!mode) {
  try { fs.unlinkSync(SV); } catch (e) {}
  const r1 = sh(['chain'], { TTG_DEMOTE: '12' }), r2 = sh(['flow']), r3 = sh(['reload', fs.existsSync(SV) ? 'x' : 'x']);
  [r1, r2, r3].forEach(r => r.forEach(l => { console.log(l); if (l.startsWith('LỖI')) bad++; }));
  console.log(bad ? '\nKẾT QUẢ: CÓ ' + bad + ' LỖI' : '\nKẾT QUẢ: TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
}
process.env.TTG_SAVE = SV;
const EVO = require('./evo.js'), G = require('./growth.js'), B = require('./battle.js'), S = require('./star.js'), M = require('./handlers.js');
const TB = EVO.TB; let out = [], send = (i, o) => out.push([i, o]); const last = id => out.filter(x => x[0] === id).pop();
const at = (x, k) => (x.attr.find(a => a.key === k) || {}).value;
const live = () => { out = []; M[5001]({}, send); return last(5001)[1].hero_list; };
M[3004]({}, send, 'x');
const skillFam = c => ((B.TB.cards[c] || [0, [0]])[1][0] / 1000 | 0);          // 101,102,103…
if (mode === 'chain') {
  // Mọi pet trong game: hạ về thẻ đầu chuỗi (DEMOTE=12), tiến hóa liên tục (free) tới thẻ cuối; E không giảm, đúng chuỗi, lực chiến tăng
  const all = live().filter(h => h.attr.length); let hl = all.filter(h => G.chainOf(h).length > 1), nOk = 0, nE = { 1: 0, 2: 0, 3: 0 }, fixed = 0, badChain = [];
  hl.forEach(h => {
    const ch = G.chainOf(h); let steps = 0, prevP = at(h, 34), prevE = EVO.eOf(h.card_id), mono = true, start = h.card_id;
    for (let i = 0; i < 20; i++) {
      out = []; M[5005]({ hero_uid: h.uid, cost_hero_uid: [] }, send); const r = last(5005)[1].result; if (r !== 0) { if (r !== 1) badChain.push(h.hero_id + ' mã ' + r + ' ở thẻ ' + h.card_id); break; }
      const x = last(4001)[1].hero_list[0], e = EVO.eOf(x.card_id); h = x; steps++;
      if (e < prevE || at(x, 34) <= prevP) mono = false; prevE = e; prevP = at(x, 34);
    }
    if (h.card_id === ch[ch.length - 1] && steps === ch.length - 1 - ch.indexOf(start) && mono) { nOk++; nE[EVO.eOf(h.card_id)]++; } else badChain.push(h.hero_id + ' dừng ở ' + h.card_id + ' sau ' + steps + ' bước (cần ' + ch[ch.length - 1] + ')');
  });
  ok(badChain.length === 0, hl.length + ' pet: tiến hóa hết chuỗi tới thẻ cuối, E không giảm, lực chiến tăng mỗi nấc' + (badChain.length ? ' — hỏng: ' + badChain.slice(0, 5).join(' | ') : ''));
  ok(nE[3] >= 84 && hl.length === all.length - 6, '6 pet hero 301–306 không có chuỗi thẻ trong bảng trận (APK thiếu hình, chuyển E2) nên bỏ qua; số pet kết thúc ở E3: ' + nE[3] + ', E2: ' + nE[2] + ', E1: ' + nE[1]);
  ok(EVO.patched.length > 0, 'đã nối ' + EVO.patched.length + ' thẻ bị đứt chuỗi (hero 101–116, 123–126)');
  const h112 = hl.find(h => h.hero_id === 112), h123 = hl.find(h => h.hero_id === 123), h104 = hl.find(h => h.hero_id === 104);
  ok(h112 && live().find(x => x.uid === h112.uid).card_id === 1120307, 'hero 112 (chuỗi 5 thẻ, trước đây kẹt ở sao 5): tới 1120307 = E3 sao 7');
  ok(h123 && live().find(x => x.uid === h123.uid).card_id === 1230315, 'hero 123 (chuỗi 13 thẻ, trước đây kẹt ở sao 6): tới 1230315 = E3 sao 15');
  ok(h104 && live().find(x => x.uid === h104.uid).card_id === 1040203, 'hero 104 (chuỗi 3 thẻ): tới 1040203');
  process.exit(0);
}
if (mode === 'flow') {
  // Một pet đi từ E1 (sao 5, Lv.1) tới E3 (sao 15): thẻ, hình, kỹ năng, chỉ số, cấp tối đa đổi đúng
  out = []; M[4028]({ item_id: 40033, target_num: 1 }, send); const g = last(4028)[1]; ok(g.result === 0, 'ghép mảnh 40033 -> pet hero 133 mới');
  let x = last(4001)[1].hero_list[0]; const uid = x.uid, tpl = live().find(h => h.hero_id === 133 && h.uid !== uid);
  const refHp = tpl.attr.find(a => a.key === 1).value;   // chỉ số gốc Lv.100 thẻ cao nhất (= growth × 100)
  ok(x.card_id === 1330105 && EVO.eOf(x.card_id) === 1 && x.lev === 1, 'pet mới: thẻ ' + x.card_id + ' = E1, sao ' + EVO.starOf(x.card_id) + ', Lv.1');
  // cấp tối đa theo thẻ: sao 5 chỉ lên được Lv.100
  for (let i = 0; i < 120; i++) { out = []; M[5003]({ hero_uid: uid }, send); if (last(5003)[1].result !== 0) break; }
  x = live().find(h => h.uid === uid); out = []; M[5003]({ hero_uid: uid }, send);
  ok(x.lev === 100 && last(5003)[1].result === 1, 'sao 5 (max_lev 100): lên tới Lv.' + x.lev + ' rồi dừng (result 1)');
  const cfgHp = c => TB[c][4] * 100, hist = [];
  for (let i = 0; i < 12; i++) {
    const c0 = x.card_id; out = []; M[5005]({ hero_uid: uid, cost_hero_uid: [] }, send); const r = last(5005)[1].result;
    if (r !== 0) { ok(r === 1 && EVO.starOf(c0) === 15, 'dừng ở sao ' + EVO.starOf(c0) + ' (result ' + r + ')'); break; }
    x = last(4001)[1].hero_list[0]; hist.push([x.card_id, EVO.eOf(x.card_id), EVO.starOf(x.card_id), skillFam(x.card_id), EVO.imgOf(x.card_id), at(x, 1), at(x, 34)]);
  }
  console.log('   thẻ      E sao kỹnăng hình    HP(Lv100)  lực chiến'); hist.forEach(h => console.log('   ' + h.join('  ')));
  ok(hist.length === 10 && hist[hist.length - 1][0] === 1330315, 'đi hết 10 nấc sao 5→15, tới thẻ 1330315');
  ok(hist.filter(h => h[2] === 6)[0][1] === 2 && hist.filter(h => h[2] === 10)[0][1] === 3, 'E1→E2 ở sao 6, E2→E3 ở sao 10');
  ok(hist.filter(h => h[2] === 6)[0][3] === 102 && hist.filter(h => h[2] === 10)[0][3] === 103 && hist[0][3] === 102, 'kỹ năng đổi theo E: 101→102 (sao 6)→103 (sao 10)');
  const img = h => h[4]; ok(img(hist[0]) !== undefined && hist.every(h => h[4] === EVO.imgOf(h[0])), 'mã hình bones theo thẻ (đổi khi qua nấc hình)');
  // chỉ số = đúng growth gốc: HP ở Lv.100 của thẻ c = growth × 100 × (hệ số lev=1)
  ok(hist.every(h => Math.abs(h[5] - cfgHp(h[0])) <= 1 + cfgHp(h[0]) * 0.0006), 'HP (Lv.100) mọi nấc = growth gốc × 100 (sai số làm tròn); sao 15 = ' + at(x, 1) + ' khớp heroes.json ' + refHp);
  ok(Math.abs(at(x, 1) - refHp) <= 2, 'sao 15 Lv.100 = chỉ số heroes.json (' + refHp + ')');
  // trần cấp: sao 15 -> max_lev 500 nhưng bị chặn bởi levCapMax
  const cap = EVO.capOfCard(G, x.card_id); ok(cap === (EVO.CFG.levCapMax > 0 ? EVO.CFG.levCapMax : G.MAX_LEV), 'trần cấp sao 15 = ' + cap + ' (levCapMax/TTG_MAXLEV)');
  // xem trước lực chiến (5200)
  const y = live().find(h => h.hero_id === 112 && h.uid !== uid) || live().find(h => h.uid !== uid); out = []; M[5200]({ hero_uid: y.uid, target_card_id: y.card_id, target_level: 300 }, send);
  const pv = last(5200)[1]; ok(pv.result === 0 && pv.power_before === at(y, 34) && pv.power_after >= pv.power_before, '5200 xem trước lực chiến: trước ' + pv.power_before + ', sau ' + pv.power_after + ', Lv ' + pv.target_level);
  out = []; M[5200]({ hero_uid: 999999, target_card_id: 1, target_level: 1 }, send); ok(last(5200)[1].result === 3, '5200 pet không có -> result 3');
  out = []; M[10002]({ dun_id: 0, battle_type: 1 }, send); ok(out.some(o => o[0] === 10002), 'đánh ải 10002 vẫn chạy');
  console.log('UID ' + uid + ' ' + x.card_id); setTimeout(() => process.exit(0), 700);
}
if (mode === 'reload') {
  const st = JSON.parse(fs.readFileSync(SV, 'utf8')); const top = live().filter(h => h.hero_id === 133 && h.card_id === 1330315 && h.lev === 100);
  ok(top.length >= 1 && st.heroes.some(r => r[1] === 1330315), 'tắt/mở server: pet đã tiến hóa tới E3 sao 15 (thẻ 1330315, Lv.100) vẫn còn trong save.json');
  process.exit(0);
}
