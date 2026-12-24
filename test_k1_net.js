// Test mạng K1 (B6a/B6b/D1a): bật server thật, gửi gói nhị phân 3004/5082/5084/4023/4025/10002, giải mã đáp án. node test_k1_net.js
const cp = require('child_process'), net = require('net'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const P = require('./packets.json'), src = fs.readFileSync(__dirname + '/server.js', 'utf8');
const code = src.slice(src.indexOf('const INT='), src.indexOf('function frame'));
const L = new Function('P', code + '; return {enc,dec,packet};')(P);
const PORT = 30000 + (process.pid % 900) + 50, SAVE = os.tmpdir() + '/ttg_k1n_' + process.pid + '.json';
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
    const heroes = last(5001)[1].hero_list.filter(h => h.attr.length), bagm = last(4021)[1].bag_list;
    const bs = bagm.filter(x => x.berry_info.length), b = bs.find(x => x.id === 70004);
    ok(bs.length === 120, 'giải mã 4021: ' + bs.length + ' trái cây');
    ok((bagm.find(x => x.id === 10153) || {}).num >= 20, 'có Hộp Phân Bón 10153 (quà bổ sung)');
    const h = heroes[0]; msgs.length = 0; req(5082, { uid: b.uid, hero_uid: h.uid }); await wait(400); ok(last(5082)[1].result === 0, '5082 mặc quả result=0');
    msgs.length = 0; req(5084, { uid: b.uid, num: 1 }); await wait(400); req(5084, { uid: b.uid, num: 3 }); await wait(600);
    const st = last(4001)[1].item_list.find(x => x.uid === b.uid); ok(st && st.berry_info[0].raise === 1, '4001 sau 4 lần bón: berry_info.raise = 1 (' + (st && st.berry_info[0].raise) + ')');
    ok(st.berry_info[0].berry_attr_list.every(r => r.attr_value > 0), 'các dòng thuộc tính đã tăng');
    msgs.length = 0; req(4023, { item_id: 10153 }); await wait(400); ok(last(4023)[1].item_list.length === 4, '4023 xem trước hộp phân bón: 4 loại');
    msgs.length = 0; req(4025, { item: { uid: 10153, id: 10153, num: 1 }, choose_item_id: 10016, choose_item_num: 1 }); await wait(500); ok(last(4025)[1].result === 0 && last(4025)[1].item[0].id === 10016 && last(4025)[1].item[0].num === 2, '4025 chọn phân đỏ: nhận x2');
    let okB = 0, rounds = [];
    for (let i = 0; i < 10; i++) { msgs.length = 0; req(10002, { dun_id: 100100, battle_type: 1 }); await wait(500); const m = last(10002); if (!m || m[1]._err) continue;
      const bt = m[1].battle_result_1.battles[0]; rounds.push(bt.big_rounds.length); if (bt.actors.length === 12 && bt.big_rounds.length <= 15 && bt.big_rounds.length > 0 && bt.big_rounds[0].rounds[0].skill_event.length > 0) okB++;
      req(15010, { battle_id: m[1].battle_result_1.battle_id }); await wait(150); }
    ok(okB === 10, '10 trận qua mạng: giải mã được kịch bản, 12 đơn vị, hiệp ≤ 15 (' + rounds.join(',') + ')');
    const ev = last(10002)[1].battle_result_1.battles[0].big_rounds[0].rounds[0].skill_event, fl = ev.flatMap(e => e.event.flatMap(x => x.attr_change.filter(a => a.attr_type === 27).map(a => a.change_flag)));
    ok(fl.length > 0, 'có sự kiện đổi HP với change_flag (cờ bạo=2: ' + fl.filter(f => f & 2).length + ')');
    console.log('--- log server ---\n' + log.split('\n').filter(x => /lỗi|Error|encode|trận/i.test(x)).slice(0, 8).join('\n'));
    console.log(bad ? '\n' + bad + ' LỖI' : '\nMẠNG ĐẠT'); srv.kill(); process.exit(bad ? 1 : 0);
  }
}, 1500);
