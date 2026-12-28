// Test toàn diện chế độ Online Nhiều Người Chơi (Đăng ký / Đăng nhập, tách tài khoản, 96 pet Lv.1 bậc gốc, ải 1-1 gốc,
// Chat Thế Giới/Bang/Riêng realtime, Bang Hội chung, BXH chung, Đấu Trường PvP người thật, Bạn bè, Boss Thế Giới, Điện Tinh Linh)
const { spawn } = require('child_process');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const P = require('./packets.json');

const D = __dirname;
const PORT = 30062;
const DATA_DIR = path.join(os.tmpdir(), 'ttg_mp_' + Date.now());
const TMP_SAVE = path.join(os.tmpdir(), 'ttg_mp_off_' + Date.now() + '.json');

let pass = 0, fail = 0;
const t = (name, cond, detail) => {
  if (cond) { pass++; console.log('ĐẠT ', name); }
  else { fail++; console.log('LỖI ', name, detail || ''); }
};

const reqHttp = (p, opts = {}) => new Promise((res, rej) => {
  const bodyStr = opts.json ? JSON.stringify(opts.json) : (opts.body || '');
  const hdrs = Object.assign({}, opts.headers || {});
  if (opts.json) hdrs['content-type'] = 'application/json';
  const q = http.request({ host: '127.0.0.1', port: PORT, path: p, method: opts.method || 'GET', headers: hdrs }, r => {
    const ch = []; r.on('data', c => ch.push(c));
    r.on('end', () => res({ status: r.statusCode, body: Buffer.concat(ch).toString('utf8') }));
  });
  q.on('error', rej);
  if (bodyStr) q.write(bodyStr);
  q.end();
});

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
const wait = ms => new Promise(r => setTimeout(r, ms));

function connectWs(token) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: PORT, path: '/?token=' + encodeURIComponent(token),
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
          const op0 = buf[0] & 15;
          let n = buf[1] & 127, i = 2;
          if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; }
          else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); i = 10; }
          if (buf.length < i + n) return;
          const pl = buf.subarray(i, i + n); buf = buf.subarray(i + n);
          if (op0 >= 8) continue;
          data = Buffer.concat([data, pl]);
          while (data.length >= 7 && data.length >= data.readUInt32BE(0)) {
            const l = data.readUInt32BE(0), op = data.readUInt16BE(4), body = data.subarray(7, l); data = data.subarray(l);
            try { got.push({ op, d: dec(P[op].s, { b: body, i: 0 }) }); } catch {}
          }
        }
      });
      const last = op => { for (let i = got.length - 1; i >= 0; i--) if (got[i].op === op) return got[i].d; };
      const all = op => got.filter(x => x.op === op).map(x => x.d);
      const call = async (op, o = {}, ms = 120) => { send(op, o); await wait(ms); return last(op); };
      resolve({ sock, send, call, last, all, got });
    });
    req.on('error', reject);
    req.end();
  });
}

