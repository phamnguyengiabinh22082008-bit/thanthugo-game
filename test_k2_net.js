// Test mạng K2 (D1b/D1c/A4): bật server thật, gửi gói nhị phân 3004/10002, giải mã đáp án. node test_k2_net.js
const cp = require('child_process'), net = require('net'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const P = require('./packets.json'), src = fs.readFileSync(__dirname + '/server.js', 'utf8');
const code = src.slice(src.indexOf('const INT='), src.indexOf('function frame'));
const L = new Function('P', code + '; return {enc,dec,packet};')(P);
const PORT = 30000 + (process.pid % 900) + 50, SAVE = os.tmpdir() + '/ttg_k2n_' + process.pid + '.json';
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
    let okB = 0, rounds = [], buffEv = 0, ctlSkip = 0, dot = 0, bad = 0, counter = 0;
    for (let i = 0; i < 20; i++) { msgs.length = 0; req(10002, { dun_id: 100100, battle_type: 1 }); await wait(450); const m = last(10002); if (!m || m[1]._err) { bad++; continue; }
      const bt = m[1].battle_result_1.battles[0], br = bt.big_rounds; rounds.push(br.length);
      if (bt.actors.length === 12 && br.length > 0 && br.length <= 15) okB++;
      br.forEach(b => b.rounds.forEach(r => { r.skill_event.forEach(e => { if (e.skill_id === 0) ctlSkip++; if (e.flag === 1) counter++; e.event.forEach(x => { if (x.buff_change.length) buffEv++; }); });
        r.buff_event2.forEach(e => { if (typeof e.buff_id !== 'number' || typeof e.buff_index !== 'number') bad++; if (e.attr_change.some(a => a.value_change < 0)) dot++; if (e.buff_change.length || e.attr_change.length) buffEv++; }); }));
      req(15010, { battle_id: m[1].battle_result_1.battle_id }); await wait(120); }
    ok(okB === 20, '20 trận qua mạng: giải mã được, 12 đơn vị, hiệp ≤ 15 (' + rounds.join(',') + ')');
    ok(bad === 0, 'buff_event2 giải mã đúng kiểu (buff_id, buff_index số)');
    ok(buffEv > 0, 'có sự kiện buff trong kịch bản: ' + buffEv + ' (mất lượt do khống chế: ' + ctlSkip + ', trừ máu DoT: ' + dot + ')');
    console.log('--- log server ---\n' + log.split('\n').filter(x => /lỗi|Error|encode|trận/i.test(x)).slice(0, 6).join('\n'));
    console.log(bad ? '\n' + bad + ' LỖI' : '\nMẠNG ĐẠT'); srv.kill(); process.exit(bad ? 1 : 0);
  }
}, 1500);
