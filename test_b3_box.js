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
    const bagm = last(4021)[1].bag_list; const cnt = id => (bagm.find(x => x.id === id) || {}).num || 0;
    ok(cnt(13001) === 10 && cnt(13110) === 3 && cnt(13005) === 2, 'túi có hộp ngọc: 13001 x' + cnt(13001) + ', 13002 x' + cnt(13002) + ', 13110 x' + cnt(13110) + ', 13005 x' + cnt(13005));
    const n0 = bagm.filter(x => x.orb_info.length).length; msgs.length = 0;
    req(4024, { item: { uid: 13110, id: 13110, num: 2 } }); await wait(700);
    const r = last(4024), u = last(4001); ok(r && r[1].result === 0 && r[1].item.length === 2 && r[1].item.every(x => x.id === 75015), '4024 hộp 13110 x2 -> 2 viên 75015');
    const orbs = u[1].item_list.filter(x => x.orb_info.length); ok(orbs.length === 2 && orbs.every(x => x.orb_info[0].lev === 4), '4001 gửi 2 ngọc Lv.4 (đúng cấp hộp)');
    ok(u[1].item_list.some(x => x.id === 13110 && x.num === 1), '4001 báo hộp 13110 còn 1');
    msgs.length = 0; req(4024, { item: { uid: 13005, id: 13005, num: 1 } }); await wait(700);
    const r2 = last(4024); ok(r2 && r2[1].item.length === 1 && T.basic[r2[1].item[0].id], '4024 hộp ngẫu nhiên 13005 -> 1 ngọc hợp lệ id ' + (r2 && r2[1].item[0].id));
    msgs.length = 0; req(4024, { item: { uid: 13001, id: 13001, num: 3 } }); await wait(700);
    const r3 = last(4024); ok(r3 && r3[1].item.length === 3, '4024 hộp 13001 x3 -> 3 viên');
    msgs.length = 0; req(4024, { item: { uid: 13110, id: 13110, num: 5 } }); await wait(700);
    const r4 = last(4024); ok(r4 && r4[1].item.length === 0, 'thiếu hộp -> không phát ngọc');
    console.log('--- log server ---\n' + log.split('\n').filter(x => /ngọc|lỗi|Error|encode/i.test(x)).slice(0, 12).join('\n'));
    console.log(bad ? '\n' + bad + ' LỖI' : '\nMẠNG ĐẠT'); srv.kill(); process.exit(bad ? 1 : 0);
  }
}, 1500);
