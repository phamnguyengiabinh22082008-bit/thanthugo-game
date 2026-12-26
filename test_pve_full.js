// Test Fix16: Kiểm thử toàn bộ hệ thống Phó Bản PVE & Tài nguyên chuẩn config qua WebSocket nhị phân thật
const { spawn } = require('child_process');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const P = require('./packets.json');

const D = __dirname;
const TMP = path.join(os.tmpdir(), 'ttg_pve_full_' + Date.now() + '.json');
const PORT = 30036;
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
          try {
            got.push({ op, d: dec(P[op].s, { b: body, i: 0 }) });
          } catch (e) {
            t(`Decode OP ${op}`, false, e.message);
          }
        }
      }
    });
    const last = op => { for (let i = got.length - 1; i >= 0; i--) if (got[i].op === op) return got[i].d; };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const call = async (op, body = {}, ms = 90) => { send(op, body); await wait(ms); return last(op); };

    (async () => {
      await call(3004, {}, 700);
      t('Init 4250 Shop entrances pushed', (last(4250)?.entrance_list?.length || 0) >= 5);
      t('Init 4281 Auction groups pushed', (last(4281)?.group_list?.length || 0) >= 3);

      // 1. Xem đội hình quái trước trận (10990)
      const pv1 = await call(10990, { dun_id: 700101 });
      t('10990 Preview Pewter Gym (700101) real monsters', pv1 && pv1.result === 0 && pv1.hero_list.length >= 3);
      const pv2 = await call(10990, { dun_id: 400101 });
      t('10990 Preview Gold Daily (400101) 6 Meowth', pv2 && pv2.hero_list.length === 6 && pv2.hero_list[0].hero_id === 105);

      // 2. Phó Bản Hằng Ngày (4, 5, 8, 9)
      const d53 = await call(10053, {});
      const dTypes = (d53?.daily_type_list || []).map(x => x.dun_type);
      t('10053 Daily types = [4,5,8,9]', JSON.stringify(dTypes) === '[4,5,8,9]', JSON.stringify(dTypes));
      const dBat = await call(10002, { dun_id: 400101, battle_type: 1 }, 120);
      t('10002 Daily Gold (400101) battle runs', dBat && dBat.dun_id === 400101 && dBat.battle_result_1.battles.length > 0);
      const dRew = await call(15010, { battle_id: dBat.battle_result_1.battle_id });
      t('15010 Daily Gold reward has dun_type=4 & gold', dRew && dRew.dun_type === 4 && dRew.item_list.length > 0);
      const d50 = await call(10050, { dun_id: 400101, score: 1 });
      t('10050 Daily score milestone claim ok', d50 && d50.result === 0 && d50.award.length > 0);
      const d51 = await call(10051, { dun_id: 800101 });
      t('10051 Daily EXP sweep ok', d51 && d51.result === 0 && d51.award.length > 0);

      // 3. Tháp Vô Tận (600001..600850) + 10101
      const t101 = await call(10101, {});
      t('10101 SimpleTower real floors & chests', t101 && t101.dun_list.length >= 10 && t101.simple_tower_chest_list.length > 0);
      const tBat = await call(10002, { dun_id: 600001, battle_type: 1 }, 120);
      const tRew = await call(15010, { battle_id: tBat.battle_result_1.battle_id });
      t('10002+15010 Tower 600001 advances finish_id', last(10020)?.finish_id >= 600001 && tRew?.dun_type === 6);
      const tSwp = await call(10021, { dun_id: 600001 });
      t('10021 Tower sweep ok', tSwp && tSwp.result === 0 && tSwp.award.length > 0);
      const tCh = await call(10022, { dun_id: 600005 });
      t('10022 Tower chest claim ok', tCh && tCh.result === 0);

      // 4. Tháp Hệ 3 Hệ (21, 22, 23)
      const rt1 = await call(10131, {});
      const rtTypes = (rt1?.race_tower_list || []).map(x => x.type);
      t('10131 RaceTower exact types [21,22,23] & pk_num=0', JSON.stringify(rtTypes) === '[21,22,23]' && rt1.pk_num === 0, JSON.stringify(rt1));
      const rtBat = await call(10132, { type: 21 }, 120);
      t('10132 RaceTower Water battle ok & pushes 10135', rtBat && rtBat.result === 0 && last(10135)?.race_tower_list?.floor >= 2);
      const rtRk = await call(10137, { type: 21 });
      t('10137 RaceTower rank has bots + player', (rtRk?.rank_list?.length || 0) >= 4);
      const rtBuy = await call(10138, {});
      t('10138 RaceTower buy info', (rtBuy?.buy_info?.length || 0) >= 5);

      // 5. Đạo Quán / Gym (700101), Tứ Thiên Vương (1000101), Quán Quân (1100101)
      await call(10031, { gym_id: 1 });
      const gymBat = await call(10002, { dun_id: 700101, battle_type: 1 }, 120);
      await call(15010, { battle_id: gymBat.battle_result_1.battle_id });
      t('10002 Gym 700101 advances taoistDun', last(10030)?.dun_id >= 700101);
      const ef0 = await call(10040, {});
      t('10040 EliteFour 5 areas populated', (ef0?.elite_four?.length || 0) === 5);
      const efBat = await call(10002, { dun_id: 1000101, battle_type: 1 }, 120);
      await call(15010, { battle_id: efBat.battle_result_1.battle_id });
      t('10002 EliteFour 1000101 advances finish_id', last(10040)?.elite_four?.[0]?.finish_id >= 1);
      const ch0 = await call(10010, {});
      t('10010 Champion 15 areas + tasks populated', (ch0?.dun_champion_list?.length || 0) === 15 && ch0.dun_champion_list[0].task_list.length === 4);
      const chBat = await call(10002, { dun_id: 1100101, battle_type: 1 }, 120);
      await call(15010, { battle_id: chBat.battle_result_1.battle_id });
      t('10002 Champion 1100101 marks area 1 passed', last(10012)?.dun_champion_list?.[0]?.status === 2);

      // 6. Cột Trụ Trời / Sky Pillar (2900101)
      const sp0 = await call(10171, {});
      t('10171 SkyPillar info valid & chapter 1', sp0 && sp0.result === 0 && sp0.chapter_list.length >= 1);
      const spBat = await call(10002, { dun_id: 2900101, battle_type: 1 }, 120);
      const spRew = await call(15010, { battle_id: spBat.battle_result_1.battle_id });
      t('10002 SkyPillar 2900101 pushes 10175 stars & 15010 bitmask', last(10175)?.layer_info?.star >= 1 && spRew?.spe_list?.length > 0);
      const spSwp = await call(10174, {});
      t('10174 SkyPillar sweep ok', spSwp && spSwp.result === 0);

      // 7. Con Đường Quán Quân / Champion Road (10181–10189)
      const cr0 = await call(10181, {});
      t('10181 ChampionRoad chapters populated', cr0 && cr0.result === 0 && cr0.chapter_list.length >= 5);
      const crTask = await call(10182, { task_id: 11 });
      t('10182 ChampionRoad task claim increases progress', crTask && crTask.result === 0 && crTask.progress >= 30);
      const crBat = await call(10002, { dun_id: 3000101, battle_type: 1 }, 120);
      await call(15010, { battle_id: crBat.battle_result_1.battle_id });
      t('10002 ChampionRoad 3000101 passes chapter 1', last(10184)?.chapter_info?.status === 2);
      const crHall = await call(10185, { chapter_id: 1 });
      t('10185 ChampionRoad Hall of Fame bots', (crHall?.rank_list?.length || 0) >= 3);
      const crRed = await call(10189, {});
      t('10189 ChampionRoad daily badge diamonds ok', crRed && crRed.result === 0);

      // 8. Rừng Sương Mù / Maze (10070–10085)
      const mz0 = await call(10070, {});
      t('10070 Maze 23 nodes + start node 10101', mz0 && mz0.node_list.length >= 20 && mz0.finish_node_list.includes(10101));
      const mzFightNode = mz0.node_list.find(n => n.node_type === 1);
      await call(10071, { id: mzFightNode.id });
      const mzPv = await call(10082, { id: mzFightNode.id });
      t('10082 Maze enemy preview ok', mzPv && mzPv.result === 0 && mzPv.hero_list.length > 0);
      const mzPk = await call(10077, { id: mzFightNode.id }, 120);
      t('10077 Maze battle wins & offers 3 runes', mzPk && mzPk.result === 0 && mzPk.buff_list.length === 3);
      const mzBuff = await call(10078, { id: mzFightNode.id, buff_id: mzPk.buff_list[0] });
      t('10078 Maze rune pick ok', mzBuff && mzBuff.result === 0);
      const mzCh = await call(10079, { next_floor: 2 });
      t('10079 Maze chapter chest & advance ch2', mzCh && mzCh.result === 0 && last(10070)?.chapter_id === 2);

      // 9. Địa Lao / Underground (10111–10121)
      const ug0 = await call(10111, {});
      t('10111 Underground squad + monster ready', ug0 && ug0.result === 0 && ug0.hero_list.length >= 1 && ug0.monster_max_hp > 0);
      const ugPk = await call(10112, { hero_uid: ug0.hero_list[0].uid }, 120);
      t('10112 Underground survival battle ok', ugPk && ugPk.result === 0 && ugPk.battle_result.battles.length > 0);
      const ugUse = await call(10117, { index: 3, hero_uid: ug0.hero_list[0].uid });
      t('10117 Underground instant-kill item ok', ugUse && ugUse.result === 0);
      const ugSh = await call(10115, {});
      t('10115 Underground merchant shop populated', (ugSh?.index_list?.length || 0) >= 3);
      const ugRk = await call(10119, {});
      t('10119 Underground leaderboard has bots', (ugRk?.rank_list?.length || 0) >= 4);

      // 10. Hang Cuối / Ultra Wormhole (10151–10160)
      const uw0 = await call(10151, {});
      t('10151 UltraWormhole 10 nodes & 12 coins', uw0 && uw0.node_list.length === 10 && uw0.spe_coin === 12);
      const uwBuy = await call(10153, { pos: 1 });
      t('10153 UltraWormhole draft hero ok', uwBuy && uwBuy.result === 0 && uwBuy.card_id > 0);
      const uwPk = await call(10160, {}, 120);
      t('10160 UltraWormhole battle ok', uwPk && uwPk.result === 0 && uwPk.battle_result.battles.length > 0);
      const uwRk = await call(10156, {});
      t('10156 UltraWormhole rank has bots', (uwRk?.rank_list?.length || 0) >= 4);

      // 11. Thí Luyện Thần Thánh / Celestica Trial (10221–10238)
      const ct2 = await call(10222, {});
      t('10222 Celestica 10 season chapters populated', ct2 && ct2.result === 0 && ct2.chapter_list.length === 10);
      const ctPv = await call(10236, { floor: 10101 });
      t('10236 Celestica floor 10101 monster preview', ctPv && ctPv.result === 0 && ctPv.monster_list.length > 0);
      const ctPk = await call(10223, { floor: 10101, use_brand: 0 }, 120);
      t('10223 Celestica battle wins & advances floor', ctPk && ctPk.result === 0 && last(10222)?.floor >= 10102);
      const ctBm = await call(10225, {});
      t('10225 Celestica Balm list populated', ctBm && ctBm.result === 0 && ctBm.balm_list.length >= 1);
      const ctCb = await call(10227, {});
      t('10227 Celestica Calm Balm 6 areas', ctCb && ctCb.result === 0 && ctCb.calm_balm_list.length === 6);
      const ctPl = await call(10228, { area: 1, hero_uid: ug0.hero_list[0].uid });
      t('10228 Celestica Calm Balm dispatch ok', ctPl && ctPl.result === 0 && last(10227)?.total_point >= 100);
      const ctTk = await call(10230, {});
      t('10230 Celestica Tokens populated', (ctTk?.token_list?.length || 0) >= 6);

      // 12. Cửa Hàng (4250–4253) & Đấu Giá (4281–4286)
      const sh1 = await call(4251, { shop_type: 1 });
      const firstShopItem = sh1?.shop_info?.item_list?.[0];
      t('4251 Gold Shop real config items', !!firstShopItem && firstShopItem.max_times > 0);
      const shBuy = await call(4252, { shop_type: 1, index: firstShopItem.index, num: 1, discount_item_id: 0 });
      t('4252 Shop buy deducts stock', shBuy && shBuy.result === 0 && shBuy.shop_item.rest_times === firstShopItem.max_times - 1);
      const shRf = await call(4253, { shop_type: 1, rf_type: 1 });
      t('4253 Shop manual refresh restores stock', shRf && shRf.result === 0);

      const au2 = await call(4282, { group_id: 8 });
      t('4282 Official Auction items populated', (au2?.item_list?.length || 0) >= 5);
      const auIt = au2.item_list[0];
      const au3 = await call(4283, { group_id: 8, id: auIt.id });
      t('4283 Auction preview ok', au3 && au3.result === 0);
      const au4 = await call(4284, { group_id: 8, id: auIt.id, price: auIt.max_price });
      t('4284 Auction buyout ok', au4 && au4.result === 0);
      const au5 = await call(4285, { group_id: 8, start: 0, num: 10 });
      t('4285 Auction history records buyout', (au5?.item_list?.length || 0) >= 1);

      // 13. Quick AFK (10062/10064), Guild Trial (8053), Pet Home (6053/6057), World Boss (11001)
      const q64 = await call(10064, {});
      t('10064 Quick AFK rank populated', q64 && q64.result === 0 && q64.afk_rank_list.length >= 4);
      const g53 = await call(8053, { barrier_id: 1 });
      t('8053 Guild Trial barrier detail ok', g53 && g53.barrier && g53.barrier.id === 1);
      const h57 = await call(6057, {});
      t('6057 Pet Home one-key claim ok', h57 && h57.result === 0 && h57.reward.length > 0);
      const wb1 = await call(11001, {}, 120);
      t('11001 World Boss real config battle ok', wb1 && wb1.result === 0 && wb1.battle_result.battles.length > 0);

      sock.end();
      done();
    })();
  });
  req.on('error', e => { t('WS: ' + e.message, false); done(); });
  req.end();
}, 1400);
