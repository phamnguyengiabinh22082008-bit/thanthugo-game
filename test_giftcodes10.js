// Test Bộ 10 Giftcode Full Tính Năng: xác minh toàn bộ ID vật phẩm, gói 9000 (act_type=4), đổi mã 9310,
// định tuyến Túi Đồ / Hồn Tâm / Thần Khí Cổ / Ngọc / Trái Cây / Mảnh Pet / Mở Rương / Chặn dùng lại / Lưu save.
const { spawn } = require('child_process'), http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const C = require('./cfg'), P = require('./packets.json'), GC = require('./giftcode.json');
const D = __dirname, TMP = path.join(os.tmpdir(), 'ttg_gc10_' + Date.now() + '.json'), PORT = 30039;

const CODES_10 = [
  'TANTHU999', 'GACHA999', 'MANHPET999', 'FLASH999', 'ORIGIN999',
  'TRANGBI999', 'SOUL999', 'NGOC999', 'TRAICAY999', 'FULLVIP999',
];

let ok = true, passN = 0, totalN = 0;
const t = (name, cond, detail) => {
  totalN++;
  if (cond) { passN++; console.log('ĐẠT ', name); }
  else { ok = false; console.log('LỖI ', name, detail || ''); }
};

// 1. Xác minh tĩnh toàn bộ 10 code & item_basic_json
const itemsBasic = C.get('item_basic_json');
const missingItems = [];
for (const code of CODES_10) {
  const entry = GC.codes[code];
  t('giftcode.json có mã ' + code, !!(entry && Array.isArray(entry.rewards) && entry.rewards.length >= 4));
  if (entry) {
    for (const [id, num] of entry.rewards) {
      if (id !== 6 && !itemsBasic[id]) missingItems.push(`${code}:${id}`);
      if (!(num > 0)) missingItems.push(`${code}:${id}:num=${num}`);
    }
  }
}
t('100% vật phẩm trong 10 code hợp lệ trong item_basic_json', missingItems.length === 0, missingItems.join(', '));

// 2. Test qua server thật (WS nhị phân) trên phiên Lv.1 VIP 0 (multiplayer user mới!)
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

const TMP_DIR = path.join(os.tmpdir(), 'ttg_gc10_data_' + Date.now());
const srv = spawn(process.execPath, ['server.js'], { cwd: D, env: { ...process.env, PORT, TTG_SAVE: TMP, TTG_DATA_DIR: TMP_DIR } });
const done = () => {
  srv.kill('SIGKILL');
  try { fs.rmSync(TMP, { force: true }); } catch {}
  try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
  console.log(`TỔNG: ${passN}/${totalN} ĐẠT`);
  process.exit(ok ? 0 : 1);
};

const postJson = (p, body) => new Promise((res, rej) => {
  const pl = JSON.stringify(body);
  const rq = http.request({ host: '127.0.0.1', port: PORT, path: p, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(pl) } }, r => {
    let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d || '{}')));
  });
  rq.on('error', rej); rq.write(pl); rq.end();
});

