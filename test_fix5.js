// Test tổng hợp 5 lỗi/tính năng lớn (fix5):
// 1) iconfix & bonesfix khớp 1-1 cho 19 pet Shiny/Origin/Shadow
// 2) Chiến đấu: ưu tiên đánh hàng trước dưới->trên (pos 6->5->4->3->2->1), nộ khởi đầu 50 (nửa thanh) + đánh 1 hiệp đủ nộ + bị đánh tăng nộ
// 3) Bot PvP (BXH 7002-7005, Đấu Trường 12001-12020, Võ Đài LSV 14050-14063, Giải Đấu LSV 14101-14161) & Demo Clan (8000-8103)
// 4) Tăng cấp, đột phá mốc (20/40/60/80/100...), nút Tăng nhanh POST /api/quick_level, nâng sao với bản sao & phôi
const { spawn } = require('child_process'), http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const P = require('./packets.json'), IF = require('./iconfix'), BF = require('./bonesfix'), B = require('./battle'), TB = require('./evo_tables.json').cards;
const D = __dirname, WEB = path.join(D, 'web'), TMP = path.join(os.tmpdir(), 'ttg_fix5_' + Date.now() + '.json'), PORT = 30029;
const INT = { int8: 1, uint8: 1, int16: 2, uint16: 2, int32: 4, uint32: 4, int64: 8, uint64: 8, number: 8 };
const prim = (t, v) => { if (t === 'string') { const s = Buffer.from(String(v ?? '')), h = Buffer.alloc(2); h.writeUInt16BE(s.length); return Buffer.concat([h, s]); } const b = Buffer.alloc(INT[t]); v = Number(v) || 0; if (t === 'number') b.writeDoubleBE(v); else if (INT[t] === 8) b.writeBigInt64BE(BigInt(Math.trunc(v))); else if (t[0] === 'u') b.writeUIntBE(v >>> 0, 0, INT[t]); else b.writeIntBE(v, 0, INT[t]); return b; };
const enc = (defs, o, out = []) => { for (const [n, t, s] of Object.values(defs || [])) { const v = o?.[n]; if (t === 'array') { const a = v || []; out.push(a.length < 255 ? prim('uint8', a.length) : Buffer.concat([prim('uint8', 255), prim('int16', a.length)])); for (const x of a) (INT[s] || s === 'string') ? out.push(prim(s, x)) : enc(P[s], x, out); } else if (INT[t] || t === 'string') out.push(prim(t, v)); else enc(P[t], v, out); } return out; };
const dec = (defs, c) => { const o = {}; const one = t => { if (t === 'string') { const n = c.b.readUInt16BE(c.i); c.i += 2 + n; return c.b.toString('utf8', c.i - n, c.i); } if (!INT[t]) return dec(P[t], c); const n = INT[t], i = c.i; c.i += n; return t === 'number' ? c.b.readDoubleBE(i) : n === 8 ? Number(c.b.readBigInt64BE(i)) : t[0] === 'u' ? c.b.readUIntBE(i, n) : c.b.readIntBE(i, n); }; for (const [n, t, s] of Object.values(defs || [])) { if (t === 'array') { let l = one('uint8'); if (l === 255) l = one('int16'); o[n] = Array.from({ length: l }, () => one(s)); } else o[n] = one(t); } return o; };
const pkt = (op, o) => { const b = Buffer.concat(enc(P[op].c, o)), h = Buffer.alloc(7); h.writeUInt32BE(7 + b.length); h.writeUInt16BE(op, 4); return Buffer.concat([h, b]); };
const mask = d => { const n = d.length, m = Buffer.from([1, 2, 3, 4]), hd = Buffer.alloc(n < 126 ? 2 : 4); hd[0] = 0x82; if (n < 126) hd[1] = 128 | n; else { hd[1] = 128 | 126; hd.writeUInt16BE(n, 2); } const pl = Buffer.from(d); for (let i = 0; i < n; i++) pl[i] ^= m[i & 3]; return Buffer.concat([hd, m, pl]); };
const postJson = (p, body) => new Promise((res, rej) => {
  const data = JSON.stringify(body || {});
  const q = http.request({ host: '127.0.0.1', port: PORT, path: p, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } }, r => {
    let s = ''; r.on('data', c => s += c); r.on('end', () => { try { res(JSON.parse(s)); } catch { res({}); } });
  });
  q.on('error', rej); q.write(data); q.end();
});

let ok = true; const t = (n, c, ex) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + n + (ex !== undefined ? ' (' + ex + ')' : '')); if (!c) ok = false; };

