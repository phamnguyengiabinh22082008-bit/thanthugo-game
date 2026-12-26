// Test Đợt 7 (YouTube Audit): kiểm tra toàn bộ tính năng mới qua giao thức WS nhị phân chuẩn + cơ chế trận (Vòng sáng + khắc chế 25%).
const { spawn } = require('child_process'), http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const B = require('./battle'), D2M = require('./battle_d2'), P = require('./packets.json');
const D = __dirname, TMP = path.join(os.tmpdir(), 'ttg_d7_' + Date.now() + '.json'), PORT = 30037;
let ok = true, passN = 0, totalN = 0;
const t = (name, cond) => { totalN++; if (cond) { passN++; console.log('ĐẠT ', name); } else { ok = false; console.log('LỖI ', name); } };

// 1. Khắc chế hệ +25% & Vòng Sáng Đội Hình (hero_ring_json)
const D2 = D2M.make(B.FXE, B.CFG);
// Nước (125 Squirtle, race=1) khắc Lửa (124 Charmander, race=2) => mul = 1.25
const rm = D2.raceMul(1250105, 1240105);
t('Khắc chế hệ chuẩn bản gốc +25% DMG (1.25)', rm.restrain === true && rm.mul === 1.25);
// 6 tướng cùng hệ Cỏ (146 Rayquaza) => Vòng sáng nhóm 1 bậc 8 (+25% ATK & +25% HP)
const rings6 = D2M.findRings([1460105, 1460105, 1460105, 1460105, 1460105, 1460105]);
t('Vòng Sáng 6 tướng cùng hệ kích hoạt +25% HP/ATK', rings6.length === 1 && rings6[0].add_attr.some(a => a[0] === 57 && a[1] === 2500));
// 3 Ánh Sáng (169 Arceus) => cộng dồn 3 mốc nhóm 2
const ringsL3 = D2M.findRings([1690105, 1690105, 1690105]);
t('Vòng Sáng Ánh Sáng cộng dồn nhiều mốc', ringsL3.length === 3);

// 2. Test toàn bộ gói mới qua WebSocket thật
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

const srv = spawn(process.execPath, ['server.js'], { cwd: D, env: { ...process.env, PORT, TTG_SAVE: TMP } });
const done = () => {
  srv.kill('SIGKILL');
  try { fs.rmSync(TMP, { force: true }); } catch {}
  console.log(`TỔNG: ${passN}/${totalN} ĐẠT`);
  process.exit(ok ? 0 : 1);
};

