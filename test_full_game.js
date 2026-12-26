// Test Fix17: Kiểm thử toàn bộ các tính năng hoàn thiện 100% gameplay (không gồm sự kiện 9000-9999)
const { spawn } = require('child_process');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const P = require('./packets.json');

const D = __dirname;
const TMP = path.join(os.tmpdir(), 'ttg_full_game_' + Date.now() + '.json');
const PORT = 30037;
const INT = { int8: 1, uint8: 1, int16: 2, uint16: 2, int32: 4, uint32: 4, int64: 8, uint64: 8, number: 8 };
const prim = (t, v) => {
  if (t === 'string') { const s = Buffer.from(String(v ?? '')); const h = Buffer.alloc(2); h.writeUInt16BE(s.length); return Buffer.concat([h, s]); }
  const b = Buffer.alloc(INT[t]); v = Number(v) || 0;
  if (t === 'number') b.writeDoubleBE(v);
  else if (INT[t] === 8) b.writeBigInt64BE(BigInt(Math.trunc(v)));
  else if (t[0] === 'u') b.writeUIntBE(v >>> 0, 0, INT[t]);
  else b.writeIntBE(v, 0, INT[t]);
  return b;
};
const enc = (defs, o, out = []) => {
  for (const [n, t, s] of Object.values(defs || [])) {
    const v = o?.[n];
    if (t === 'array') {
      const a = v || [];
      out.push(a.length < 255 ? prim('uint8', a.length) : Buffer.concat([prim('uint8', 255), prim('int16', a.length)]));
      for (const x of a) (INT[s] || s === 'string') ? out.push(prim(s, x)) : enc(P[s], x, out);
    } else if (INT[t] || t === 'string') out.push(prim(t, v));
    else enc(P[t], v, out);
  }
  return out;
};
const dec = (defs, c) => {
  const o = {};
  const one = t => {
    if (t === 'string') { const n = c.b.readUInt16BE(c.i); c.i += 2 + n; return c.b.toString('utf8', c.i - n, c.i); }
    if (!INT[t]) return dec(P[t], c);
    const n = INT[t], i = c.i; c.i += n;
    return t === 'number' ? c.b.readDoubleBE(i) : n === 8 ? Number(c.b.readBigInt64BE(i)) : t[0] === 'u' ? c.b.readUIntBE(i, n) : c.b.readIntBE(i, n);
  };
  for (const [n, t, s] of Object.values(defs || [])) {
    if (t === 'array') {
      let l = one('uint8'); if (l === 255) l = one('int16');
      o[n] = Array.from({ length: l }, () => one(s));
    } else o[n] = one(t);
  }
  return o;
};
const pkt = (op, o) => {
  const b = Buffer.concat(enc(P[op].c, o));
  const h = Buffer.alloc(7); h.writeUInt32BE(7 + b.length); h.writeUInt16BE(op, 4);
  return Buffer.concat([h, b]);
};
const mask = d => {
  const n = d.length, m = Buffer.from([1, 2, 3, 4]), hd = Buffer.alloc(n < 126 ? 2 : 4);
  hd[0] = 0x82;
  if (n < 126) hd[1] = 128 | n; else { hd[1] = 128 | 126; hd.writeUInt16BE(n, 2); }
  const pl = Buffer.from(d); for (let i = 0; i < n; i++) pl[i] ^= m[i & 3];
  return Buffer.concat([hd, m, pl]);
};

let ok = true, passCnt = 0, failCnt = 0;
const t = (name, cond, detail) => {
  if (cond) { passCnt++; console.log('ĐẠT  ' + name); }
  else { failCnt++; ok = false; console.log('LỖI  ' + name + (detail ? ' -> ' + detail : '')); }
};

const srv = spawn(process.execPath, ['server.js'], { cwd: D, env: { ...process.env, PORT, TTG_SAVE: TMP } });
let srvErr = '';
srv.stderr.on('data', d => { srvErr += d.toString(); });
const done = () => {
  srv.kill('SIGKILL');
  try { fs.rmSync(TMP, { force: true }); } catch {}
  if (srvErr.trim()) console.log('SERVER STDERR:\n' + srvErr.trim());
  console.log(`\nKẾT QUẢ: ${passCnt} ĐẠT / ${failCnt} LỖI`);
  process.exit(ok ? 0 : 1);
};