// 1) Unit test #1: 3 Chí Tôn (186/187/188) + 2 Origin (301/302) + Flash Charizard (176) dùng 100% xương gốc studio (không AI/tự dựng!), 12 Flash & 4 Origin còn lại đồng bộ chuẩn studio
const ST = require('./star_tables.json');
const headM = IF.load(WEB), haveB = BF.scan(WEB), bf = BF.build(haveB), hm = IF.getHeadMaps();
const REAL_STUDIO = [176, 186, 187, 188, 301, 302];
let ownOk = 0;
REAL_STUDIO.forEach(hid => {
  const cards = Object.entries(TB).filter(([c]) => Math.floor(+c / 10000) === hid);
  const bonesOk = cards.length > 0 && cards.every(([, r]) => haveB.has(r[9]) && !bf.map[r[9]]);
  if (bonesOk) ownOk++;
});
t('#1a 6/6 Chí Tôn (Wobbuffet/Mimikyu/Psyduck) + Origin Rayquaza/Lugia + Flash Charizard dùng 100% xương gốc studio', ownOk === REAL_STUDIO.length, `${ownOk}/${REAL_STUDIO.length}, totalStudio=${haveB.size}`);

let matchAll = 0, aliasChecked = 0;
Object.entries(IF.HERO_ALIAS).forEach(([hid, al]) => {
  if (REAL_STUDIO.includes(+hid)) return; // những con đã có xương gốc studio thì giữ nguyên xương gốc
  aliasChecked++;
  const show = String(hid).padStart(3, '0') + '01';
  const hp = IF.pick(show, headM);
  const headCode = hp ? path.basename(hp).slice(0, 5) : '';
  const headHero = hm.headToHero[headCode] || +headCode.slice(0, 3);
  const firstCard = Object.entries(TB).find(([c]) => Math.floor(+c / 10000) === +hid);
  const bCode = firstCard ? (bf.map[firstCard[1][9]] || firstCard[1][9]) : '';
  const targetBones = new Set(Object.entries(TB).filter(([c]) => Math.floor(+c / 10000) === al.to).map(([, r]) => r[9]));
  if (headHero === al.to && targetBones.has(bCode)) matchAll++;
});
t('#1b 16/16 Flash & Origin chưa có trên CDN 2022-01 đồng bộ chuẩn xương/ảnh gốc studio (0 model tự dựng)', matchAll === aliasChecked, `match=${matchAll}/${aliasChecked}`);

// 1c) Hiệu ứng trận đấu: Zapdos hh4007 -> hh1001 (tia sét vàng chuẩn, hết hình chữ nhật) + 3 Chí Tôn & toàn bộ hiệu ứng gốc studio chạy nguyên bản 100%
const effM = BF.buildEffectMap(WEB);
const realStudioFx = ['de2089','dhh2089','de2090','dhh2090','hh2090','de2091','e2091','hh2091','de2050','de2055','de2054','bg007'];
const realFxOk = realStudioFx.every(k => !effM[k]);
const cleanFx = realFxOk && effM.hh4007 === 'hh1001' && effM.bg012 === 'bg003' && effM.bg015 === 'bg003';
t('#1c hiệu ứng battle: Zapdos hh4007->hh1001 + 100% file gốc studio (Wobbuffet/Mimikyu/Psyduck, Kyogre/Celebi/bg007 nguyên bản)', cleanFx, `realFx=${realFxOk},de2089=${effM.de2089},hh4007=${effM.hh4007},bg012=${effM.bg012}`);

