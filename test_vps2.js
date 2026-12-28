// Test VPS2: đẩy bản mới (Render bật bản mới, bản cũ chạy thêm rồi mới tắt) mà người đang chơi không mất gì. Gist là giả, chạy ngay trên máy này.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
if (process.env.VPS2_GIST) { // file này cũng được nạp sẵn vào server: trỏ api.github.com về Gist giả, nhận lệnh tắt như Render (Windows không có SIGTERM)
  const real = globalThis.fetch;
  globalThis.fetch = (u, o) => real(String(u).replace('https://api.github.com', 'http://127.0.0.1:' + process.env.VPS2_GIST), o);
  process.on('message', m => { if (m === 'tat') process.emit('SIGTERM'); });
  return;
}
const D = __dirname, PORT = 30071, GIST = PORT + 8, P = require('./packets.json'), PACK = require('./cloud_pack'), sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, bad = 0; const t = (n, c, x) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); c ? ok++ : bad++; };

// ---- Gist giả, trả lời chậm 0,5 giây và khó tính như thật: ghi chồng nhau hoặc dồn dập thì từ chối; hong/tuchoi = số lần đọc/ghi tới sẽ bị lỗi ----
const gist = { files: {}, log: [], cham: 500, dangGhi: 0, ghiXong: 0, chong: 0, hong: 0, tuchoi: 0 };
const gsrv = http.createServer((q, r) => { const c = [], ghi = q.method === 'PATCH', loi = ma => { r.statusCode = ma; r.end('{"message":"loi thu"}'); }; if (ghi) { if (gist.dangGhi++ || Date.now() - gist.ghiXong < 900) gist.chong++; } q.on('data', d => c.push(d)); q.on('end', () => setTimeout(() => {
  if (ghi) { gist.dangGhi--; gist.ghiXong = Date.now(); if (gist.tuchoi > 0) { gist.tuchoi--; return loi(403); } } else if (gist.hong > 0) { gist.hong--; return loi(503); }
  if (ghi) { const f = JSON.parse(Buffer.concat(c)).files; for (const k in f) gist.files[k] = { content: f[k].content }; gist.log.push(Object.keys(f)); }
  r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ files: gist.files }));
}, gist.cham)); }).listen(GIST, '127.0.0.1');
const save = id => { try { return JSON.parse(PACK.unpack(gist.files['z_' + id + '.txt'].content)); } catch { return {}; } };