setTimeout(async () => {
  try {
    const reg = await postJson('/api/auth/register', { username: 'gc10tester', password: '123456', confirmPassword: '123456' });
    t('Đăng ký tài khoản tân thủ Lv.1 VIP 0 ok', !!reg.ok && !!reg.token, JSON.stringify(reg));

    const req = http.request({
      host: '127.0.0.1', port: PORT, path: '/?token=' + encodeURIComponent(reg.token),
      headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') },
    });
    req.on('upgrade', (res, sock) => {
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
      const last = op => { for (let i = got.length - 1; i >= 0; i--) if (got[i].op === op) return got[i].d; };
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const callOp = async (op, payload, pred, timeoutMs = 1500) => {
        const startIdx = got.length;
        send(op, payload);
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
          for (let i = startIdx; i < got.length; i++) {
            if (got[i].op === op && (!pred || pred(got[i].d))) return got[i].d;
          }
          await wait(20);
        }
        return null;
      };
      (async () => {
        send(3004); await wait(400);
        const p9000 = last(9000);
        const hasGiftAct = !!(p9000 && (p9000.act_list || []).some(a => a.act_type === 4 && a.entrance === 0));
        t('Đăng nhập 3004 gửi 9000 mở nút Mã đổi quà (act_type=4, entrance=0)', hasGiftAct);

        // Nhập lần lượt đủ 10 code
        for (const code of CODES_10) {
          const r = await callOp(9310, { uid: 4, card_id: code }, d => d.card_id === code);
          t(`Nhập mã ${code} thành công (result=0)`, r && r.result === 0 && r.card_id === code, JSON.stringify(r));
        }

        // Kiểm tra chặn nhập lại (700) & mã sai (701)
        const dup = await callOp(9310, { uid: 4, card_id: 'TANTHU999' }, d => d.card_id === 'TANTHU999');
        t('Nhập lại TANTHU999 bị chặn đúng mã lỗi 700', dup?.result === 700, JSON.stringify(dup));
        const bad = await callOp(9310, { uid: 4, card_id: 'CODEKHONGTONTAI' }, d => d.card_id === 'CODEKHONGTONTAI');
        t('Nhập mã sai bị chặn đúng mã lỗi 701', bad?.result === 701, JSON.stringify(bad));

        // Kiểm tra túi đồ đầy đủ (4021) sau khi nhập 10 code
        send(4021); await wait(120);
        const bagList = last(4021)?.bag_list || [];
        const byId = id => bagList.filter(x => x.id === id);
        const soulsInBag = bagList.filter(x => x.heart_soul_info && x.heart_soul_info.length > 0);
        const advGodInBag = bagList.filter(x => x.adv_god_info && x.adv_god_info.length > 0);
        const orbsInBag = bagList.filter(x => x.orb_info && x.orb_info.length > 0);
        const berriesInBag = bagList.filter(x => x.berry_info && x.berry_info.length > 0);

        t('Hồn Tâm Đỏ vào đúng SH.souls (24 món heart_soul_info)', soulsInBag.length === 24, 'count=' + soulsInBag.length);
        t('Thần Khí Cổ vào đúng AG.items (12 món adv_god_info)', advGodInBag.length === 12, 'count=' + advGodInBag.length);
        t('Ngọc Đỏ vào đúng OB.orbs (36 viên orb_info)', orbsInBag.length === 36, 'count=' + orbsInBag.length);
        t('Trái Cây vào đúng BR.berries (20 quả berry_info)', berriesInBag.length === 20, 'count=' + berriesInBag.length);
        t('Trang bị Đỏ 6★ 71161–71164 đủ x6 mỗi ô', [71161, 71162, 71163, 71164].every(id => (byId(id)[0]?.num || 0) >= 6));
        t('Mảnh 6 Origin 41001–41006 đủ 300 mảnh/con', [41001, 41002, 41003, 41004, 41005, 41006].every(id => (byId(id)[0]?.num || 0) >= 300));

        // Thử ghép 1 Origin (41001 Origin Rayquaza) & 1 Chí Tôn (40079 Mimikyu) & 1 Mảnh 5★ Nước (10143)
        send(4028, { item_id: 41001, target_num: 1 }); await wait(80);
        t('Ghép mảnh 41001 -> triệu hồi Origin Rayquaza ok', last(4028)?.result === 0);
        send(4028, { item_id: 40079, target_num: 1 }); await wait(80);
        t('Ghép mảnh 40079 -> triệu hồi Mimikyu ok', last(4028)?.result === 0);
        send(4028, { item_id: 10143, target_num: 1 }); await wait(80);
        t('Ghép mảnh 5★ Hệ Nước 10143 ok', last(4028)?.result === 0);

        // Thử mở Rương Hồn Tâm Đỏ (12013) & Rương Ngọc Quý (13001) & Chọn vị trí Hồn Tâm (12016)
        const soulsBefore = soulsInBag.length;
        send(4024, { item: { id: 12013, num: 2 } }); await wait(80);
        t('Mở Rương Hồn Tâm Đỏ 12013 ok', last(4024)?.result === 0 && (last(4024)?.item || []).length === 2);
        send(4024, { item: { id: 13001, num: 2 } }); await wait(80);
        t('Mở Rương Ngọc Quý 13001 ok', last(4024)?.result === 0 && (last(4024)?.item || []).length >= 2);
        send(4021); await wait(100);
        const soulsAfter = (last(4021)?.bag_list || []).filter(x => x.heart_soul_info && x.heart_soul_info.length > 0).length;
        t('Hồn Tâm mở ra từ Rương 12013 vào thẳng SH.souls (+2)', soulsAfter === soulsBefore + 2, `${soulsBefore}->${soulsAfter}`);

        // Thử nhận Quà VIP 15 sau khi nhập FULLVIP999
        send(4342, { vip_lev: 15 }); await wait(80);
        t('Sau FULLVIP999 mở thẳng VIP 15 nhận quà 4342 ok', last(4342)?.result === 0, JSON.stringify(last(4342)));

        sock.end(); done();
      })();
    });
    req.on('error', e => { t('WS: ' + e.message, false); done(); });
    req.end();
  } catch (e) {
    t('Exception: ' + e.message, false); done();
  }
}, 2000);