// 2) Unit test #2: thứ tự ưu tiên 6->5->4->3->2->1 + nộ khởi đầu 50 + bị đánh tăng nộ
const U = pos => ({ index: pos, pos, hp: 100, hpMax: 100, atk: 10, spatk: 10, st: [] });
const order = [];
let foes = [1, 2, 3, 4, 5, 6].map(U);
while (foes.length) {
  const hit = B.TG.pick({ k: 'single', n: 1 }, foes)[0];
  order.push(hit.pos);
  foes = foes.filter(x => x.pos !== hit.pos);
}
t('#2 thứ tự ưu tiên đánh đơn thể = [6,5,4,3,2,1] (hàng trước dưới->trên, rồi hàng sau)', order.join(',') === '6,5,4,3,2,1', order.join(','));
{
  const sim = B.simulate(
    [{ card: 1010101, pos: 6, attr: { 1: 500000, 2: 5000, 3: 1000, 35: 5000, 36: 1000, 24: 200 }, sk: { normal: 103107, big: 203107 } }],
    [{ card: 1010101, pos: 6, attr: { 1: 500000, 2: 5000, 3: 1000, 35: 5000, 36: 1000, 24: 100 }, sk: { normal: 103107, big: 203107 } }]
  );
  const a0 = sim.actors[0].attr_list.find(x => x.key === 26).value;
  const a1 = sim.actors[1].attr_list.find(x => x.key === 26).value;
  const r1evs = sim.bigRounds[0].rounds[0].skill_event;
  const r2evs = sim.bigRounds[1].rounds[0].skill_event;
  const hitAnger = r1evs[0].event.some(e => e.index === 2 && e.attr_change.some(a => a.attr_type === 26 && a.value_change > 0));
  const r2Ult = r2evs.some(e => e.index[0] === 1 && e.skill_id === 203107);
  t('#2 nộ khởi đầu = 50 (nửa thanh), bị đánh tăng nộ, hiệp 2 tung đại chiêu', a0 === 50 && a1 === 50 && hitAnger && r2Ult, `a0=${a0},hitA=${hitAnger},r2Ult=${r2Ult}`);
  const sc = B.buildScript(sim);
  const st1 = sc.battle_result_1.stat;
  const types = new Set(st1.map(x => x.type));
  const dmg1 = st1.find(x => x.type === 1 && x.camp === 1)?.rank_list?.[0]?.value || 0;
  const tank2 = st1.find(x => x.type === 2 && x.camp === 2)?.rank_list?.[0]?.value || 0;
  t('#3 Thống kê sau trận có đủ 4 tab (1/5/2/3) x 2 phe, DMG & Chịu DMG > 0', st1.length === 8 && types.has(1) && types.has(5) && types.has(2) && types.has(3) && dmg1 > 0 && tank2 > 0, `entries=${st1.length},dmg=${dmg1},tank=${tank2}`);
}

// 3) Integration test #4 & #5 qua server thật (WS + HTTP)
const srv = spawn(process.execPath, ['server.js'], { cwd: D, env: { ...process.env, PORT, TTG_SAVE: TMP } });
const done = () => { srv.kill('SIGKILL'); try { fs.rmSync(TMP, { force: true }); } catch {} console.log(ok ? '\nKẾT QUẢ: TẤT CẢ ĐẠT' : '\nCÓ LỖI'); process.exit(ok ? 0 : 1); };

