// Test VPS3: save lên Gist được nén, gửi thưa hơn. Quan trọng nhất: đổi từ bản cũ sang mà không ai mất gì. Gist là giả, chạy ngay trên máy này.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
if (process.env.VPS3_GIST) { // file này cũng được nạp sẵn vào server: trỏ api.github.com về Gist giả, nhận lệnh tắt như Render và lệnh làm sập
  const real = globalThis.fetch;
  globalThis.fetch = (u, o) => real(String(u).replace('https://api.github.com', 'http://127.0.0.1:' + process.env.VPS3_GIST), o);
  process.on('message', m => { if (m === 'tat') process.emit('SIGTERM'); if (m === 'sap') setTimeout(() => { throw new Error('thu lam sap'); }); });
  return;
}
const D = __dirname, PORT = 30091, GIST = PORT + 8, P = require('./packets.json'), PACK = require('./cloud_pack'), sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, bad = 0; const t = (n, c, x) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); c ? ok++ : bad++; };

const gist = { files: {}, log: [] };
const gsrv = http.createServer((q, r) => { const c = []; q.on('data', d => c.push(d)); q.on('end', () => setTimeout(() => {
  if (q.method === 'PATCH') { const f = JSON.parse(Buffer.concat(c)).files; for (const k in f) gist.files[k] = { content: f[k].content }; gist.log.push({ t: Date.now(), k: Object.keys(f) }); }
  r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ files: gist.files }));
}, 30)); }).listen(GIST, '127.0.0.1');
const tren = n => { try { return JSON.parse(PACK.unpack(gist.files[PACK.upName(n)].content)); } catch { return null; } }; // nội dung bản nén trên Gist

