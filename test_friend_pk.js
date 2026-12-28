// Test PK So Tài Bạn Bè (切磋): kiểm tra 12003 (roleID âm), 12020 (roleID âm) giữa 2 người chơi thật & bot,
// đảm bảo KHÔNG trừ lượt Đấu Trường, KHÔNG đổi hạng Đấu Trường, KHÔNG cộng xu ải, và trả đủ stat Sát Thương/Chống Chịu/Hồi Phục!
const { spawn } = require('child_process'), http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const P = require('./packets.json');
const D = __dirname, PORT = 30043;
const TMP = path.join(os.tmpdir(), 'ttg_fpk_' + Date.now() + '.json');
const TMP_DIR = path.join(os.tmpdir(), 'ttg_fpk_dir_' + Date.now());

let ok = true, passN = 0, totalN = 0;
const t = (name, cond, detail) => { totalN++; if (cond) { passN++; console.log('ĐẠT ', name); } else { ok = false; console.log('LỖI ', name, detail || ''); } };

const INT = { int8: 1, uint8: 1, int16: 2, uint16: 2, int32: 4, uint32: 4, int64: 8, uint64: 8, number: 8 };
const prim = (ty, v) => {
  if (ty === 'string') { const s = Buffer.from(String(v ?? '')), h = Buffer.alloc(2); h.writeUInt16BE(s.length); return Buffer.concat([h, s]); }
  const b = Buffer.alloc(INT[ty]); v = Number(v) || 0;
  if (ty === 'number') b.writeDoubleBE(v);
  else if (INT[ty] === 8) b.writeBigInt64BE(BigInt(Math.trunc(v)));
  else if (ty[0] === 'u') b.writeUIntBE(v >>> 0, 0, INT[ty]);
  else b.writeIntBE(v, 0, INT[ty]);
  return b;
};
const enc = (defs, o, out = []) => {
  for (const [n, ty, s] of Object.values(defs || [])) {
    const v = o?.[n];
    if (ty === 'array') {
      const a = v || [];
      out.push(a.length < 255 ? prim('uint8', a.length) : Buffer.concat([prim('uint8', 255), prim('int16', a.length)]));
      for (const x of a) (INT[s] || s === 'string') ? out.push(prim(s, x)) : enc(P[s], x, out);
    } else if (INT[ty] || ty === 'string') out.push(prim(ty, v));
    else enc(P[ty], v, out);
  }
  return out;
};
const dec = (defs, c) => {
  const o = {};
  const one = ty => {
    if (ty === 'string') { const n = c.b.readUInt16BE(c.i); c.i += 2 + n; return c.b.toString('utf8', c.i - n, c.i); }
    if (!INT[ty]) return dec(P[ty], c);
    const n = INT[ty], i = c.i; c.i += n;
    return ty === 'number' ? c.b.readDoubleBE(i) : n === 8 ? Number(c.b.readBigInt64BE(i)) : ty[0] === 'u' ? c.b.readUIntBE(i, n) : c.b.readIntBE(i, n);
  };
  for (const [n, ty, s] of Object.values(defs || [])) {
    if (ty === 'array') { let l = one('uint8'); if (l === 255) l = one('int16'); o[n] = Array.from({ length: l }, () => one(s)); }
    else o[n] = one(ty);
  }
  return o;
};
const pkt = (op, o) => { const b = Buffer.concat(enc(P[op].c, o)), h = Buffer.alloc(7); h.writeUInt32BE(7 + b.length); h.writeUInt16BE(op, 4); return Buffer.concat([h, b]); };
const mask = d => { const n = d.length, m = Buffer.from([1, 2, 3, 4]), hd = Buffer.alloc(n < 126 ? 2 : 4); hd[0] = 0x82; if (n < 126) hd[1] = 128 | n; else { hd[1] = 128 | 126; hd.writeUInt16BE(n, 2); } const pl = Buffer.from(d); for (let i = 0; i < n; i++) pl[i] ^= m[i & 3]; return Buffer.concat([hd, m, pl]); };

const postJson = (p, body) => new Promise((res, rej) => {
  const pl = JSON.stringify(body);
  const rq = http.request({ host: '127.0.0.1', port: PORT, path: p, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(pl) } }, r => {
    let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d || '{}')));
  });
  rq.on('error', rej); rq.write(pl); rq.end();
});

const connectWs = token => new Promise((res, rej) => {
  const req = http.request({
    host: '127.0.0.1', port: PORT, path: '/?token=' + encodeURIComponent(token),
    headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') },
  });
  req.on('upgrade', (r, sock) => {
    let buf = Buffer.alloc(0), data = Buffer.alloc(0);
    const got = [];
    const send = (op, o) => sock.write(mask(pkt(op, o || {})));
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (buf.length < 2) return;
        let n = buf[1] & 127, i = 2;
        if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; }
        else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); i = 10; }
        if (buf.length < i + n) return;
        const pl = buf.subarray(i, i + n); buf = buf.subarray(i + n);
        data = Buffer.concat([data, pl]);
        while (data.length >= 7 && data.length >= data.readUInt32BE(0)) {
          const l = data.readUInt32BE(0), op = data.readUInt16BE(4), body = data.subarray(7, l); data = data.subarray(l);
          got.push({ op, d: dec(P[op].s, { b: body, i: 0 }) });
        }
      }
    });
    const wait = ms => new Promise(x => setTimeout(x, ms));
    const callOp = async (op, payload, timeoutMs = 1500) => {
      const s0 = got.length;
      send(op, payload);
      const dl = Date.now() + timeoutMs;
      while (Date.now() < dl) {
        for (let i = s0; i < got.length; i++) if (got[i].op === op) return got[i].d;
        await wait(20);
      }
      return null;
    };
    res({ send, callOp, got, close: () => sock.end() });
  });
  req.on('error', rej);
  req.end();
});