setTimeout(() => {
  const req = http.request({ host: '127.0.0.1', port: PORT, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') } });
  req.on('upgrade', (res, sock) => {
    let buf = Buffer.alloc(0), data = Buffer.alloc(0); const got = [];
    const send = (op, o) => sock.write(mask(pkt(op, o)));
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (buf.length < 2) return; let n = buf[1] & 127, i = 2;
        if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; }
        else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); i = 10; }
        if (buf.length < i + n) return;
        const pl = buf.subarray(i, i + n); buf = buf.subarray(i + n); data = Buffer.concat([data, pl]);
        while (data.length >= 7 && data.length >= data.readUInt32BE(0)) {
          const l = data.readUInt32BE(0), op = data.readUInt16BE(4), body = data.subarray(7, l); data = data.subarray(l);
          got.push({ op, d: dec(P[op].s, { b: body, i: 0 }) });
        }
      }
    });
    const last = op => { for (let i = got.length - 1; i >= 0; i--) if (got[i].op === op) return got[i].d; };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    (async () => {
      send(3004, {}); await wait(300);
      // BXH 7002..7005
      for (const op of [7002, 7003, 7004, 7005]) { send(op, {}); await wait(60); }
      t('#4 BXH 7002-7005 có đủ 6 người (mình + 5 bot)', [7002, 7003, 7004, 7005].every(op => (last(op)?.rank_list || []).length === 6));
      // Đấu trường 12001, 12002, 12003, 12014, 12020
      send(12001, {}); send(12002, {}); send(12014, {}); await wait(120);
      const bots = (last(12002)?.arenaRole || []).filter(b => b.simple_role.role_id !== 1);
      t('#4 Đấu trường 12002 có 5 bot đối thủ', bots.length === 5, bots.map(b => b.simple_role.name).join(','));
      send(12003, { roleID: bots[4].simple_role.role_id }); await wait(80);
      t('#4 Xem đội hình bot 12003 có đủ 6 pet', (last(12003)?.challengeRole?.hero_list || []).length === 6);
      send(12020, { roleID: bots[4].simple_role.role_id }); await wait(150);
      t('#4 Đánh bot Đấu trường 12020 trả kịch bản trận hợp lệ', last(12020)?.result === 0 && (last(12020)?.battle_result?.battles || []).length === 1);
      // Võ đài LSV 14050..14058
      send(14050, {}); send(14051, {}); send(14053, { type: 1 }); send(14054, { type: 1 }); await wait(120);
      t('#4 Võ đài LSV 14053 có 5 bot + 14054 BXH có 6 người', (last(14053)?.pk_role_list || []).length === 5 && (last(14054)?.rank_list || []).length === 6);
      send(14058, { roleID: 100005 }); await wait(150);
      t('#4 Đánh bot Võ đài LSV 14058 ok', last(14058)?.result === 0 && (last(14058)?.battle_result?.battles || []).length === 1);
      // Giải đấu LSV 14151..14153
      send(14151, {}); send(14152, { index: 1 }); send(14157, { targe_role_id: 100004 }); await wait(120);
      t('#4 Giải đấu LSV 14152 có 6 người + 14157 có 6 pet bot', (last(14152)?.rank_list || []).length === 6 && (last(14157)?.hero_list || []).length === 6);
      send(14153, { targe_role_id: 100005 }); await wait(150);
      t('#4 Đánh bot Giải đấu LSV 14153 ok', last(14153)?.result === 0 && (last(14153)?.battle_result?.battles || []).length === 1);
      // Demo Clan 8002 -> 8003 gia nhập -> 8001/8009/8013/8016/8030/8031/8052/8056/8101/8102/8103
      send(8002, { index: 1 }); await wait(80);
      const gl = last(8002)?.guild_list || [];
      t('#4 Danh sách Demo Clan 8002 có Thần Thú Hội', gl.length >= 1 && gl[0].guild_id === 1001, gl.map(g => g.name).join(','));
      send(8003, { guild_id: 1001 }); await wait(100);
      t('#4 Gia nhập Demo Clan 8003 vào ngay + nhận 8000 & 8001', last(8003)?.result === 0 && last(8000)?.guild_id === 1001 && last(8001)?.result === 0);
      send(8009, {}); send(8013, {}); send(8016, { type: 1 }); send(8030, {}); send(8052, {}); send(8101, {}); send(8102, {}); await wait(150);
      t('#4 Clan có thành viên bot (8009>=6), đơn xin vào (8013>=2), lì xì (8030>=2), thí luyện (8052), boss (8101)',
        (last(8009)?.guild_mem_list || []).length >= 6 && (last(8013)?.guild_apply_list || []).length >= 2 && (last(8030)?.guild_red_bag_list || []).length >= 2 && (last(8052)?.barrier_list || []).length >= 3 && last(8101)?.boss?.hero_id > 0);
      send(8031, { id: 1 }); send(8056, { barrier_id: 1 }); send(8103, {}); await wait(200);
      t('#4 Mở lì xì Clan (8031), đánh Thí Luyện (8056), đánh Boss Clan (8103)', last(8031)?.result === 0 && last(8056)?.result === 0 && last(8103)?.result === 0 && last(8103)?.hurm > 0);
      // #5: Tăng nhanh cấp qua /api/quick_level (1 -> 20 -> 40 -> 60 -> 80 -> 100)
      send(4028, { item_id: 40033, target_num: 1 }); await wait(100);
      const newPet = last(4001)?.hero_list?.[0];
      t('#5 Tạo pet Lv.1 (5★) để test tăng nhanh', newPet && newPet.lev === 1, 'uid=' + (newPet && newPet.uid));
      const steps = [];
      for (let i = 0; i < 5; i++) {
        const qres = await postJson('/api/quick_level', { hero_uid: newPet.uid });
        steps.push(qres.toLev);
      }
      t('#5 Nút Tăng nhanh nhảy chuẩn mốc 20 -> 40 -> 60 -> 80 -> 100 (đột phá tự động)', steps.join(',') === '20,40,60,80,100', steps.join(','));
      const qMax = await postJson('/api/quick_level', { hero_uid: newPet.uid });
      t('#5 Chạm trần 100 ở 5★ thì dừng (code=1)', !qMax.ok && qMax.code === 1);
      // Admin star pack
      const sp = await postJson('/admin/star_pack', {});
      t('#5 API /admin/star_pack tặng bộ phôi thành công', sp && sp.ok && sp.addedPets >= 30, sp && sp.addedPets);

      sock.end(); done();
    })().catch(e => { t('ERR: ' + e.message, false); done(); });
  });
  req.on('error', e => { t('WS: ' + e.message, false); done(); });
  req.end();
}, 1400);