// ---- client nhỏ ----
const goi = (port, p, o, method = 'POST') => new Promise((ok2, no) => { const q = http.request({ host: '127.0.0.1', port, path: p, method, agent: false, headers: { 'content-type': 'application/json' } }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { ok2(JSON.parse(d)); } catch { ok2({ raw: d }); } }); }); q.on('error', no); q.end(o ? JSON.stringify(o) : undefined); });
const INT = { int8: 1, uint8: 1, int16: 2, uint16: 2, int32: 4, uint32: 4, int64: 8, uint64: 8, number: 8 };
const enc = (defs, o) => Buffer.concat(Object.values(defs || []).map(([n, ty, s]) => one(ty, (o || {})[n], s)));
const one = (ty, v, s) => { if (ty === 'array') { const a = v || []; return Buffer.concat([Buffer.from([a.length]), ...a.map(x => one(s, x))]); } if (Array.isArray(ty) || (ty && typeof ty === 'object')) return enc(ty, v); if (ty === 'string') { const b = Buffer.from(String(v ?? '')), h = Buffer.alloc(2); h.writeUInt16BE(b.length); return Buffer.concat([h, b]); } const b = Buffer.alloc(INT[ty] || 1); v = Number(v) || 0; if (ty === 'number') b.writeDoubleBE(v); else if (INT[ty] === 8) b.writeBigInt64BE(BigInt(v)); else if (ty[0] === 'u') b.writeUIntBE(v, 0, INT[ty]); else b.writeIntBE(v, 0, INT[ty]); return b; };
const khung = (b0, d) => { const k = crypto.randomBytes(4), n = d.length, h = n < 126 ? Buffer.from([b0, 128 | n]) : n < 65536 ? Buffer.from([b0, 254, n >> 8, n & 255]) : Buffer.concat([Buffer.from([b0, 255, 0, 0, 0, 0]), (x => { x.writeUInt32BE(n); return x; })(Buffer.alloc(4))]); return Buffer.concat([h, k, Buffer.from(d.map((b, i) => b ^ k[i & 3]))]); };
const vao = (port, tok) => new Promise((ok2, no) => {
  const q = http.request({ host: '127.0.0.1', port, path: '/?token=' + tok, agent: false, headers: { 'x-forwarded-for': '203.0.113.5', Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') } });
  q.on('error', no); q.on('response', r => no(new Error('bị từ chối ' + r.statusCode)));
  q.on('upgrade', (res, s, dau) => {
    const w = { s, dong: false, goi: {} }; let buf = dau, data = Buffer.alloc(0);
    const doc = d => { buf = Buffer.concat([buf, d]); for (;;) { if (buf.length < 2) return; let n = buf[1] & 127, i = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); i = 10; } if (buf.length < i + n) return;
      const b0 = buf[0]; const pl = buf.subarray(i, i + n); buf = buf.subarray(i + n); if ((b0 & 15) !== 2) continue;
      data = Buffer.concat([data, pl]); while (data.length >= 7 && data.length >= data.readUInt32BE(0)) { const l = data.readUInt32BE(0); (w.goi[data.readUInt16BE(4)] = w.goi[data.readUInt16BE(4)] || []).push(Buffer.from(data.subarray(0, l))); data = data.subarray(l); } } };
    s.on('error', () => {}); s.on('close', () => { w.dong = true; }); s.on('data', doc); doc(Buffer.alloc(0));
    w.tin = (op, o) => { const b = enc(P[op].c, o), h = Buffer.alloc(7); h.writeUInt32BE(7 + b.length, 0); h.writeUInt16BE(op, 4); return Buffer.concat([h, b]); };
    w.send = (op, o) => s.write(khung(0x82, w.tin(op, o))); w.send(3004, {}); ok2(w);
  }); q.end(); });
const bat = async (port, them) => { const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ttg_vps3_')); let log = ''; const c = spawn(process.execPath, ['-r', __filename, 'boot.js'], { cwd: D, env: { ...process.env, PORT: port, HOST: '127.0.0.1', ADMIN_PASS: 'mat-khau-thu', TTG_SAVE: '', TTG_DATA_DIR: data, VPS3_GIST: GIST, TTG_GIST_ID: 'x', TTG_GITHUB_TOKEN: 'y', TTG_CLOUD_FORCE_PULL: '1', TTG_SAVE_MS: '300', TTG_GIST_SYNC_MS: '600000', ...them }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] }); c.stdout.on('data', d => log += d); c.stderr.on('data', d => log += d); c.data = data; c.log = () => log; const t0 = Date.now(); for (;;) { try { const h = await goi(port, '/health', null, 'GET'); if (h.ok) break; } catch {} if (Date.now() - t0 > 30000) throw new Error('server không lên'); await sleep(50); } return c; };
const het = c => new Promise(r => c.on('exit', code => r(code))), tat = async c => { const x = het(c); c.send('tat'); setTimeout(() => c.kill('SIGKILL'), 25000).unref(); return x; };
const cho = async (fn, ms = 8000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(40); } return true; };
const doc = (c, f) => { try { return JSON.parse(fs.readFileSync(path.join(c.data, f), 'utf8')); } catch { return null; } };
const dk = u => ({ username: u, password: 'x1234', confirmPassword: 'x1234' });

(async () => {
  const bakF = path.join(D, 'save.json'), bak = fs.existsSync(bakF) ? fs.readFileSync(bakF) : null; let A, B;
  try {
    // Dựng Gist như bản cũ để lại: chỉ có bản chữ, trong đó một acc rất nhiều ngọc
    A = await bat(PORT); const an = await goi(PORT, '/api/auth/register', dk('nguoi_an')), U = 'u_' + an.role_id + '.json', Z = PACK.upName(U);
    let w = await vao(PORT, an.token); w.send(4002, { type: 1, name: 'TenCu' }); w.send(4201, { chan: 1, content: 'chat ban cu', is_sys_chat: 0 }); await sleep(300);
    t('server tắt đúng cách: thoát với mã 0', await tat(A) === 0); A = null;
    const cu = tren(U), ids = require('./orb').IDS; cu.orb.list = []; for (let i = 0; i < 2500; i++) cu.orb.list.push({ uid: 9000000 + i, id: ids[i % ids.length], lev: 1 + i % 9, hero_uid: 0, pos: 0, eqm: 0, rnd: [[1, 100 + i], [2, 7 * i % 991]] }); cu.orb.next = 9100000; cu.orb.boxGift = true;
    const chuCu = JSON.stringify(cu), giCu = JSON.stringify(tren('world.json')); gist.files = { 'accounts.json': gist.files['accounts.json'], [U]: { content: chuCu }, 'world.json': { content: giCu } };

    // Bản mới đọc dữ liệu bản cũ, rồi chơi tiếp
    gist.log = []; A = await bat(PORT); w = await vao(PORT, an.token); w.send(4002, { type: 1, name: 'TenMoi' }); await cho(() => (doc(A, 'saves/' + U) || {}).roleName === 'TenMoi');
    t('đọc đúng save của bản cũ: còn đủ 2.500 ngọc', doc(A, 'saves/' + U).orb.list.length === 2500);
    await tat(A); A = null; const moi = tren(U) || {};
    t('bản mới lưu lên Gist: đúng tên mới, đủ ngọc, không sai một chữ', moi.roleName === 'TenMoi' && JSON.stringify(moi.orb.list) === JSON.stringify(cu.orb.list));
    t('bản chữ cũ trên Gist còn nguyên từng chữ (để lùi bản được)', gist.files[U].content === chuCu && gist.files['world.json'].content === giCu);
    const nang = JSON.stringify(moi).length, nhe = gist.files[Z].content.length; t('bản nén nhẹ hơn ít nhất 5 lần', nhe * 5 < nang, [nang, nhe]);
    t('dữ liệu chung cũng nén, còn chat của bản cũ', JSON.stringify(tren('world.json')).includes('chat ban cu'));
    A = await bat(PORT); w = await vao(PORT, an.token); w.send(4002, { type: 1, name: 'Ten3' }); await cho(() => (doc(A, 'saves/' + U) || {}).roleName === 'Ten3');
    t('bật lại: có cả hai bản thì dùng bản nén (mới hơn)', doc(A, 'saves/' + U).orb.list.length === 2500 && /Đã khôi phục 3 file/.test(A.log()), A.log().slice(0, 300));

    const h = await goi(PORT, '/health', null, 'GET'); t('/health cho biết đã dùng bao nhiêu CPU và gửi ra bao nhiêu', h.cpuS >= 0 && h.outMB >= 0 && h.savedMB >= 0, h);

    // Sập vì lỗi: vẫn lưu xong mới tắt
    w.send(4002, { type: 1, name: 'TruocKhiSap' }); await sleep(120); const x = het(A); A.send('sap'); t('server sập vì lỗi: tắt với mã 1 để host bật lại', await x === 1); A = null;
    t('tiến trình ngay trước lúc sập đã lên Gist', (tren(U) || {}).roleName === 'TruocKhiSap', (tren(U) || {}).roleName);

    // Nhịp gửi: lượt nặng thì lượt sau giãn ra, còn ai thoát thì lưu ngay
    gist.log = []; A = await bat(PORT, { TTG_GIST_SYNC_MS: '2000', TTG_GIST_BPS: '1000' }); w = await vao(PORT, an.token); w.send(4002, { type: 1, name: 'Nhip1' }); const lan = () => gist.log.filter(l => l.k.includes(Z)).length;
    t('tới nhịp thì gửi', await cho(() => (tren(U) || {}).roleName === 'Nhip1', 6000)); w.send(4002, { type: 1, name: 'Nhip2' }); const n1 = lan(); await sleep(5500);
    t('lượt vừa rồi nặng thì nhịp sau giãn ra', lan() === n1 && tren(U).roleName === 'Nhip1', [n1, lan()]);
    w.s.destroy(); t('người chơi thoát: lưu ngay', await cho(() => tren(U).roleName === 'Nhip2', 2500));
    t('đăng ký mới: tài khoản lên Gist ngay nhịp gần nhất', (await goi(PORT, '/api/auth/register', dk('nguoi_nhip'))).ok && await cho(() => gist.files['accounts.json'].content.includes('nguoi_nhip'), 6000));
    await tat(A); A = null;

    // Bản nén bị hỏng thì lấy bản chữ, còn hơn mất trắng. Gist gần đầy 300 file thì không nhận acc mới
    gist.files[Z].content = 'TTG1:AAAA'; for (let i = 0; i < 290; i++) gist.files['tep_' + i + '.txt'] = { content: 'x' };
    A = await bat(PORT); t('bản nén hỏng: dùng bản chữ cũ và có ghi lại lỗi', (doc(A, 'saves/' + U) || {}).roleName === 'TenCu' && /bị hỏng, bỏ qua/.test(A.log()));
    const day = await goi(PORT, '/api/auth/register', dk('nguoi_thu_300')); t('Gist gần đầy: không nhận acc mới, báo rõ lý do; người cũ vẫn vào được', !day.ok && /đủ người/.test(day.msg) && (await goi(PORT, '/api/auth/login', { username: 'nguoi_an', password: 'x1234' })).ok, day);
  } catch (e) { t('không lỗi giữa chừng: ' + e.stack, false); }
  finally { for (const c of [A, B]) if (c) c.kill('SIGKILL'); gsrv.close(); if (bak) fs.writeFileSync(bakF, bak); else fs.rmSync(bakF, { force: true }); }
  console.log(`\n${ok} đạt, ${bad} lỗi`); process.exit(bad ? 1 : 0);
})();
