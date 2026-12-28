// Test tổng hợp Fix29: Âm thanh gốc (27 MP3) + 7 lỗi lớn (Lv trận thật, Triệu hồi Origin 5221 + lưu qua reload,
// Hiển thị Quà VIP 4341/4342 qua reload, Tiến hóa Thần Khí 5151 trừ nguyên liệu, Ghép mảnh 4028 báo ngay + xóa 0,
// Cường hóa Thần Khí 5152 đúng EXP 1M & lên cấp, Code MAXVIP20 & NANGSAO999 lên thẳng VIP 20 + Lv.200).
const { spawn } = require('child_process'), http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const P = require('./packets.json'), DH = require('./dun_helper');
const D = __dirname, PORT = 30047;
const TMP = path.join(os.tmpdir(), 'ttg_f29_' + Date.now() + '.json');
const TMP_DIR = path.join(os.tmpdir(), 'ttg_f29_dir_' + Date.now());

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

const getRaw = p => new Promise((res, rej) => {
  http.get({ host: '127.0.0.1', port: PORT, path: p }, r => {
    const chunks = []; r.on('data', c => chunks.push(c));
    r.on('end', () => res({ st: r.statusCode, ct: r.headers['content-type'] || '', len: Buffer.concat(chunks).length }));
  }).on('error', rej);
});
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
    sock.on('error', () => {});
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
    const last = op => { for (let i = got.length - 1; i >= 0; i--) if (got[i].op === op) return got[i].d; };
    res({ send, callOp, last, got, wait, close: () => sock.end() });
  });
  req.on('error', rej);
  req.end();
});

const startSrv = () => spawn(process.execPath, ['server.js'], { cwd: D, env: { ...process.env, PORT, TTG_SAVE: TMP, TTG_DATA_DIR: TMP_DIR } });