setTimeout(() => {
  const req = http.request({
    host: '127.0.0.1', port: PORT,
    headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') },
  });
  req.on('upgrade', (res, sock) => {
    let buf = Buffer.alloc(0), data = Buffer.alloc(0);
    const got = [];
    const send = (op, o) => sock.write(mask(pkt(op, o)));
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
          const l = data.readUInt32BE(0), op = data.readUInt16BE(4), body = data.subarray(7, l);
          data = data.subarray(l);
          try { got.push({ op, d: dec(P[op].s, { b: body, i: 0 }) }); }
          catch (e) { t(`Decode OP ${op}`, false, e.message); }
        }
      }
    });
    const last = op => { for (let i = got.length - 1; i >= 0; i--) if (got[i].op === op) return got[i].d; };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const call = async (op, body = {}, ms = 90) => { send(op, body); await wait(ms); return last(op); };

    (async () => {
      await call(3004, {}, 900);

      // 1. Tiện ích, Hộp tự chọn, Bàn tay vàng, Trứng mới, Chat
      const gh1 = await call(4651, {});
      t('4651 Golden Hand 3 tiers', gh1 && gh1.golden_hand_tier_list.length === 3);
      const gh2 = await call(4652, { tier: 1 });
      t('4652 Golden Hand draw tier 1 ok', gh2 && gh2.result === 0 && gh2.golden_hand_info.coin_num > 0);
      const chPv = await call(4030, { item_id: 1 });
      t('4030 Hero choice box preview', chPv && chPv.result === 0 && chPv.card_id.length >= 5);
      const chPk = await call(4031, { item_id: 0, card_id: chPv.card_id[0] });
      t('4031 Hero choice box spawns pet', chPk && chPk.result === 0);
      const bagBuy = await call(4033, { buy_num: 5 });
      t('4033 Expand Hero Bag +5 slots', bagBuy && bagBuy.result === 0 && bagBuy.all_buy_num === 5);
      const eqCh = await call(4036, { item_id: 0, num: 1, choose_item_id: 71081 });
      t('4036 Eqm choice box ok', eqCh && eqCh.result === 0 && eqCh.item_list.length === 1);
      const decSet = await call(4682, { status: 1 });
      t('4682 Auto decompose toggle ok', decSet && decSet.result === 0 && decSet.status === 1);
      const chat1 = await call(4201, { chan: 1, content: 'Hello Thần Thú GO!', is_sys_chat: 0 });
      t('4201 World chat + bot reply', chat1 && chat1.result === 0 && last(4202)?.content_list?.length >= 1);
      const priv1 = await call(4213, { t_role_id: 100001, content: 'Solo không?' });
      t('4213 Private chat + bot reply', priv1 && priv1.result === 0 && last(4212)?.chat_list?.length >= 2);
      const ne1 = await call(6077, {});
      t('6077 New Egg config & shop loaded', ne1 && ne1.preview_card_list.length >= 1 && ne1.egg_shop_list.length >= 10);
      const neDraw = await call(6073, { type: 2, sub_type: 1 });
      t('6073 New Egg x10 draw ok', neDraw && neDraw.result === 0 && neDraw.items.length === 10);
      const neShop = await call(6075, { index: 1, num: 1 });
      t('6075 New Egg shop buy ok', neShop && neShop.result === 0);

      // 2. Công Viên Safari & Kỳ Ngộ
      const pk2 = await call(4470, {});
      t('4470 Park Plus 6 areas', pk2 && pk2.area_list.length >= 6);
      const pkBat = await call(4472, { area_id: 1 }, 120);
      t('4472 Park Plus area battle ok', pkBat && pkBat.result === 0 && pkBat.battle_result.battles.length > 0);
      const pkEv = await call(4480, {});
      t('4480 Park Plus events (Rocket/Mon/Chest/Shop)', pkEv && pkEv.rocket_source_list.length >= 1 && pkEv.mon_source_list.length >= 1 && pkEv.chest_list.length >= 1);
      const rkBat = await call(4488, { id: pkEv.rocket_source_list[0].id }, 120);
      t('4488 Park Rocket battle ok', rkBat && rkBat.result === 0);
      const mnBat = await call(4502, { id: pkEv.mon_source_list[0].id }, 120);
      t('4502 Park Wild Mon battle ok', mnBat && mnBat.result === 0);
      const chOpen = await call(4506, { id: pkEv.chest_list[0].id, open_type: 1 });
      t('4506 Park Lucky Chest open ok', chOpen && chOpen.result === 0 && chOpen.item.length > 0);
      const mt0 = await call(4600, {});
      t('4600 Meet 3 random events ready', mt0 && mt0.event_list.length === 3);
      const mtAdm = await call(4602, { id: mt0.event_list[0].id });
      t('4602 Meet Admire rewards ok', mtAdm && mtAdm.result === 0 && mtAdm.item_list.length > 0);

      // 3. Tháp Chiến Đấu & Hải Đảo cũ & Đảo Du Hành & Đảo Chiến Bang Mới
      const btBat = await call(14004, {}, 120);
      t('14004 Battle Tower fight ok', btBat && btBat.result === 0 && btBat.battle_result.battles.length > 0);
      const btRew = await call(14006, { stage_id: 3, type: 1 });
      t('14006 Battle Tower stage chest ok', btRew && btRew.result === 0);
      const isl2 = await call(14072, { cur_page: 1 });
      t('14072 Old Cross Island nodes populated', isl2 && isl2.node_list.length === 6);
      const islPk = await call(14074, { id: 1, role_id: 100001 }, 120);
      t('14074 Old Cross Island occupy battle ok', islPk && islPk.result === 0);
      const itDuns = await call(14192, { floor: 1 });
      t('14192 Island Travel floor 1 duns populated', itDuns && itDuns.dun_list.length >= 5);
      const itBat = await call(14183, { dun_id: itDuns.dun_list[0].dun_id }, 120);
      t('14183 Island Travel battle ok', itBat && itBat.result === 0 && itBat.battle_result.battles.length > 0);
      const inList = await call(14323, { area_id: 1 });
      t('14323 Cross Island New area 1 islands', inList && inList.island_list.length >= 5);
      const inPve = await call(14341, { id: inList.island_list[0].id, team_id: 1, cost_num: 1 }, 120);
      t('14341 Cross Island New PVE battle ok', inPve && inPve.result === 0);
      const inPvp = await call(14342, { id: inList.island_list[0].id, team_id: 1, cost_num: 1 }, 120);
      t('14342 Cross Island New PVP battle ok', inPvp && inPvp.result === 0);

      // 4. Thiên Thang, Địa Lao Mới & Giải Vô Địch Thế Giới
      const ladMatch = await call(14282, {});
      t('14282 Level Ladder match bot ok', ladMatch && ladMatch.result === 0 && ladMatch.target_hero_list.length > 0);
      const ladBat = await call(14287, {}, 120);
      t('14287 Level Ladder battle ok', ladBat && ladBat.result === 0 && ladBat.battle_result.battles.length > 0);
      const ladLog = await call(14285, {});
      t('14285 Level Ladder battle log recorded', ladLog && ladLog.battle_log_list.length >= 1);

      const unInfo = await call(14351, {});
      t('14351 Underground New PVE info & hires', unInfo && unInfo.result === 0 && unInfo.hire_list.length >= 1);
      const unBat = await call(14357, {}, 120);
      t('14357 Underground New PVE battle ok', unBat && unBat.result === 0);
      const unGuess = await call(14368, {});
      t('14368 Underground New Ring Guess active', unGuess && unGuess.result === 0 && unGuess.atk.hero_list.length > 0);
      const unBet = await call(14365, { target_id: unGuess.atk.role_id });
      t('14365 Underground New Ring Guess bet ok', unBet && unBet.result === 0);
      const unPvpM = await call(14372, {});
      t('14372 Underground New PVP match ok', unPvpM && unPvpM.result === 0);
      const unPvpB = await call(14377, {}, 120);
      t('14377 Underground New PVP battle ok', unPvpB && unPvpB.result === 0);

      const wtInfo = await call(14391, {});
      t('14391 World Tournament info ok', wtInfo && wtInfo.result === 0 && wtInfo.cur_dun_id === 3301001);
      const wtPve = await call(14394, { battle_type: 1 }, 120);
      t('14394 World Tournament PVE battle advances dun', wtPve && wtPve.result === 0 && last(14391)?.cur_dun_id > 3301001);
      const wtLot = await call(14405, { type: 1, num: 10 });
      t('14405 World Tournament Lottery x10 ok', wtLot && wtLot.result === 0 && wtLot.reward.length === 10);

      sock.end();
      done();
    })();
  });
  req.on('error', e => { t('WS: ' + e.message, false); done(); });
  req.end();
}, 1400);
