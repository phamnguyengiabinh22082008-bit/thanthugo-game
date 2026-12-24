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
    const heroes = last(5001)[1].hero_list, bagm = last(4021)[1].bag_list.filter(x => x.orb_info.length);
    ok(bagm.length === 540 && bagm[0].orb_info[0].orb_attr_list.length >= 1, 'giải mã 4021: ' + bagm.length + ' ngọc, viên đầu id ' + bagm[0].id + ' thuộc tính ' + JSON.stringify(bagm[0].orb_info[0].orb_attr_list));
    const h = heroes.find(x => x.attr.length && T.pos[x.hero_id]); ok(h.hero_orb_list.length === 2 && h.hero_god_item.length === 4, 'hero_info có hero_orb_list (' + h.hero_orb_list.length + ' vị trí) + hero_god_item ' + h.hero_god_item);
    const st = e => { const t = T.pos[h.hero_id]['1'].t[e]; return t.length === 2 ? 3 : t[0]; };
    const o = bagm.find(x => (st(1) === 3 || T.basic[x.id].type === st(1))); const p0 = h.attr.find(a => a.key === 34).value; msgs.length = 0;
    req(5131, { hero_uid: h.uid, item_uid: o.uid, pos: 1, eqm_pos: 1 }); await wait(600);
    const r = last(5131), u = last(4001); ok(r && r[1].result === 0, '5131 trả result=0');
    const hh = u[1].hero_list[0]; ok(hh.hero_orb_list[0].uid_list[0] === o.uid && hh.attr.find(a => a.key === 34).value > p0, '4001 mang hero_orb_list + lực chiến ' + p0 + ' -> ' + hh.attr.find(a => a.key === 34).value);
    ok(u[1].item_list[0].orb_info[0].hero_uid === h.uid, '4001 báo ngọc đã mặc');
    const m = bagm.filter(x => x.id === 75011).slice(0, 3); msgs.length = 0; req(5135, { item_uid: m[0].uid, item_uid_list: [m[1].uid, m[2].uid] }); await wait(600);
    ok(last(5135)[1].result === 0 && last(4001)[1].item_list.find(x => x.uid === m[0].uid).orb_info[0].lev === 2 && last(4001)[1].del_item_list.length === 2, '5135 nâng cấp: Lv.2, xóa 2 viên');
    msgs.length = 0; req(5137, { item_uid_list: [bagm.filter(x => x.id === 75012)[0].uid] }); await wait(600); ok(last(5137)[1].result === 0, '5137 phân giải result=0');
    msgs.length = 0; req(5134, { hero_uid: h.uid }); await wait(600); ok(last(5134)[1].result === 0 && last(4001)[1].hero_list[0].hero_orb_list[0].uid_list[0] === 0, '5134 gỡ hết');
    console.log('--- log server ---\n' + log.split('\n').filter(x => /ngọc|lỗi|Error|encode/i.test(x)).slice(0, 12).join('\n'));
    console.log(bad ? '\n' + bad + ' LỖI' : '\nMẠNG ĐẠT'); srv.kill(); process.exit(bad ? 1 : 0);
  }
}, 1500);