(async () => {
  let srv = startSrv();
  const cleanup = () => {
    try { srv.kill('SIGKILL'); } catch {}
    try { fs.rmSync(TMP, { force: true }); } catch {}
    try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
  };
  await new Promise(r => setTimeout(r, 2200));

  try {
    // 0. Kiểm tra phục vụ âm thanh gốc (BGM + SFX) 200 OK audio/mpeg
    const sndChecks = [
      '/resource/assets/sounds/background/mainscene.mp3',
      '/resource/assets/sounds/background/battle.mp3',
      '/resource/assets/sounds/effect/btn.mp3',
      '/resource/assets/sounds/effect/attack.mp3',
      '/resource/assets/sounds/effect/skill1.mp3',
      '/resource/assets/sounds/effect/win.mp3',
      '/resource/assets/sounds/effect/lose.mp3',
      '/resource/assets/sounds/effect/pikaqiu.mp3',
    ];
    let sndOk = 0;
    for (const u of sndChecks) {
      const r = await getRaw(u);
      if (r.st === 200 && r.ct.includes('audio/mpeg') && r.len > 200) sndOk++;
    }
    t('0. Server phục vụ âm thanh MP3 gốc 200 OK (BGM + SFX)', sndOk === sndChecks.length, `${sndOk}/${sndChecks.length}`);

    // Đăng ký tài khoản mới Lv.1 VIP 0
    const reg = await postJson('/api/auth/register', { username: 'tester29', password: '123456', confirmPassword: '123456' });
    t('Đăng ký tài khoản tester29 ok', !!reg.ok && !!reg.token);

    let ws = await connectWs(reg.token);
    await ws.callOp(3004, {});
    await ws.wait(250);

    // 1. Lỗi #1: Kiểm tra cấp độ thật trong trận (Pichu Lv.1 vs Ải 1-1 quái Lv.1, KHÔNG mặc định 100!)
    const b1 = await ws.callOp(10002, { dun_id: 100101, battle_type: 1 });
    const actors1 = b1?.battle_result_1?.battles?.[0]?.actors || [];
    const myAct1 = actors1.filter(a => a.camp === 1), foeAct1 = actors1.filter(a => a.camp === 2);
    t('1a. Trận Ải 1-1: Pichu bên mình hiện đúng Lv.1 (không mặc định 100)', myAct1.length === 1 && myAct1[0].lv === 1, JSON.stringify(myAct1.map(a => a.lv)));
    t('1b. Trận Ải 1-1: Quái ải hiện đúng Lv.1 theo dun_monster_json', foeAct1.length === 2 && foeAct1.every(a => a.lv === 1), JSON.stringify(foeAct1.map(a => a.lv)));

    // Kiểm tra Ải cao hơn (5-1 -> Lv.36, 20-1 -> Lv.115) tăng đều cấp & lực chiến
    const d5 = DH.buildOriginalCampaignFormation(100501, 50);
    const d20 = DH.buildOriginalCampaignFormation(102001, 200);
    t('1c. Càng lên ải cao quái càng Lv cao & càng mạnh (1-1 < 5-1 Lv.36 < 20-1 Lv.115)',
      d5.units[0].lev === 36 && d20.units[0].lev === 115 && d20.units[0].power > d5.units[0].power);

    // 7. Nhập code MAXVIP20 -> Lên thẳng VIP 20 + Full Lv.200 + Siêu tài nguyên!
    const gcMax = await ws.callOp(9310, { uid: 4, card_id: 'MAXVIP20' });
    await ws.wait(120);
    const roleAttrs = ws.got.filter(x => x.op === 4001).flatMap(x => x.d.attr_list || []);
    const levNow = roleAttrs.filter(a => a.key === 4).slice(-1)[0]?.value;
    const vipExpNow = roleAttrs.filter(a => a.key === 6).slice(-1)[0]?.value;
    t('7a. Code MAXVIP20 nâng thẳng Tài Khoản lên Full Lv.200 & VIP 20 (1,000,000 EXP)',
      gcMax?.result === 0 && levNow === 200 && vipExpNow >= 1000000, `lev=${levNow}, vipExp=${vipExpNow}`);

    // Nhập thêm NANGSAO999 & TRANGBI999 & ORIGIN999
    t('7b. Code NANGSAO999 thành công', (await ws.callOp(9310, { uid: 4, card_id: 'NANGSAO999' }))?.result === 0);
    t('Nhập TRANGBI999 & ORIGIN999 thành công',
      (await ws.callOp(9310, { uid: 4, card_id: 'TRANGBI999' }))?.result === 0 &&
      (await ws.callOp(9310, { uid: 4, card_id: 'ORIGIN999' }))?.result === 0);

    // Nâng Pichu lên Lv.25 rồi đánh ải 1-2 -> kiểm tra lv trận là 25 (theo cấp thật của pet!)
    const myHeroes = (await ws.callOp(5001, {})).hero_list || [];
    const pichu = myHeroes.find(h => h.hero_id === 123);
    for (let i = 0; i < 24; i++) await ws.callOp(5003, { hero_uid: pichu.uid });
    const b2 = await ws.callOp(10002, { dun_id: 100102, battle_type: 1 });
    const myAct2 = (b2?.battle_result_1?.battles?.[0]?.actors || []).find(a => a.camp === 1);
    t('1d. Nâng Pichu lên Lv.25 -> vào trận hiện đúng Lv.25', myAct2 && myAct2.lv === 25, JSON.stringify(myAct2 && myAct2.lv));

    // 2. Lỗi #2: Triệu hồi Origin Zacian (305) trực tiếp bằng 5221 + Ghép Origin Rayquaza (301) bằng 4028
    const bag0 = (await ws.callOp(4021, {})).bag_list || [];
    const zacShardsBefore = bag0.find(x => x.id === 41005)?.num || 0;
    const actZac = await ws.callOp(5221, { hero_id: 305 });
    const bag1 = (await ws.callOp(4021, {})).bag_list || [];
    const zacShardsAfter = bag1.find(x => x.id === 41005)?.num || 0;
    t('2a. Triệu hồi Origin Zacian (5221) thành công & trừ đúng 50 mảnh 41005',
      actZac?.result === 0 && actZac.hero_uid > 0 && zacShardsAfter === zacShardsBefore - 50,
      `res=${actZac?.result} uid=${actZac?.hero_uid} shards=${zacShardsBefore}->${zacShardsAfter}`);

    // 5. Lỗi #5: Ghép mảnh 41001 (Origin Rayquaza) -> 4001 PHẢI đến TRƯỚC 4028!
    const sIdx = ws.got.length;
    const compRay = await ws.callOp(4028, { item_id: 41001, target_num: 1 });
    const slice = ws.got.slice(sIdx);
    const idx4001 = slice.findIndex(x => x.op === 4001 && (x.d.hero_list || []).some(h => h.hero_id === 301));
    const idx4028 = slice.findIndex(x => x.op === 4028);
    t('5a. Ghép mảnh 4028 gửi 4001 (thêm pet) TRƯỚC 4028 để client cập nhật ngay không cần reload',
      compRay?.result === 0 && idx4001 >= 0 && idx4028 > idx4001, `idx4001=${idx4001}, idx4028=${idx4028}`);

    // Ghép hết toàn bộ mảnh 40079 (Mimikyu 300 mảnh = 6 con) -> kiểm tra del_item_list xóa sạch 40079!
    const sIdx2 = ws.got.length;
    const compAll = await ws.callOp(4028, { item_id: 40079, target_num: 6 });
    const del40079 = ws.got.slice(sIdx2).some(x => x.op === 4001 && (x.d.del_item_list || []).includes(40079));
    t('5b. Ghép hết mảnh 40079 gửi del_item_list (không để lại ô số lượng 0)', compAll?.result === 0 && del40079);

    // 3. Lỗi #3: Nhận quà VIP 15 & VIP 20 -> trả 4342 result=0 & cập nhật 4341!
    const v15 = await ws.callOp(4342, { vip_lev: 15 });
    const v20 = await ws.callOp(4342, { vip_lev: 20 });
    t('3a. Nhận Quà VIP 15 & VIP 20 thành công (4342)', v15?.result === 0 && v20?.result === 0);

    // 4. Lỗi #4: Tiến hóa Trang bị Đỏ 6★ (71163 -> 72131 qua 5151) PHẢI trừ 10 Đá 72001 & tháo 71163!
    await ws.callOp(5101, { hero_uid: pichu.uid, item_uid: 71163 });
    const bagPreEvo = (await ws.callOp(4021, {})).bag_list || [];
    const st72001Before = bagPreEvo.find(x => x.id === 72001)?.num || 0;
    const evo5151 = await ws.callOp(5151, { adv_god_item_id: 72131, hero_uid: pichu.uid });
    const bagPostEvo = (await ws.callOp(4021, {})).bag_list || [];
    const st72001After = bagPostEvo.find(x => x.id === 72001)?.num || 0;
    const newAdv = bagPostEvo.find(x => x.id === 72131 && x.adv_god_info?.[0]?.hero_uid === pichu.uid);
    t('4. Tiến hóa Thần Khí 5151 trừ đúng 10 Đá 72001 & đeo 72131 cho pet',
      evo5151?.result === 0 && st72001After === st72001Before - 10 && !!newAdv,
      `72001:${st72001Before}->${st72001After}, advUid=${newAdv?.uid}`);

    // 6. Lỗi #6: Cường hóa Thần Khí 5152 (7 viên 72012 = +7,000,000 EXP -> Lv.1 lên thẳng Lv.2 dư 400,000 EXP, trừ 7 viên 72012!)
    const expBefore = bagPostEvo.find(x => x.id === 72012)?.num || 0;
    const strenItems = Array.from({ length: 7 }, () => ({ id: 72012, num: 1 }));
    const st5152 = await ws.callOp(5152, { item_uid: newAdv.uid, item_list: strenItems });
    const bagPostStren = (await ws.callOp(4021, {})).bag_list || [];
    const expAfter = bagPostStren.find(x => x.id === 72012)?.num || 0;
    const advAfter = bagPostStren.find(x => x.uid === newAdv.uid);
    const aInfo = advAfter?.adv_god_info?.[0];
    t('6. Cường hóa Thần Khí 5152 cộng đúng 7M EXP (Lv.1 -> Lv.2, exp=400000) & trừ 7 đá 72012',
      st5152?.result === 0 && aInfo?.god_lev === 2 && aInfo?.god_exp === 400000 && expAfter === expBefore - 7,
      `lev=${aInfo?.god_lev} exp=${aInfo?.god_exp} 72012:${expBefore}->${expAfter}`);

    ws.close();

    // 2b & 3b: KHỞI ĐỘNG LẠI SERVER (thoát ra vào lại) -> XÁC NHẬN KHÔNG MẤT TƯỚNG ORIGIN & KHÔNG RESET QUÀ VIP!
    srv.kill('SIGKILL');
    await new Promise(r => setTimeout(r, 800));
    srv = startSrv();
    await new Promise(r => setTimeout(r, 2200));

    const login = await postJson('/api/auth/login', { username: 'tester29', password: '123456' });
    const ws2 = await connectWs(login.token);
    await ws2.callOp(3004, {});
    await ws2.wait(300);

    const role2 = ws2.last(3004)?.role;
    const heroes2 = ws2.last(5001)?.hero_list || [];
    const vip4341 = ws2.last(4341)?.vip_draw_gift_list || [];
    const zac2 = heroes2.find(h => h.hero_id === 305);
    const ray2 = heroes2.find(h => h.hero_id === 301);

    t('2b. Thoát ra vào lại (restart server): vẫn giữ nguyên Origin Zacian & Rayquaza (state=1)',
      !!zac2 && zac2.origin_info?.state === 1 && !!ray2 && ray2.origin_info?.state === 1,
      `zac=${zac2?.uid}:${zac2?.origin_info?.state} ray=${ray2?.uid}:${ray2?.origin_info?.state}`);
    t('3b. Thoát ra vào lại (restart server): 4341 giữ đúng VIP 15 & VIP 20 đã nhận (không bị chấm đỏ lại)',
      vip4341.includes(15) && vip4341.includes(20), JSON.stringify(vip4341));
    t('7c. Thoát ra vào lại (restart server): giữ nguyên Full Lv.200 & VIP 20',
      role2?.lev === 200 && role2?.vip_lev === 20, `lev=${role2?.lev} vip=${role2?.vip_lev}`);

    ws2.close();
  } catch (e) {
    t('Exception: ' + e.message, false);
  } finally {
    cleanup();
    console.log(`TỔNG FIX29 TEST: ${passN}/${totalN} ĐẠT`);
    process.exit(ok ? 0 : 1);
  }
})();