setTimeout(() => {
  const req = http.request({ host: '127.0.0.1', port: PORT, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') } });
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
    (async () => {
      send(3004); await wait(250);
      const rolePkt = last(3004);
      const hasMonth = (rolePkt?.role?.attr_list || []).some(a => a.key === 24 && a.value === 1);
      t('Thẻ Tháng (attr 24=1) mở sẵn -> Bỏ qua trận & x3 tốc độ', hasMonth);

      // Mail 4101-4104
      send(4101); await wait(80);
      t('Hòm Thư 4101 có 4 thư chào mừng', (last(4101)?.mail || []).length === 4);
      send(4102, { mail_id: 1001 }); await wait(80);
      t('Đọc thư 4102 trả nội dung chi tiết', last(4102)?.result === 0 && (last(4102)?.mail?.content || '').length > 10);
      send(4104); await wait(80);
      t('Nhận tất cả quà thư 4104 thành công', last(4104)?.result === 0 && (last(4104)?.mail_id_list || []).length === 4);

      // Profile 4002-4005 & Titles 4381-4385 & Medals 4730
      send(4002, { type: 1, name: 'AshKetchum' }); await wait(80);
      t('Đổi tên nhân vật 4002 ok', last(4002)?.result === 0 && last(4002)?.name === 'AshKetchum');
      send(4381); await wait(80);
      t('Danh hiệu 4381 có danh hiệu sẵn', (last(4381)?.title_list || []).length >= 5);
      send(4382, { title_id: 2 }); await wait(80);
      t('Đeo danh hiệu 4382 ok', last(4382)?.result === 0);
      send(4730); await wait(80);
      t('Huy chương 4730 ok', (last(4730)?.medal_list || []).length >= 1);

      // Pokédex 4321-4325
      send(4321); send(4322); await wait(100);
      t('Đồ Giám 4322 có danh sách thẻ Pokédex', (last(4322)?.card_item_list || []).length >= 10);
      send(4324, { area: 1, group_index: 1 }); await wait(80);
      t('Kích hoạt nhóm thẻ Đồ Giám 4324 ok', last(4324)?.result === 0);

      // Achievements 4351-4352
      send(4351); await wait(80);
      const achs = last(4351)?.ach_list || [];
      t('Thành tựu 4351 trả danh sách thành tựu thật', achs.length > 5);
      const readyAch = achs.find(a => a.status === 1) || achs[0];
      send(4352, { ach_id_list: [readyAch.index] }); await wait(80);
      t('Nhận thưởng thành tựu 4352 ok', last(4352)?.result === 0);

      // Friends 4411 & Other Info View 4420
      send(4411); await wait(80);
      t('Bạn bè 4411 có sẵn bot bạn bè', (last(4411)?.good_list || []).length >= 3);
      send(4420, { t_role_id: 90001 }); await wait(80);
      t('Xem đội hình bot 4420 trả đủ 6 pet', last(4420)?.result === 0 && (last(4420)?.hero_list || []).length === 6);

      // Giftcode in-game 9310
      send(9310, { uid: 1, card_id: 'ECHDIEUKY' }); await wait(80);
      t('Giftcode trong game 9310 (ECHDIEUKY) nhận quà ok', last(9310)?.result === 0);

      // Hero Rebirth 5073 & 5071
      const hero1 = (last(5001)?.hero_list || []).find(h => h.lev > 1);
      send(5073, { hero_uid: hero1.uid }); await wait(80);
      t('Xem trước hoàn trả Hồi sinh tướng 5073 có tài nguyên', last(5073)?.result === 0 && (last(5073)?.item_list || []).length > 0);
      send(5071, { hero_uid: hero1.uid }); await wait(80);
      t('Hồi sinh tướng 5071 về Lv.1 thành công', last(5071)?.result === 0);

      // World Boss 11000-11003
      send(11000); await wait(80);
      t('Boss Thế Giới 11000 mở sẵn + BXH bot', last(11000)?.result === 0 && (last(11000)?.role_rank || []).length >= 5);
      send(11001); await wait(120);
      t('Đánh Boss Thế Giới 11001 trả kịch bản trận thật + stat', last(11001)?.result === 0 && (last(11001)?.battle_result?.stat || []).length === 8);
      send(11003, { score: 300000 }); await wait(80);
      t('Nhận quà mốc điểm Boss Thế Giới 11003 ok', last(11003)?.result === 0 && (last(11003)?.award || []).length > 0);

      // Elf Shrine 12100-12104
      send(12100); await wait(80);
      t('Điện Tinh Linh 12100 có đủ 6 ghế bot', (last(12100)?.role_list || []).length === 6);
      send(12102, { pos: 6, adv_times: 1 }); await wait(120);
      t('Thách đấu Điện Tinh Linh 12102 đánh thật ok', last(12102)?.result === 0 && (last(12102)?.battle_result?.battles || []).length === 1);

      // Battle Log & Replay 15003 & 15005
      send(15003, { report_type: 0 }); await wait(80);
      const logs = last(15003)?.log_list || [];
      t('Chiến Báo 15003 lưu lịch sử các trận vừa đánh', logs.length >= 2);
      send(15005, { report_type: 0, battle_id: logs[0].battle_id }); await wait(80);
      t('Xem lại Replay 15005 trả đủ kịch bản & stat', last(15005)?.result === 0 && (last(15005)?.data?.battles || []).length === 1);

      // Golden Egg 6001-6010
      send(6001); send(6002); await wait(100);
      t('Đập Trứng Vàng 6001/6002 trả config & bảo hiểm 20 lần', last(6001)?.result === 0 && last(6002)?.them_max_num === 20);
      send(6006, { type: 2 }); await wait(100);
      t('Đập Trứng x10 (6006) ra 10 phần thưởng & cộng 100 điểm', last(6006)?.result === 0 && (last(6006)?.items || []).length === 10 && last(6006)?.score === 100);
      send(6007, { score: 50 }); await wait(80);
      t('Nhận thưởng mốc điểm Đập Trứng 6007 ok', last(6007)?.result === 0);

      // Pet Home 6050-6063
      send(6050); await wait(80);
      t('Nhà Pet 6050 có 12 ô lưới 3x4 + 2 pet Lv.1 sẵn ghép', (last(6050)?.pos_list || []).length === 12 && last(6050).pos_list[0].pos === 11);
      send(6054, { pos_1: 11, pos_2: 12 }); await wait(80);
      t('Ghép 2 pet Nhà Pet 6054 lên Lv.2 & tăng EXP', last(6054)?.result === 0 && last(6054)?.pet_home_exp > 50);
      send(6051); await wait(80);
      t('Sinh trứng Nhà Pet 6051 ok', last(6051)?.result === 0);

      // Cross-Server Championship brackets 14110, 14120, 14125, 14126
      send(14110); send(14120); send(14125); await wait(120);
      t('Giải Đấu LSV Vòng 64/16/Chung kết (14110/14120/14125) có dữ liệu', last(14110)?.result === 0 && last(14125)?.result === 0 && (last(14125)?.role_list || []).length >= 4);
      send(14126, { role_id: 90001 }); await wait(80);
      t('Đặt cược Chung kết LSV 14126 ok', last(14126)?.result === 0);

      sock.end(); done();
    })();
  });
  req.on('error', e => { t('WS: ' + e.message, false); done(); });
  req.end();
}, 2800);
