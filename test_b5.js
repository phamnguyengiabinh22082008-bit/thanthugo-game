// Test mạng B3: bật server thật, gửi gói nhị phân 3004/5131/5135/5136/5137, giải mã đáp án. node test_b3_net.js
const cp = require('child_process'), net = require('net'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const P = require('./packets.json'), src = fs.readFileSync(__dirname + '/server.js', 'utf8');
const code = src.slice(src.indexOf('const INT='), src.indexOf('function frame'));
const L = new Function('P', code + '; return {enc,dec,packet};')(P);
const T = require('./orb_tables.json'), PORT = 30000 + (process.pid % 900) + 50, SAVE = os.tmpdir() + '/ttg_b3n_' + process.pid + '.json';
const srv = cp.spawn('node', ['server.js'], { env: Object.assign({}, process.env, { PORT, TTG_SAVE: SAVE }), cwd: __dirname }); let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('LỖI:', m); } else console.log('ok  :', m); };
setTimeout(() => {
  const s = net.connect(PORT, '127.0.0.1'); let buf = Buffer.alloc(0), hs = false, data = Buffer.alloc(0); const msgs = [];
  const mask = d => { const n = d.length, m = crypto.randomBytes(4); let h = n < 126 ? Buffer.from([0x82, 0x80 | n]) : Buffer.from([0x82, 0x80 | 126, n >> 8, n & 255]); const b = Buffer.from(d); b.forEach((_, i) => b[i] ^= m[i & 3]); return Buffer.concat([h, m, b]); };
  const req = (op, o) => { const body = Buffer.concat(L.enc(P[op].c, o, [])), h = Buffer.alloc(7); h.writeUInt32BE(7 + body.length); h.writeUInt16BE(op, 4); s.write(mask(Buffer.concat([h, body]))); };
  s.on('connect', () => s.write('GET / HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') + '\r\nSec-WebSocket-Version: 13\r\n\r\n'));
  s.on('data', d => { buf = Buffer.concat([buf, d]); if (!hs) { const i = buf.indexOf('\r\n\r\n'); if (i < 0) return; buf = buf.subarray(i + 4); hs = true; go(); }
    for (;;) { if (buf.length < 2) return; let n = buf[1] & 127, i = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); i = 10; }
      if (buf.length < i + n) return; data = Buffer.concat([data, buf.subarray(i, i + n)]); buf = buf.subarray(i + n);
      while (data.length >= 7 && data.length >= data.readUInt32BE(0)) { const len = data.readUInt32BE(0), op = data.readUInt16BE(4), body = data.subarray(7, len); data = data.subarray(len);
        if (P[op] && P[op].s) { try { msgs.push([op, L.dec(P[op].s, { b: body, i: 0 })]); } catch (e) { msgs.push([op, { _err: e.message }]); } } } } });
  const wait = ms => new Promise(r => setTimeout(r, ms)), last = op => msgs.filter(x => x[0] === op).pop();
  async function go() {
    req(3004, {}); await wait(1500);
    const heroes = last(5001)[1].hero_list, PT = require('./potential_tables.json'), bagm = last(4021)[1].bag_list;
    const el = heroes.filter(x => x.attr.length && PT.skill[x.hero_id] && PT.hero[x.hero_id].potential >= PT.basic.need_potential);
    ok(el.length > 0, 'có ' + el.length + ' pet đủ điều kiện tiềm lực (potential >= ' + PT.basic.need_potential + ')');
    const h = el[0], pw = x => x.attr.find(a => a.key === 34).value, p0 = pw(h), money = (bagm.find(x => x.id === 10056) || {}).num;
    ok(money === 20000000, 'túi có 10056 x' + money);
    ok(Array.isArray(h.talent_list) && h.talent_list.length === 0, 'hero_info có talent_list rỗng');
    // class 1: chọn dòng 2 (cùng phe/nghề tùy), class 2: dòng 1, ... mở đủ 9 tầng
    for (let c = 1; c <= 9; c++) { msgs.length = 0; req(5191, { hero_uid: h.uid, class: c, index: 1 + (c % 3), cost_hero_ids: [], cost_item: [] }); await wait(350);
      const r = last(5191); if (!(r && r[1].result === 0)) { ok(false, '5191 tầng ' + c + ' result=' + (r && r[1].result)); break; } }
    const u = last(4001), hh = u[1].hero_list.find(x => x.uid === h.uid);
    ok(hh && hh.talent_list.length === 9 && hh.talent_list.every(t => t.lv === 1), '4001 mang talent_list 9 tầng Lv.1: ' + JSON.stringify(hh.talent_list.slice(0, 3)));
    ok(pw(hh) > p0, 'lực chiến ' + p0 + ' -> ' + pw(hh));
    msgs.length = 0; req(5191, { hero_uid: h.uid, class: 1, index: 3, cost_hero_ids: [], cost_item: [] }); await wait(400);
    ok(last(5191)[1].result === 5, 'mở lại tầng đã mở -> result=5');
    msgs.length = 0; req(5193, { hero_uid: h.uid, class: 1 }); await wait(400);
    const r2 = last(5193), h2 = last(4001)[1].hero_list.find(x => x.uid === h.uid);
    ok(r2[1].result === 0 && h2.talent_list.find(t => t.class === 1).lv === 2 && pw(h2) >= pw(hh), '5193 nâng tầng 1 -> Lv.2, lực chiến ' + pw(h2));
    const cost = PT.up['1']['1'][0][1], m2 = last(4001)[1].item_list.find(x => x.id === 10056);
    ok(m2 && m2.num === 20000000 - ([0, 1, 2, 3, 4, 5, 6, 7, 8].map((_, i) => 0).length * 0) - PT.up['1']['0'][0][1] * 0 - sumOpen() - cost, '4001 báo 10056 còn ' + (m2 && m2.num));
    for (let i = 0; i < 6; i++) { msgs.length = 0; req(5193, { hero_uid: h.uid, class: 1 }); await wait(250); }
    ok(last(5193)[1].result === 2, 'đã tối đa Lv.6 -> result=2');
    msgs.length = 0; req(5192, { hero_uid: h.uid }); await wait(500);
    const h3 = last(4001)[1].hero_list.find(x => x.uid === h.uid);
    ok(last(5192)[1].result === 0 && h3.talent_list.length === 0 && pw(h3) === p0, '5192 đặt lại: talent_list rỗng, lực chiến về ' + pw(h3));
    msgs.length = 0; req(5191, { hero_uid: heroes.find(x => !PT.skill[x.hero_id]).uid, class: 1, index: 1, cost_hero_ids: [], cost_item: [] }); await wait(400);
    ok(last(5191)[1].result === 3 || last(5191)[1].result === 4, 'pet không có tiềm lực -> từ chối (result=' + last(5191)[1].result + ')');
    function sumOpen() { let t = 0; for (let c = 1; c <= 9; c++) t += PT.up[c]['0'][0][1]; return t; }
    console.log('--- log server ---\n' + log.split('\n').filter(x => /tiềm lực|lỗi|Error|encode/i.test(x)).slice(0, 12).join('\n'));
    console.log(bad ? '\n' + bad + ' LỖI' : '\nMẠNG ĐẠT'); srv.kill(); process.exit(bad ? 1 : 0);
  }
}, 1500);