// ---- client nhỏ ----
const post = (port, p, o) => new Promise((ok2, no) => { const q = http.request({ host: '127.0.0.1', port, path: p, method: 'POST', agent: false, headers: { 'content-type': 'application/json' } }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { ok2(JSON.parse(d)); } catch { ok2({ raw: d }); } }); }); q.on('error', no); q.end(JSON.stringify(o)); });
const layHealth = port => new Promise((ok2, no) => http.get({ host: '127.0.0.1', port, path: '/health', agent: false }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => ok2(d)); }).on('error', no));
const health = port => new Promise(ok2 => http.get({ host: '127.0.0.1', port, path: '/health', agent: false }, r => { r.resume(); ok2(r.statusCode); }).on('error', () => ok2(0)));
const INT = { int8: 1, uint8: 1, int16: 2, uint16: 2, int32: 4, uint32: 4, int64: 8, uint64: 8, number: 8 };
const enc = (defs, o) => Buffer.concat(Object.values(defs || []).map(([n, ty, s]) => one(ty, (o || {})[n], s)));
const one = (ty, v, s) => { if (ty === 'array') { const a = v || []; return Buffer.concat([Buffer.from([a.length]), ...a.map(x => one(s, x))]); } if (Array.isArray(ty) || (ty && typeof ty === 'object')) return enc(ty, v); if (ty === 'string') { const b = Buffer.from(String(v ?? '')), h = Buffer.alloc(2); h.writeUInt16BE(b.length); return Buffer.concat([h, b]); } const b = Buffer.alloc(INT[ty] || 1); v = Number(v) || 0; if (ty === 'number') b.writeDoubleBE(v); else if (INT[ty] === 8) b.writeBigInt64BE(BigInt(v)); else if (ty[0] === 'u') b.writeUIntBE(v, 0, INT[ty]); else b.writeIntBE(v, 0, INT[ty]); return b; };
const mask = d => { const k = crypto.randomBytes(4), n = d.length, h = n < 126 ? Buffer.from([0x82, 128 | n]) : Buffer.from([0x82, 254, n >> 8, n & 255]); return Buffer.concat([h, k, Buffer.from(d.map((b, i) => b ^ k[i & 3]))]); };
const vao = (port, tok) => new Promise((ok2, no) => { const q = http.request({ host: '127.0.0.1', port, path: '/?token=' + tok, agent: false, headers: { 'x-forwarded-for': '203.0.113.5', Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') } }); q.on('error', no); q.on('response', r => no(new Error('bị từ chối ' + r.statusCode))); q.on('upgrade', (_, s) => { s.on('error', () => {}); s.on('data', () => {}); const send = (op, o) => { const b = enc(P[op].c, o), h = Buffer.alloc(7); h.writeUInt32BE(7 + b.length, 0); h.writeUInt16BE(op, 4); s.write(mask(Buffer.concat([h, b]))); }; send(3004, {}); ok2({ s, send }); }); q.end(); });
const thu = fn => fn().then(() => true, e => e.message);
const bat = async (port, them) => { const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ttg_vps2_')); let log = ''; const c = spawn(process.execPath, ['-r', __filename, 'boot.js'], { cwd: D, env: { ...process.env, PORT: port, HOST: '127.0.0.1', ADMIN_PASS: 'mat-khau-thu', TTG_SAVE: '', TTG_DATA_DIR: data, VPS2_GIST: GIST, TTG_GIST_ID: 'x', TTG_GITHUB_TOKEN: 'y', TTG_CLOUD_FORCE_PULL: '1', TTG_SAVE_MS: '600', ...them }, stdio: ['ignore', 'pipe', 'inherit', 'ipc'] }); c.stdout.on('data', d => log += d); c.data = data; c.log = () => log; const t0 = Date.now(); while (await health(port) !== 200) { if (Date.now() - t0 > 30000) throw new Error('server không lên'); await sleep(50); } return c; };
const tat = c => new Promise(r => { const t0 = Date.now(); c.on('exit', () => r(Date.now() - t0)); c.send('tat'); setTimeout(() => c.kill('SIGKILL'), 25000).unref(); });
const cho = async (fn, ms = 8000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };

const doc = (c, f) => { try { return fs.readFileSync(path.join(c.data, f), 'utf8'); } catch { return ''; } }, luu = id => 'saves/u_' + id + '.json';

(async () => {
  const bakF = path.join(D, 'save.json'), bak = fs.existsSync(bakF) ? fs.readFileSync(bakF) : null; let A, B;
  try {
    const LAU = { TTG_GIST_SYNC_MS: '600000' }; // không tự lưu giữa chừng: chỉ còn lần lưu cuối lúc tắt
    A = await bat(PORT, LAU);
    const dk = u => ({ username: u, password: 'x1234', confirmPassword: 'x1234' });
    const an = await post(PORT, '/api/auth/register', dk('nguoi_an')), binh = await post(PORT, '/api/auth/register', dk('nguoi_binh'));
    let w = await vao(PORT, an.token); w.send(4002, { type: 1, name: 'TenCu' }); await sleep(150);
    gist.tuchoi = 2; await tat(A); t('tắt server: tiến trình cuối của người đang chơi lên tới Gist dù Gist chậm và từ chối 2 lần đầu', JSON.stringify(save(an.role_id)).includes('TenCu'), Object.keys(gist.files));

    // Bản cũ A chạy, bản mới B bật lên rồi A mới tắt
    A = await bat(PORT, LAU); w = await vao(PORT, an.token);
    const admCu = 'a'.repeat(48); { const acc = JSON.parse(gist.files['accounts.json'].content); acc.tokens[admCu] = { key: 'admin_binh22082008.', role_id: 9999, createdAt: Date.now() }; acc.users['admin_binh22082008.'] = acc.users['admin_binh22082008.'] || { role_id: 9999, username: 'Admin_Binh22082008.', isAdmin: true, salt: '', hash: '' }; gist.admin = acc; }
    gist.hong = 2; B = await bat(PORT + 1, { ...LAU, RENDER: 'true' });
    t('Gist lỗi lúc khởi động: đợi đọc được dữ liệu cũ rồi mới mở cửa', gist.hong === 0 && /thử lại/.test(B.log()) && (await post(PORT + 1, '/api/auth/login', { username: 'nguoi_an', password: 'x1234' })).role_id === an.role_id, B.log().slice(0, 300));
    t('trên Render: nén sẵn file nặng trước khi nhận khách', /Đã nén sẵn \d\d+ file client/.test(B.log()), B.log().slice(-300));
    w.send(4002, { type: 1, name: 'TenMoi' }); w.send(4201, { chan: 1, content: 'chat luc doi ban', is_sys_chat: 0 });
    const moi = await post(PORT, '/api/auth/register', dk('nguoi_moi')), lai = await post(PORT, '/api/auth/login', { username: 'nguoi_binh', password: 'x1234' });
    const wb = await vao(PORT, lai.token); wb.send(4002, { type: 1, name: 'BinhThoat' }); await cho(() => doc(A, luu(binh.role_id)).includes('BinhThoat')); wb.s.destroy();
    t('người vừa thoát: save lên Gist ngay, không đợi nhịp', await cho(() => JSON.stringify(save(binh.role_id)).includes('BinhThoat'), 5000));
    const giay = await tat(A); t('bản cũ tắt trong 20 giây', giay < 20000, giay);
    { const acc = JSON.parse(gist.files['accounts.json'].content); acc.tokens[admCu] = gist.admin.tokens[admCu]; acc.users['admin_binh22082008.'] = gist.admin.users['admin_binh22082008.']; gist.files['accounts.json'].content = JSON.stringify(acc); }
    const r = await thu(async () => { w = await vao(PORT + 1, an.token); });
    t('người đang chơi vào lại bản mới', r === true, r);
    t('giữ đúng tiến trình cuối, không bị quay lui', await cho(() => doc(B, luu(an.role_id)).includes('TenMoi'), 3000), doc(B, luu(an.role_id)).slice(0, 80));
    t('người đăng ký đúng lúc đổi bản vẫn vào được', (await thu(() => vao(PORT + 1, moi.token))) === true && (await post(PORT + 1, '/api/auth/login', { username: 'nguoi_moi', password: 'x1234' })).role_id === moi.role_id);
    t('phiên đăng nhập cấp lúc đổi bản vẫn dùng được', (await thu(() => vao(PORT + 1, lai.token))) === true);
    t('phiên admin của bản cũ không được mang sang', /401/.test(await thu(() => vao(PORT + 1, admCu))));
    t('chat chung nói lúc đổi bản còn nguyên', PACK.unpack(gist.files['z_world.txt'].content).includes('chat luc doi ban'));
    w.send(4002, { type: 1, name: 'TenSau' }); await cho(() => doc(B, luu(an.role_id)).includes('TenSau'));
    const c1 = await post(PORT + 1, '/api/auth/register', dk('nguoi_sau')); // làm bản mới đọc lại Gist lần nữa
    t('đọc lại Gist không ghi đè người đã vào bản mới', doc(B, luu(an.role_id)).includes('TenSau'));
    t('mã người chơi mới không trùng ai', c1.ok && ![an, binh, moi].some(x => x.role_id === c1.role_id), c1);
    w.send(4201, { chan: 1, content: 'chat ban moi', is_sys_chat: 0 }); await cho(() => doc(B, 'world.json').includes('chat ban moi'));
    const wt = doc(B, 'world.json'); t('dữ liệu chung ở bản mới có cả chat trước và sau khi đổi', wt.includes('chat luc doi ban') && wt.includes('chat ban moi'));
    await tat(B); B = null;

    // Nhịp lưu: tài khoản sớm, save thưa hơn
    gist.log = []; gist.cham = 20; A = await bat(PORT, { TTG_GIST_SYNC_MS: '3000' }); const x = await post(PORT, '/api/auth/register', dk('nguoi_nhip')); w = await vao(PORT, x.token);
    const t0 = Date.now(), lan = () => gist.log.filter(l => l.includes('z_' + x.role_id + '.txt')).length;
    for (let i = 0; i < 6; i++) { w.send(4002, { type: 1, name: 'Nhip' + i }); await cho(() => doc(A, luu(x.role_id)).includes('Nhip' + i)); }
    await cho(lan);
    const nhip = Math.ceil((Date.now() - t0) / 3000) + 1; t('save của người chơi gom lại, mỗi nhịp gửi nhiều nhất một lần', lan() >= 1 && lan() <= nhip, [lan(), nhip, gist.log]);
    t('tài khoản mới lên Gist', (gist.files['accounts.json'].content || '').includes('nguoi_nhip'));
    gist.tuchoi = 1; w.send(4002, { type: 1, name: 'BiTuChoi' });
    const khoe = async dung => { let h; for (let i = 0; i < 80; i++) { h = JSON.parse(await layHealth(PORT)); if (dung(h)) break; await sleep(100); } return h; };
    const h1 = await khoe(h => h.saveError), h2 = await khoe(h => !h.saveError);
    t('ghi Gist hụt: tự thử lại dù không ai làm gì thêm; /health báo lỗi rồi hết', /403/.test(h1.saveError) && h2.saveError === '' && JSON.stringify(save(x.role_id)).includes('BiTuChoi'), [h1, h2]);
    await tat(A); A = null; t('mọi lần ghi Gist đi lần lượt, cách nhau 1 giây', gist.chong === 0, gist.chong);
  } catch (e) { t('không lỗi giữa chừng: ' + e.stack, false); }
  finally { for (const c of [A, B]) if (c) c.kill('SIGKILL'); gsrv.close(); if (bak) fs.writeFileSync(bakF, bak); else fs.rmSync(bakF, { force: true }); }
  console.log(`\n${ok} đạt, ${bad} lỗi`); process.exit(bad ? 1 : 0);
})();