const srv = spawn(process.execPath, ['server.js'], { cwd: D, env: { ...process.env, PORT, TTG_SAVE: TMP, TTG_DATA_DIR: TMP_DIR } });
const done = () => {
  srv.kill('SIGKILL');
  try { fs.rmSync(TMP, { force: true }); } catch {}
  try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
  console.log(`TỔNG FRIEND PK TEST: ${passN}/${totalN} ĐẠT`);
  process.exit(ok ? 0 : 1);
};

setTimeout(async () => {
  try {
    const regA = await postJson('/api/auth/register', { username: 'banA', password: '123456', confirmPassword: '123456' });
    const regB = await postJson('/api/auth/register', { username: 'banB', password: '123456', confirmPassword: '123456' });
    t('Đăng ký 2 người chơi thật banA & banB ok', regA.ok && regB.ok && regA.role_id !== regB.role_id);

    const wsA = await connectWs(regA.token);
    const wsB = await connectWs(regB.token);
    await wsA.callOp(3004, {});
    await wsB.callOp(3004, {});
    // Nhập mã ORIGIN999 cho banB & ghép 1 Origin Rayquaza để kiểm tra So Tài lấy đúng đội hình thật của banB
    await wsB.callOp(9310, { uid: 4, card_id: 'ORIGIN999' });
    await wsB.callOp(4028, { item_id: 41001, target_num: 1 });
    const hB = (await wsB.callOp(5001, {})).hero_list || [];
    const rayB = hB.find(h => h.hero_id === 301);
    t('banB ghép Origin Rayquaza & xếp đội hình thật ok', !!rayB);
    if (rayB) await wsB.callOp(5016, { lineup_type: 1, camp_group_list: [{ group: 1, hero_list: [{ uid: rayB.uid, pos: 4 }], trainer_treasure: {}, suit_camp: {} }] });

    // Kiểm tra lượt & hạng Đấu Trường của banA trước khi So Tài
    const abBefore = (await wsA.callOp(12001, {})).baseInfo;
    const reportsBefore = ((await wsA.callOp(12016, {})).warfareReports || []).length;

    // 1. Xem đội hình So Tài (12003 với -regB.role_id)
    const chB = (await wsA.callOp(12003, { roleID: -regB.role_id }))?.challengeRole;
    t('12003 So Tài trả roleID âm, tên thật banB & đúng Origin Rayquaza ở ô 4',
      chB && chB.roleID === -regB.role_id && chB.name === 'banB' &&
      (chB.hero_list || []).some(h => h.hero_id === 301) &&
      (chB.camp_list?.[0]?.hero_list || []).some(x => x.pos === 4),
      JSON.stringify(chB && { roleID: chB.roleID, name: chB.name, heroes: (chB.hero_list || []).map(x => x.hero_id) }));

    // 2. Đánh trận So Tài thật giữa banA vs banB (12020 với -regB.role_id)
    const spar1 = await wsA.callOp(12020, { roleID: -regB.role_id });
    const br1 = spar1?.battle_result;
    t('12020 So Tài vs người chơi thật banB chạy trận thật + đủ stat',
      spar1?.result === 0 && br1 && br1.battle_id > 0 && (br1.battles || []).length === 1 && (br1.stat || []).length >= 2);

    // 3. Kết thúc trận So Tài 15010 -> trả về dun_type=101, item_list=[] (giao hữu không thưởng rác)
    const end1 = await wsA.callOp(15010, { battle_id: br1.battle_id });
    t('15010 Kết thúc So Tài trả item_list=[] & dun_type=101',
      end1?.result === 0 && end1.dun_type === 101 && (end1.item_list || []).length === 0, JSON.stringify(end1));

    // 4. Đánh trận So Tài vs Bot Bạn Bè (role_id=100001 -> -100001)
    const chBot = (await wsA.callOp(12003, { roleID: -100001 }))?.challengeRole;
    const sparBot = await wsA.callOp(12020, { roleID: -100001 });
    t('12003 & 12020 So Tài vs Bot bạn bè 100001 thành công (6 pet bot)',
      chBot?.roleID === -100001 && (chBot?.hero_list || []).length === 6 &&
      sparBot?.result === 0 && (sparBot?.battle_result?.stat || []).length >= 7);
    await wsA.callOp(15010, { battle_id: sparBot.battle_result.battle_id });

    // 5. Xác nhận So Tài KHÔNG trừ lượt Đấu Trường, KHÔNG đổi hạng, KHÔNG ghi rác chiến báo Đấu Trường!
    const abAfter = (await wsA.callOp(12001, {})).baseInfo;
    const reportsAfter = ((await wsA.callOp(12016, {})).warfareReports || []).length;
    t('So Tài KHÔNG trừ lượt Đấu Trường & KHÔNG đổi hạng',
      abAfter.leftCount === abBefore.leftCount && abAfter.rank === abBefore.rank && reportsAfter === reportsBefore,
      `left:${abBefore.leftCount}->${abAfter.leftCount} rank:${abBefore.rank}->${abAfter.rank} rep:${reportsBefore}->${reportsAfter}`);

    wsA.close(); wsB.close(); done();
  } catch (e) {
    t('Exception: ' + e.message, false); done();
  }
}, 2000);