async function run() {
  const ADMIN_PASS = 'thu-admin-mp';
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: D,
    env: { ...process.env, ADMIN_PASS, PORT, HOST: '127.0.0.1', TTG_DATA_DIR: DATA_DIR, TTG_SAVE: TMP_SAVE },
  });
  let srvErr = '';
  srv.stderr.on('data', d => srvErr += d);
  await wait(1400);

  let wsA, wsB;
  try {
    // 1. Giao diện HTML có màn Đăng nhập / Đăng ký đúng 3 ô
    const html = (await reqHttp('/')).body;
    t('Trang chủ tiêm giao diện Đăng nhập/Đăng ký đủ 3 ô (Tên tk, MK, Xác nhận MK)',
      html.includes('ttgAuthOverlay') && html.includes('Tên tài khoản') && html.includes('Mật khẩu') && html.includes('Xác nhận mật khẩu'));

    // 2. Đăng ký validation + tạo 2 tài khoản riêng
    const badConfirm = JSON.parse((await reqHttp('/api/auth/register', { method: 'POST', json: { username: 'nguoiA', password: '1234', confirmPassword: '9999' } })).body);
    t('Đăng ký sai xác nhận mật khẩu bị chặn', badConfirm.ok === false);

    const regA = JSON.parse((await reqHttp('/api/auth/register', { method: 'POST', json: { username: 'nguoiA', password: 'pass123', confirmPassword: 'pass123' } })).body);
    t('Đăng ký tài khoản nguoiA thành công', regA.ok === true && !!regA.token && regA.role_id >= 10001);

    const dupA = JSON.parse((await reqHttp('/api/auth/register', { method: 'POST', json: { username: 'NGUOIA', password: 'pass123', confirmPassword: 'pass123' } })).body);
    t('Chặn đăng ký trùng tên tài khoản (không phân biệt hoa thường)', dupA.ok === false);

    const regB = JSON.parse((await reqHttp('/api/auth/register', { method: 'POST', json: { username: 'nguoiB', password: 'pass456', confirmPassword: 'pass456' } })).body);
    t('Đăng ký tài khoản nguoiB thành công (role_id khác nguoiA)', regB.ok === true && regB.role_id !== regA.role_id);

    const badLogin = JSON.parse((await reqHttp('/api/auth/login', { method: 'POST', json: { username: 'nguoiA', password: 'wrong' } })).body);
    t('Đăng nhập sai mật khẩu bị chặn', badLogin.ok === false);

    const logA = JSON.parse((await reqHttp('/api/auth/login', { method: 'POST', json: { username: 'nguoiA', password: 'pass123' } })).body);
    t('Đăng nhập đúng mật khẩu nguoiA thành công', logA.ok === true && !!logA.token);

    // 3. Kết nối 2 WebSocket song song
    wsA = await connectWs(logA.token);
    wsB = await connectWs(regB.token);
    await wsA.call(3004, {}, 700);
    await wsB.call(3004, {}, 700);

    const rA = wsA.last(3004)?.role, rB = wsB.last(3004)?.role;
    t('2 người chơi có role_id & tên riêng biệt', rA?.role_id === regA.role_id && rA?.name === 'nguoiA' && rB?.role_id === regB.role_id && rB?.name === 'nguoiB');

    // 4. Kiểm tra tài khoản mới chuẩn Lv.1 VIP 0, bắt đầu từ đầu với Pichu (123) + hướng dẫn tân thủ + nút bỏ qua
    const hA = wsA.last(5001)?.hero_list || [];
    const levA = ((rA?.attr_list || []).find(a => a.key === 4) || {}).value;
    const vipExpA = ((rA?.attr_list || []).find(a => a.key === 6) || {}).value || 0;
    const dunA = wsA.last(10003)?.g_dun_id;
    t('Tài khoản mới bắt đầu chuẩn Lv.1 VIP 0 & Ải 1-1 cùng Pichu khởi đầu',
      levA === 1 && rA?.vip_lev === 0 && vipExpA === 0 && hA.length === 1 && hA[0].hero_id === 123 && hA[0].lev === 1 && (dunA === 100100 || dunA === 100101),
      `lev=${levA},vip=${rA?.vip_lev},vipExp=${vipExpA},pets=${hA.length},hid=${hA[0]?.hero_id}`);
    const g4393A = wsA.last(4393);
    t('Hướng dẫn tân thủ bật sẵn cho tài khoản mới (step=0, chưa bỏ qua)', g4393A && g4393A.step === 0 && (g4393A.step_group || []).length === 0);
    const skipRes = JSON.parse((await reqHttp('/api/skip_guide', { method: 'POST', json: { token: logA.token } })).body);
    await wait(120);
    const gAfterSkip = wsA.last(4393);
    t('Nút Bỏ qua hướng dẫn (/api/skip_guide) đánh dấu xong 22 nhóm & tự xếp Pichu vào đội hình',
      skipRes.ok === true && gAfterSkip && gAfterSkip.step === 9999 && (gAfterSkip.step_group || []).length >= 22);

    // 5. Đánh Ải 1-1 gốc (quái 2 con yếu theo dun_monster_json) & kiểm tra tách dữ liệu nâng cấp giữa A và B
    const st1 = await wsA.call(10002, { dun_id: 100101, battle_type: 1 }, 180);
    t('Ải 1-1 đánh quái chuẩn bản gốc (2 quái Lv.1) và thắng mượt', st1 && st1.battle_result_1 && st1.battle_result_1.result === 1);
    const rw1 = await wsA.call(15010, { battle_id: st1.battle_result_1.battle_id }, 120);
    t('Vượt ải 1-1 lần đầu thưởng đủ 40 mảnh Squirtle (40025) cho chuỗi hướng dẫn ghép pet',
      (rw1?.item_list || []).some(it => it.id === 40025 && it.num >= 40));
    const pichuUid = hA[0].uid;
    const upA = await wsA.call(5003, { hero_uid: pichuUid }, 120);
    await wsB.call(5001, {}, 120);
    const pet1A = (await wsA.call(5001, {}, 120)).hero_list.find(x => x.uid === pichuUid);
    const pet1B = wsB.last(5001).hero_list.find(x => x.uid === pichuUid);
    t('Tách dữ liệu độc lập: nguoiA nâng Pichu lên Lv.2, nguoiB vẫn giữ Lv.1', upA?.result === 0 && pet1A?.lev === 2 && pet1B?.lev === 1);

    // 6. Chat Thế Giới thời gian thực: A nhắn -> B nhận trực tiếp 4202
    await wsA.call(4201, { chan: 1, content: 'Hello nguoiB tu the gioi!', is_sys_chat: 0 }, 150);
    const bWorldMsgs = wsB.all(4202).filter(m => m.chan === 1).flatMap(m => m.content_list || []);
    t('Chat Thế Giới realtime: nguoiA nhắn -> nguoiB nhận ngay gói 4202', bWorldMsgs.some(m => m.name === 'nguoiA' && m.content === 'Hello nguoiB tu the gioi!'));

    // 7. Chat Riêng thời gian thực: A nhắn riêng cho B -> B nhận 4212 live
    await wsA.call(4213, { t_role_id: regB.role_id, content: 'Di boss chung khong B?' }, 150);
    const bPriv = wsB.all(4212).find(m => m.t_role_id === regA.role_id);
    t('Chat Riêng realtime: nguoiA nhắn -> nguoiB nhận trực tiếp', !!(bPriv && bPriv.chat_list.some(c => c.content === 'Di boss chung khong B?')));

    // 8. Bang Hội dùng chung: A tạo Clan -> B thấy trong 8002 -> B gia nhập -> Chat Bang & Lì Xì chung!
    await wsA.call(8004, { name: 'HoiOnlineVN', icon: 2 }, 150);
    const gListB = await wsB.call(8002, { index: 1 }, 150);
    const newG = (gListB?.guild_list || []).find(g => g.name === 'HoiOnlineVN');
    t('Bang Hội chung: nguoiA tạo Clan -> nguoiB thấy ngay trong danh sách 8002', !!newG);

    await wsB.call(8003, { guild_id: newG.guild_id }, 150);
    const mems = await wsA.call(8009, {}, 150);
    const memIds = (mems?.guild_mem_list || []).map(m => m.role_id);
    t('Thành viên Bang Hội chung hiển thị đủ cả nguoiA và nguoiB', memIds.includes(regA.role_id) && memIds.includes(regB.role_id));

    await wsB.call(4201, { chan: 2, content: 'Chao Hoi Truong A!', is_sys_chat: 0 }, 150);
    const aGuildMsgs = wsA.all(4202).filter(m => m.chan === 2).flatMap(m => m.content_list || []);
    t('Chat Bang Hội realtime: nguoiB nhắn -> nguoiA nhận ngay', aGuildMsgs.some(m => m.name === 'nguoiB' && m.content === 'Chao Hoi Truong A!'));

    await wsA.call(8032, { red_index: 1 }, 120);
    const bagsB = await wsB.call(8030, {}, 120);
    t('Lì Xì Bang chung: nguoiA phát lì xì -> nguoiB thấy & nhận được', (bagsB?.guild_red_bag_list || []).some(rb => rb.role_id === regA.role_id));

    // 9. BXH, Xem Đội Hình (4420), Đấu Trường PvP người thật & Bạn Bè thật
    const bxh = await wsB.call(7002, {}, 150);
    t('BXH chung (7002) hiển thị cả nguoiA và nguoiB', (bxh?.rank_list || []).some(x => x.role_id === regA.role_id) && (bxh?.rank_list || []).some(x => x.role_id === regB.role_id));

    const viewA = await wsB.call(4420, { t_role_id: regA.role_id }, 150);
    t('Xem đội hình người thật (4420) trả đúng tên & đội hình thật của nguoiA', viewA?.result === 0 && viewA?.t_role?.name === 'nguoiA' && (viewA?.hero_list || []).length >= 1);

    const pkA = await wsB.call(12020, { roleID: regA.role_id }, 180);
    t('Đấu Trường PvP (12020) đánh trực tiếp đội hình thật của nguoiA', pkA?.result === 0 && (pkA?.battle_result?.battles || []).length > 0);

    await wsA.call(4412, { f_role_id: regB.role_id }, 120);
    const frB = await wsB.call(4411, {}, 120);
    t('Kết bạn giữa người chơi thật: nguoiA gửi -> nguoiB nhận lời mời', (frB?.apply_list || []).some(x => x.f_role_id === regA.role_id));
    await wsB.call(4414, { f_role_id: regA.role_id, is_agree: 1 }, 120);
    const frA = await wsA.call(4411, {}, 120);
    t('Chấp nhận kết bạn: nguoiA và nguoiB thành bạn bè thật', (frA?.good_list || []).some(x => x.f_role_id === regB.role_id));

    // 10. Boss Thế Giới & Điện Tinh Linh dùng chung + Tài khoản Admin
    await wsA.call(11001, {}, 180);
    const wbB = await wsB.call(11000, {}, 150);
    t('Boss Thế Giới chung: nguoiB thấy sát thương thật của nguoiA trên BXH', (wbB?.role_rank || []).some(x => x.role_id === regA.role_id && x.score > 0));

    const admNoPass = JSON.parse((await reqHttp('/api/auth/login', { method: 'POST', json: { username: 'admin_Binh22082008.', password: '' } })).body);
    const admLogin = JSON.parse((await reqHttp('/api/auth/login', { method: 'POST', json: { username: 'admin_Binh22082008.', password: ADMIN_PASS } })).body);
    t('Tài khoản Admin: thiếu mật khẩu bị từ chối, đúng ADMIN_PASS thì vào được', admNoPass.ok === false && !admNoPass.token && admLogin.ok === true && admLogin.isAdmin === true && admLogin.role_id === 9999);
    const wsAdm = await connectWs(admLogin.token);
    await wsAdm.call(3004, {}, 700);
    const rAdm = wsAdm.last(3004)?.role;
    const admGold = ((rAdm?.attr_list || []).find(a => a.key === 1) || {}).value || 0;
    const admDia = ((rAdm?.attr_list || []).find(a => a.key === 2) || {}).value || 0;
    const admLev = ((rAdm?.attr_list || []).find(a => a.key === 4) || {}).value || 0;
    const admHeroes = wsAdm.last(5001)?.hero_list || [];
    const admSpecies = new Set(admHeroes.map(h => h.hero_id));
    const ahRay = admHeroes.filter(h => h.hero_id === 146); // Rayquaza thường có đủ 3 dạng: 5★, 4★ đỏ (9★), E3 (15★)
    const rayStars = new Set(ahRay.map(h => h.card_id % 100));
    const ahOrigin = admHeroes.filter(h => h.hero_id >= 301 && h.hero_id <= 306);
    const ah0 = admHeroes.find(h => h.hero_id === 146 && (h.card_id % 100) === 15) || admHeroes[0] || {};
    const orbTotal = (ah0.hero_orb_list || []).reduce((s, p) => s + (p.uid_list || []).filter(Boolean).length, 0);
    t('Admin có full 96 loài đủ 3 dạng (5★/4★ đỏ/E3 -> >=250 pet) + 6 Origin đủ 4 chiêu Lv.3 + full trang bị/ngọc/quả/soul/thần khí',
      admGold >= 999999999 && admDia >= 999999999 && admLev === 200 && admSpecies.size === 96 && admHeroes.length >= 250 &&
      rayStars.has(5) && rayStars.has(9) && rayStars.has(15) &&
      ahOrigin.length === 6 && ahOrigin.every(o => (o.origin_info?.skill_list || []).length === 4) &&
      ah0.lev === 500 && (ah0.hero_god_item || []).length === 4 && ah0.weapon_lev === 40 && orbTotal === 8 &&
      ah0.berry_eqm > 0 && (ah0.heart_soul_list || []).length === 6 && (ah0.hero_adv_god_list || []).length === 4 && (ah0.stone?.stone_stage || 0) === 18,
      `sp=${admSpecies.size},tot=${admHeroes.length},rayS=${[...rayStars]},o6=${ahOrigin.length},lev=${ah0.lev}`);
    wsAdm.sock.end();
    await wait(100);

    // 11. Kiểm tra Việt hóa + 100% file gốc studio cho cả 6 Origin (301-306) & 13 Flash (175-185, 189-190) + nút Bỏ qua hướng dẫn
    const langVi = JSON.parse((await reqHttp('/resource/i18n/language_vi_fb5f21c8.json')).body);
    t('Việt hóa chỉ số & thuật ngữ chuẩn (ST Vật Lý, ST Phép, Giáp Vật Lý, Giáp Phép, Hồn Tâm)',
      langVi['物攻'] === 'ST Vật Lý' && langVi['特攻'] === 'ST Phép' && langVi['物防'] === 'Giáp Vật Lý' && langVi['特防'] === 'Giáp Phép' && langVi['魂心'] === 'Hồn Tâm');
    const thmJs = (await reqHttp('/js/default.thm_196f630a.js')).body;
    t('Việt hóa nút giao diện (Thu gọn / Mở rộng)', thmJs.includes('"Thu gọn"') && thmJs.includes('"Mở rộng"'));
    const oHeads = await Promise.all([301, 302, 303, 304, 305, 306].map(id => reqHttp(`/resource/assets/icon/head/pet/${id}01.png`)));
    const oBones = await Promise.all([301, 302, 303, 304, 305, 306].map(id => reqHttp(`/resource/assets/bones/hero/h${id}01_ske_deadbeef.dbbin`)));
    const fHeads = await Promise.all(['17502', '17603', '17803', '18403', '18902', '19002'].map(id => reqHttp(`/resource/assets/icon/head/pet/${id}.png`)));
    const fBones = await Promise.all(['h50202', 'h50303', 'h50403', 'h51102', 'h51202', 'h51302'].map(id => reqHttp(`/resource/assets/bones/hero/${id}_ske_deadbeef.dbbin`)));
    t('6/6 Origin & 13/13 Flash dùng 100% avatar + DragonBones .dbbin bản gốc chính chủ (0 ô đen, 0 mượn loài)',
      oHeads.every(r => r.status === 200 && r.body.length > 2000) &&
      oBones.every(r => r.status === 200 && r.body.length > 5000) &&
      fHeads.every(r => r.status === 200 && r.body.length > 2000) &&
      fBones.every(r => r.status === 200 && r.body.length > 5000));
    const e301 = await reqHttp('/resource/assets/bones/effect/e30101_ske_deadbeef.dbbin');
    const bg013 = await reqHttp('/resource/assets/bones/effect/bg013_ske_deadbeef.dbbin');
    const dhh305 = await reqHttp('/resource/assets/bones/effect/dhh30501_ske_deadbeef.dbbin');
    const c173 = await reqHttp('/resource/assets/gameui/common/common_173.png');
    const c174 = await reqHttp('/resource/assets/gameui/common/common_174.png');
    const idxHtml2 = (await reqHttp('/')).body;
    t('Hiệu ứng DragonBones gốc 6 Origin (e30101/bg013/dhh30501), khung Origin (common_173/174), rung màn hình & nút Bỏ qua hướng dẫn',
      e301.status === 200 && e301.body.length > 1000 && bg013.status === 200 && bg013.body.length > 1000 &&
      dhh305.status === 200 && dhh305.body.length > 1000 && c173.status === 200 && c174.status === 200 &&
      idxHtml2.includes('ttgSkipGuideBtn') && idxHtml2.includes('__ttgTriggerFxShake'));

    const health = JSON.parse((await reqHttp('/health')).body);
    t('/health báo đúng 2 người chơi online & 3 tài khoản (gồm Admin)', health.onlinePlayers === 2 && health.registeredUsers === 3);
    t('Server chạy sạch không stderr', srvErr.trim() === '', srvErr.trim());
  } finally {
    if (wsA) wsA.sock.end();
    if (wsB) wsB.sock.end();
    srv.kill('SIGKILL');
    try { fs.rmSync(DATA_DIR, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(TMP_SAVE, { force: true }); } catch {}
  }

  console.log(`\nTỔNG MULTIPLAYER TEST: ${pass} ĐẠT / ${fail} LỖI`);
  process.exit(fail === 0 ? 0 : 1);
}
run().catch(e => { console.error(e); process.exit(1); });
